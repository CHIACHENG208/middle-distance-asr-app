/** 一堂課累在哪裡：四種，各 0–4 級。等級是依文獻排的起始值，教練可以調整。 */
import { getWorkoutGroupIds } from '../../data/defaultGroups';
import { analyzeSession, isHardJumpItem, isHardSpeedItem } from './sessionInsight';
import { normalizeWorkoutToV2 } from '../../features/workouts/workoutAdapter';

export const FATIGUE_KINDS = [
  { id: 'tendon', label: '肌腱與腿後', short: '腿後' },
  { id: 'muscle', label: '肌肉力量', short: '肌力' },
  { id: 'cardio', label: '心肺與痠', short: '心肺' },
  { id: 'volume', label: '跑量衝擊', short: '跑量' },
];
export const LEVEL_TEXT = ['無', '低', '中', '高', '很高'];
export const HEAVY_LEVEL = 3;

//                      肌腱 肌肉 心肺 跑量
const LEVELS = {
  acceleration:        [3, 3, 1, 1],
  max_velocity:        [3, 3, 1, 1],
  sprint_endurance:    [3, 3, 3, 1],
  speed_endurance:     [3, 3, 3, 1],
  lactate_production:  [2, 3, 4, 1],
  lactate_tolerance:   [2, 2, 4, 2],
  vo2max:              [1, 2, 4, 2],
  threshold:           [1, 1, 2, 3],
  intensive_tempo:     [1, 2, 2, 2],
  tempo:               [1, 1, 1, 2],
  strides:             [1, 1, 0, 1],
  easy:                [1, 1, 1, 2],
  strength_heavy:      [2, 4, 1, 0],
  strength:            [1, 3, 1, 0],
  plyo:                [4, 2, 1, 0],
  tech_jump:           [4, 2, 1, 0],
  tech_speed:          [3, 3, 1, 1],
  tech:                [1, 1, 0, 0],
  circuit:             [0, 2, 2, 0],
  supp:                [1, 1, 0, 0],
};
const EMPTY = [0, 0, 0, 0];

function fromBlocks(blocks, groupIds) {
  const session = analyzeSession(blocks, { groupIds });
  if (!session) return null;
  // 判讀把所有技術課都叫 tech；全程助跑的跳躍、全速接棒和跨欄要另外算
  const has = (test) => blocks.some((b) => b.type === 'tech' && (b.items || []).some(test));
  const extra = [...(has(isHardJumpItem) ? ['tech_jump'] : []), ...(has(isHardSpeedItem) ? ['tech_speed'] : [])];
  const small = new Set(session.runs.filter((r) => r.insight.small).flatMap((r) => r.insight.types));
  return [...session.types, ...extra].reduce((acc, type) => {
    const row = LEVELS[type] || EMPTY;
    return acc.map((v, i) => Math.max(v, small.has(type) ? Math.min(2, row[i]) : row[i]));
  }, EMPTY);
}

// 只有文字、沒有積木的舊課表
const FROM_RISK = {
  high_cns: [3, 3, 1, 1],
  high_lactate: [2, 3, 4, 1],
  high_metabolic: [1, 2, 4, 2],
  moderate: [1, 2, 2, 2],
  low: [1, 1, 2, 3],
  recovery: [1, 1, 1, 1],
  taper: [1, 1, 1, 1],
};
// 教練標成低負荷、恢復、賽前減量的課，最多算到「中」
const LIGHT_RISK = new Set(['low', 'recovery', 'taper']);
const cache = new WeakMap();

/**
 * groupId：看這堂課的選手是哪一組。同一份 5×400m，短跑組算節奏跑，中長跑組算配速課。
 * @returns {{ levels: number[], heavy: boolean, lead: object|null }}
 */
export function fatigueOf(workout, groupId = '') {
  if (!workout) return { levels: EMPTY, heavy: false, lead: null };
  if (!cache.has(workout)) cache.set(workout, new Map());
  const mine = cache.get(workout);
  if (mine.has(groupId)) return mine.get(groupId);
  const v2 = normalizeWorkoutToV2(workout);
  const raw =
    fromBlocks(v2?.blocks || [], groupId ? [groupId] : getWorkoutGroupIds(workout)) ||
    FROM_RISK[workout.fatigueRisk] ||
    EMPTY;
  const levels = LIGHT_RISK.has(workout.fatigueRisk) ? raw.map((v, i) => (i < 3 ? Math.min(2, v) : v)) : raw;
  const top = Math.max(...levels.slice(0, 3));
  const out = {
    levels,
    // 跑量是整週累積的，不單獨讓一堂課變成「重的課」
    heavy: top >= HEAVY_LEVEL,
    lead: top > 0 ? FATIGUE_KINDS[levels.indexOf(top)] : null,
  };
  mine.set(groupId, out);
  return out;
}

/** 只知道課的類型時（排課引擎用），各累到哪裡 */
export const levelsOfType = (type) => LEVELS[type] || EMPTY;

/** 前後兩堂都高的那幾種；用來說明為什麼要隔開 */
export function overlapOf(a, b) {
  return FATIGUE_KINDS.filter((_, i) => i < 3 && a.levels[i] >= HEAVY_LEVEL && b.levels[i] >= HEAVY_LEVEL);
}
