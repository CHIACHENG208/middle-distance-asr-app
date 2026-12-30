/**
 * 週課表項目的共用讀法。自訂文字可以另外設定跑步內容（run），
 * 設定後視同一份小課表，配速、場邊總表、LINE 與選手端都走同一條路。
 */
import { analyzeSession, plannedOf } from '../../engine/core/sessionInsight';
import { cutCount, fatigueAdjustReps, isSkippedWhenTired, reduceRunBlock } from '../../engine/core/fatigueReduction';
import { isStepped } from '../../engine/core/runSteps';
import { toNumberOrNull } from '../../utils/nullableNumber';
import { getWorkoutGroupIds } from '../../data/defaultGroups';
import { compileV2WorkoutPayload, normalizeWorkoutToV2 } from './workoutAdapter';

/** 課表庫選的課、或自訂跑步內容組成的課；純文字項目回傳 null */
export function resolvePlanWorkout(blk, workoutMap) {
  if (blk?.mode === 'workout') return workoutMap?.get(blk.workoutId) || null;
  if (!blk?.run && !blk?.content?.length) return null;
  const compiled = compileV2WorkoutPayload({
    id: `custom-${blk.id}`,
    code: '自訂',
    name: blk.customTitle?.trim() || (blk.content ? '自由組合' : '自訂跑步內容'),
    goal: '',
    phases: [],
    blocks: blk.content?.length ? blk.content : [{ ...blk.run, title: blk.run.title || '跑步主課表' }],
  });
  const insight = blk.content?.length ? blk.insight : blk.run.insight; // 編輯時依當時勾選的選手判讀後存下
  return {
    ...compiled,
    goal: insight?.goal || 'recovery',
    fatigueRisk: insight?.fatigueRisk || 'moderate',
    expectedRpe: insight?.expectedRpe ?? null,
    nextHardHours: insight?.nextHardHours ?? null,
    recoveryHours: insight
      ? { endurance: `${insight.nextHardHours} 小時`, speed: `${insight.nextHardHours} 小時` }
      : undefined,
    typeLabel: insight?.label || '',
    restPlanned: true,
  };
}

/** 內建課表只有文字（例如「48–60 小時」），取較短的那個數字 */
function hoursFromText(workout) {
  const match = /(\d+)/.exec(workout?.recoveryHours?.endurance || '');
  return match ? Number(match[1]) : null;
}

/** 課表本身的預定趟數、預期強度與恢復時數；缺的用判讀補上 */
export function workoutPlanOf(workout, athletes = []) {
  if (!workout) return null;
  const v2 = normalizeWorkoutToV2(workout);
  // 舊格式的自訂課表只有文字說明休息，只取原本就有的欄位
  const reliable = workout.schemaVersion === 2 || v2.blocks.every((b) => !b.restUnknown);
  const planned = reliable ? plannedOf(v2.blocks) : null;
  const insight = reliable
    ? analyzeSession(v2.blocks, { groupIds: getWorkoutGroupIds(workout), athletes })
    : null;
  return {
    plannedReps: reliable ? planned?.count ?? null : legacyReps(workout),
    plannedUnit: planned?.unit || '趟',
    expectedRpe: toNumberOrNull(workout.expectedRpe) ?? insight?.expectedRpe ?? null,
    nextHardHours: toNumberOrNull(workout.nextHardHours) ?? hoursFromText(workout) ?? insight?.nextHardHours ?? null,
    typeLabel: workout.typeLabel || insight?.label || '',
  };
}

function legacyReps(workout) {
  if (workout.structure?.continuousMins) return null;
  const isRun = ['dist', 'time'].includes(workout.segments?.[0]?.unitType) && !['RM', 'PLYO', 'CIRCUIT', 'TECH'].includes(workout.segments?.[0]?.mode);
  const total = (Number(workout.structure?.sets) || 1) * (Number(workout.structure?.reps) || 1);
  return isRun && total > 1 ? total : null;
}

/** 教練選「偏疲勞減量」時，預定趟數跟著減，才不會把照做的選手算成沒完成 */
function fatiguedReps(workout, planned) {
  if (planned === null || workout.fatigueRisk === 'recovery') return planned;
  const blocks = (normalizeWorkoutToV2(workout).blocks || []).filter((b) => b.type === 'run' && !isSkippedWhenTired(b));
  if (blocks.length > 1 || isStepped(blocks[0])) {
    return plannedOf(blocks.map((b) => (b.fatigueRule === 'keep' ? b : reduceRunBlock(b))))?.count ?? planned;
  }
  const { sets = 1, reps = 1 } = workout.structure || {};
  if (sets * reps !== planned) return cutCount(planned);
  const adjusted = fatigueAdjustReps(sets, reps);
  return adjusted.adjustedSets * adjusted.adjustedReps;
}

/** 一個時段的主課計畫：教練在週課表填的值優先，其次是課表本身 */
export function sessionPlanOf(slot, workoutMap, athlete = null) {
  const entries = (slot?.blocks || []).map((blk) => ({ blk, workout: resolvePlanWorkout(blk, workoutMap) })).filter((e) => e.workout);
  const main = entries.find((e) => e.blk.category === 'main') || entries[0];
  if (!main) return null;
  const base = workoutPlanOf(main.workout, athlete ? [athlete] : []);
  const plannedReps =
    toNumberOrNull(main.blk.plannedReps) ??
    (main.blk.readiness === 'fatigued' ? fatiguedReps(main.workout, base.plannedReps) : base.plannedReps);
  const expectedRpe = toNumberOrNull(main.blk.expectedRpe) ?? base.expectedRpe;
  if (plannedReps === null && expectedRpe === null) return null;
  return {
    key: `${slot.id}:${main.blk.id}`,
    label: `${slot.periodLabel || ''} ${main.workout.name}`.trim(),
    plannedReps,
    plannedUnit: base.plannedUnit,
    expectedRpe,
  };
}

export function dayPlansOf(dayPlan, workoutMap, athlete = null) {
  return (dayPlan?.sessions || []).map((slot) => sessionPlanOf(slot, workoutMap, athlete)).filter(Boolean);
}
