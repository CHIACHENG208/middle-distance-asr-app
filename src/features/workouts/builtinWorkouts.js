/** 內建課表總表：中長跑與跳部（原有）＋短跑、跳遠、跳高、基礎肌力（由 eventWorkouts 判讀後補上相容欄位） */
import { EVENT_SOURCES, EVENT_WORKOUT_SPECS } from '../../data/eventWorkouts';
import { FIELD_WORKOUT_SPECS } from '../../data/fieldWorkouts';
import { addExercises, pick } from '../../data/exerciseLibrary';
import { JUMP_WORKOUTS } from '../../data/jumpWorkouts';
import { plainWording, wordingOf } from '../../data/workoutWording';
import { JUMP_WORKOUT_MOVES } from '../../data/jumpWorkoutMoves';
import { analyzeSession } from '../../engine/core/sessionInsight';
import { SUPPORT_GOAL } from './autoPlan';
import { compileV2WorkoutPayload } from './workoutAdapter';
import { WARMUP_SPECS } from '../../data/warmupWorkouts';
import { lightPlanOf } from './roles';
import { SUPP_SPECS } from '../../data/suppExercises';
import { SUPPORT_RULES } from '../../engine/core/sessionRules';
import { suppSetItems, suppTitle } from './suppLibrary';

const ALL = ['distance', 'sprint', 'jumps'];

function buildEventWorkout({ ref, light, ...spec }) {
  const insight = analyzeSession(spec.blocks, { groupIds: spec.groupIds });
  const lead = spec.blocks[0]?.type;
  const hours = light ? 24 : HOURS[spec.id] || insight?.nextHardHours || 24;
  const source = EVENT_SOURCES[ref] || { label: '起始值，沒有直接對應的文獻', url: '' };
  const { label, url } = source;
  return compileV2WorkoutPayload({
    ...spec,
    group_ids: spec.groupIds,
    schemaVersion: 2,
    builtin: true,
    isExtended: false,
    goal: insight?.goal || SUPPORT_GOAL[lead] || 'speed',
    fatigueRisk: light || insight?.fatigueRisk || (hours >= 48 ? 'high_cns' : 'moderate'),
    typeLabel: insight?.label || '',
    expectedRpe: insight?.expectedRpe ?? null,
    nextHardHours: hours,
    restPlanned: true,
    manualPlan: {},
    sourceRef: { label, url },
    lactateRef: url ? `參考：${label}` : label,
    benefits: TRAINS[spec.id] || insight?.primary?.trains || TRAINS[spec.id.slice(0, 2)],
    recoveryHours: { endurance: `${hours} 小時`, speed: `${hours} 小時` },
    structure: {},
  });
}

// 接近全程助跑的跳躍衝擊大，比照高強度課；賽前喚醒量很少，不加長
const HOURS = { l04: 48, l06: 48, h04: 48, h05: 48, h06: 48, h08: 48, h09: 48, h11: 48, s10: 48, t01: 48, t02: 48, t03: 48 };

/** J01–J13 的單一動作版：另外新增，原課表一個字都不動 */
export function splitJumpWorkouts() {
  return JUMP_WORKOUTS.filter((w) => JUMP_WORKOUT_MOVES[w.id]).map((w) => {
    const id = `${w.id}-split`;
    const blocks = addExercises([], JUMP_WORKOUT_MOVES[w.id].map(pick)).map((b, i) => ({
      ...b, id: `${id}-b${i + 1}`, items: b.items.map((it, j) => ({ ...it, id: `${id}-b${i + 1}-${j + 1}` })),
    }));
    const { segments: _segments, structure: _structure, ...rest } = plainWording(w);
    const { name } = wordingOf(w.id);
    return compileV2WorkoutPayload({ ...rest, id, code: `${w.code}-1`, name: `${name}（單一動作版）`, schemaVersion: 2, builtin: true, restPlanned: true, manualPlan: {}, blocks, structure: {} });
  });
}

const TRAINS = {
  fr: '練接棒的時機和口令', fu: '練跨欄的節奏和過欄動作', fj: '練助跑和起跳的動作', fd: '沒有場地時維持體能和動作', fd03: '考試週保持速度感', fd04: '比賽前保持速度感，不累積疲勞',
  s01: '練起跑和前 30m 加速', s02: '練推蹬力量，落地衝擊比平地小', s03: '練最高速度', s09: '第一次練最高速度，從短距離開始', s10: '賽前保持速度感，不累積疲勞',
  s04: '練 100m 後段撐住速度', s05: '練連續多趟都跑得快', s06: '恢復，順便練跑姿和基礎體能', s07: '恢復，順便練基礎體能', s08: '練起跑和腿的彈性',
  s21: '練彎道速度', s22: '練 200m 後段撐住速度', s41: '練 400m 比賽速度', s42: '練 400m 的體能和節奏', s43: '練 400m 最後 100m 撐住', s44: '練 400m 的基礎體能',
  l01: '練助跑加速和短助跑起跳', l02: '練基本跳躍和落地', l03: '練助跑速度接起跳', l04: '練中距離助跑的完整跳遠', l05: '練助跑速度，把步點量準', l06: '練全程助跑，熟悉比賽流程',
  h01: '練弧線跑和剪式起跳', h02: '練起跳速度和腳踝彈性', h03: '練弧線助跑的速度', h04: '練短助跑過桿動作', h05: '練全助跑過桿', h06: '熟悉比賽升桿流程', h07: '練最後三步的節奏和弧線，衝擊較低', h08: '把助跑接到往上跳', h09: '由 5 步加到 7 步，保持最後三步的節奏', h10: '練起跳時腳怎麼放、擺動腿怎麼提', h11: '練腳快速離地，把力量往上送', h12: '練起跳腿的髖、膝和腳踝力量，不跳高',
  t01: '練三跳的腳步順序和節奏', t02: '把短助跑接到三級跳', t03: '練全程助跑和比賽節奏',
  p01: '練大腿、腿後、小腿和核心', p02: '練臀部、單腳力量和核心', p03: '第一次練跳躍，從低衝擊開始', p04: '練單腳彈跳和跨步跳',
};

let cache = null;
export function eventWorkouts() {
  cache ||= [...EVENT_WORKOUT_SPECS, ...FIELD_WORKOUT_SPECS].map(buildEventWorkout);
  return cache;
}

/** 內建熱身與收操 */
function warmupWorkouts() {
  return WARMUP_SPECS.map(({ items, ...spec }) => compileV2WorkoutPayload({
    ...spec, ...lightPlanOf(spec.roles), group_ids: spec.groupIds, phases: ['GPP', 'SPP', 'COMP'], schemaVersion: 2, builtin: true, isExtended: false, restPlanned: true, manualPlan: {},
    blocks: [{ id: `${spec.id}-b1`, type: 'moves', title: spec.roles[0] === 'warmup' ? '熱身動作' : '收操', fatigueRule: 'keep', items: items.map((it, i) => ({ ...it, id: `${spec.id}-${i + 1}` })) }],
    recoveryHours: { endurance: '不影響下一堂', speed: '不影響下一堂' }, structure: {},
  }));
}
let warm = null;
const warmCache = () => (warm ||= warmupWorkouts());

/** 內建補強：基本操、拉力帶、環形短拉力帶、等長推牆 */
function suppWorkouts() {
  const { hours, rpe, shortLabel } = SUPPORT_RULES.supp;
  return SUPP_SPECS.map(({ id, code, name, set }) => {
    const items = suppSetItems(set).map((it, i) => ({ ...it, id: `${id}-${i + 1}` }));
    return compileV2WorkoutPayload({
      id, code, name, roles: ['aux', 'warmup'], groupIds: ALL, group_ids: ALL, phases: ['GPP', 'SPP', 'COMP'], schemaVersion: 2, builtin: true, isExtended: false,
      goal: SUPPORT_GOAL.supp, fatigueRisk: 'low', expectedRpe: rpe, nextHardHours: hours, typeLabel: shortLabel, restPlanned: true, manualPlan: {}, lactateRef: '組數、次數、秒數是起始值，照隊上平常做的改。',
      blocks: [{ id: `${id}-b1`, type: 'supp', title: suppTitle(items), fatigueRule: 'keep', items }],
      recoveryHours: { endurance: `${hours} 小時`, speed: `${hours} 小時` }, structure: {},
    });
  });
}
let supp = null;
const suppCache = () => (supp ||= suppWorkouts());

let split = null;
const splitCache = () => (split ||= splitJumpWorkouts());

/** 補上清單裡沒有的內建課表；教練改過的版本（同 id）優先 */
export function mergeBuiltinWorkouts(list = []) {
  const have = new Set(list.map((w) => w.id));
  const missing = [...JUMP_WORKOUTS, ...eventWorkouts(), ...splitCache(), ...warmCache(), ...suppCache()].filter((w) => !have.has(w.id));
  return [...list, ...missing].map(plainWording);
}
