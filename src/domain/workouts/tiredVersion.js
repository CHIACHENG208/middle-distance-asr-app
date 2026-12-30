/**
 * 有些課表原本就寫好「偏疲勞的時候做什麼」（data/jumpTiredPlans.js）。這裡把它換成一份減好的課表，
 * 選手端、教練端、LINE、跑量和預定趟數都讀同一份。教練改過內容的課表不套用，照一般減量，免得減錯動作。
 */
import { ASK_COACH, JUMP_TIRED_PLANS } from '../../data/jumpTiredPlans';
import { JUMP_WORKOUTS } from '../../data/jumpWorkouts';
import { markAsWritten, readDoseLine } from './legacyDose';
import { normalizeWorkoutToV2 } from './workoutAdapter';

const SKIP_TEXT = '今天比較累，這段先不做。';
const SHIPPED = new Map(JUMP_WORKOUTS.map((w) => [w.id, w]));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
// 沒寫組數的跳躍，次數以 0 計，不拿預設值去算觸地次數
const keepText = (it) => markAsWritten(it.name.includes(ASK_COACH) && 'value' in it ? { ...it, value: 0 } : it);
/** 教練端每段上面寫的「單組次數」，跟著第一個動作減量後的次數 */
const leadReps = (seg, [first]) => {
  const dose = seg.unitType === 'reps' && Array.isArray(first) ? readDoseLine(first[1]) : null;
  return dose?.unit === 'reps' ? { unitVal: dose.reps } : {};
};
const asOld = ({ blocks, schemaVersion, restNote, ...rest }) => rest;

/** 要做的段落，內容和內建課表一字不差才算沒改過；整段不做的不用比 */
function isUntouched(workout, plan) {
  const shipped = SHIPPED.get(workout.id)?.segments || [];
  if (workout.segments?.length !== shipped.length || plan.blocks.length !== shipped.length) return false;
  if (!plan.blocks.every((lines, i) => !lines || same(workout.segments[i].exercises, shipped[i].exercises))) return false;
  return !workout.blocks || same(workout.blocks, normalizeWorkoutToV2(asOld(workout)).blocks);
}

function build(workout) {
  const plan = JUMP_TIRED_PLANS[workout.id];
  if (!plan || !isUntouched(workout, plan)) return null;
  const asWritten = new Set(plan.blocks.flatMap((lines) => lines || []).filter((x) => Array.isArray(x) && !readDoseLine(x[1])).map((x) => x[1]));
  const old = {
    ...asOld(workout),
    ...(plan.risk ? { fatigueRisk: plan.risk } : {}),
    structure: { ...workout.structure, ...plan.dose },
    segments: workout.segments.map((seg, i) => (plan.blocks[i]
      ? { ...seg, ...leadReps(seg, plan.blocks[i]), ...(plan.titles?.[i] ? { label: plan.titles[i] } : {}), ...(plan.seconds && seg.unitType === 'sec' ? { unitVal: plan.seconds } : {}), exercises: plan.blocks[i].map((x) => (Array.isArray(x) ? x[1] : seg.exercises[x])) }
      : seg)),
  };
  const asIs = (it) => (asWritten.has(it.name) ? keepText(it) : it);
  const v2 = normalizeWorkoutToV2(old);
  const blocks = v2.blocks.map((b, i) => (plan.blocks[i]
    ? { ...b, fatigueRule: 'keep', ...(b.items ? { items: b.items.map(asIs) } : {}) }
    : { ...b, fatigueRule: 'skip_on_red', skipText: SKIP_TEXT }));
  return {
    ...v2,
    blocks,
    tiredNote: plan.skip ? `今天不做：${plan.skip.join('；')}` : '',
    // 只留要做的段落，照一般課表估時間、跑量和預定趟數
    doing: { ...old, segments: old.segments.filter((_, i) => plan.blocks[i]) },
  };
}

const cache = new WeakMap();

/** 這份課偏疲勞時專用的內容；沒有就是 null */
export function ownTiredVersion(workout) {
  if (!workout || !JUMP_TIRED_PLANS[workout.id]) return null;
  if (!cache.has(workout)) cache.set(workout, build(workout));
  return cache.get(workout);
}

/** 減量日要顯示的課表：有專用內容就用它，沒有就是原本的，再由各段的規則去減 */
export const tiredSourceOf = (workout) => ownTiredVersion(workout) || normalizeWorkoutToV2(workout);
