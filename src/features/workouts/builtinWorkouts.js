/** 內建課表總表：中長跑與跳部（原有）＋短跑、跳遠、跳高、基礎肌力（由 eventWorkouts 判讀後補上相容欄位） */
import { EVENT_SOURCES, EVENT_WORKOUT_SPECS } from '../../data/eventWorkouts';
import { addExercises, pick } from '../../data/exerciseLibrary';
import { JUMP_WORKOUTS } from '../../data/jumpWorkouts';
import { JUMP_WORKOUT_MOVES } from '../../data/jumpWorkoutMoves';
import { analyzeSession } from '../../engine/core/sessionInsight';
import { compileV2WorkoutPayload } from './workoutAdapter';

const SUPPORT_GOAL = { strength: 'strength_power', plyo: 'plyo_ankle', tech: 'jump_tech', circuit: 'circuit_core' };

function buildEventWorkout({ ref, ...spec }) {
  const insight = analyzeSession(spec.blocks, { groupIds: spec.groupIds });
  const lead = spec.blocks[0]?.type;
  const hours = HOURS[spec.id] || insight?.nextHardHours || 24;
  const { label, url } = EVENT_SOURCES[ref];
  return compileV2WorkoutPayload({
    ...spec,
    group_ids: spec.groupIds,
    schemaVersion: 2,
    builtin: true,
    isExtended: false,
    goal: insight?.goal || SUPPORT_GOAL[lead] || 'speed',
    fatigueRisk: insight?.fatigueRisk || (hours >= 48 ? 'high_cns' : 'moderate'),
    typeLabel: insight?.label || '',
    expectedRpe: insight?.expectedRpe ?? null,
    nextHardHours: hours,
    restPlanned: true,
    manualPlan: {},
    sourceRef: { label, url },
    lactateRef: `參考：${label}`,
    benefits: insight?.primary ? insight.primary.trains : insight?.label || '',
    recoveryHours: { endurance: `${hours} 小時`, speed: `${hours} 小時` },
    structure: {},
  });
}

// 接近全程助跑的跳躍衝擊大，比照硬課；賽前喚醒量很少，不加長
const HOURS = { l04: 48, l06: 48, h04: 48, h05: 48, h06: 48, s10: 48 };

/** J01–J13 的單一動作版：另外新增，原課表一個字都不動 */
export function splitJumpWorkouts() {
  return JUMP_WORKOUTS.filter((w) => JUMP_WORKOUT_MOVES[w.id]).map((w) => {
    const id = `${w.id}-split`;
    const blocks = addExercises([], JUMP_WORKOUT_MOVES[w.id].map(pick)).map((b, i) => ({
      ...b, id: `${id}-b${i + 1}`, items: b.items.map((it, j) => ({ ...it, id: `${id}-b${i + 1}-${j + 1}` })),
    }));
    const { segments: _segments, structure: _structure, ...rest } = w;
    return compileV2WorkoutPayload({ ...rest, id, code: `${w.code}-1`, name: `${w.name}（單一動作版）`, schemaVersion: 2, builtin: true, restPlanned: true, manualPlan: {}, blocks, structure: {} });
  });
}

let cache = null;
export function eventWorkouts() {
  cache ||= EVENT_WORKOUT_SPECS.map(buildEventWorkout);
  return cache;
}

let split = null;
const splitCache = () => (split ||= splitJumpWorkouts());

/** 補上清單裡沒有的內建課表；教練改過的版本（同 id）優先 */
export function mergeBuiltinWorkouts(list = []) {
  const have = new Set(list.map((w) => w.id));
  const missing = [...JUMP_WORKOUTS, ...eventWorkouts(), ...splitCache()].filter((w) => !have.has(w.id));
  return missing.length ? [...list, ...missing] : list;
}
