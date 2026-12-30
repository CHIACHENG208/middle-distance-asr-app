/**
 * 「偏疲勞減量」的規則只寫在這裡，各畫面和計算都從這裡拿。
 * 只管減多少；要不要減由教練或狀態判斷決定。部位不舒服的減量在 tissueRules.js，賽前減量在 periodization/。
 *
 * 目標是少 20–30%（起始值）。跑步的趟數乘 0.73 再取整數，其他乘 0.75；兩個數字不同是沿用原本的算法。
 */
import { isStepped, isTextOnlyCompound, setsOf } from './runSteps';

const RUN_SHARE = 0.73;
export const FATIGUE_SHARE = 0.75;

/** 組數或次數減量，至少留 1 */
export const cutCount = (n) => Math.max(1, Math.round(n * FATIGUE_SHARE));

/** 連續跑減量後幾分鐘，至少 10 分鐘。畫面上寫的要再取整數 */
export const cutMinutes = (minutes) => Math.max(10, minutes * FATIGUE_SHARE);
export const cutWholeMinutes = (minutes) => Math.max(10, Math.round(minutes * FATIGUE_SHARE));

/** 區塊設定「疲勞的時候」怎麼做：略過、減量、照做 */
export const isSkippedWhenTired = (block) => block?.fatigueRule === 'skip_on_red';
export const isCutWhenTired = (block) => block?.fatigueRule === 'reduce';

/**
 * 跑步間歇減量，維持整數的組數和趟數：
 * 多組、每組 1–2 趟的減組；其他減趟；只有一趟的減時間。
 */
export function fatigueAdjustReps(sets, reps) {
  if (sets === 1 && reps === 1) {
    return { adjustedSets: 1, adjustedReps: 1, reductionPct: 25, reductionLabel: '-25% 時間' };
  }
  if (sets >= 3 && reps <= 2) {
    const newSets = Math.max(1, Math.round(sets * RUN_SHARE));
    const pct = Math.round((1 - newSets / sets) * 100);
    return { adjustedSets: newSets, adjustedReps: reps, reductionPct: pct, reductionLabel: `-${pct}%` };
  }
  if (sets === 2 && reps <= 2) {
    return { adjustedSets: 1, adjustedReps: reps, reductionPct: 50, reductionLabel: '-50%' };
  }
  let newReps = Math.max(1, Math.round(reps * RUN_SHARE));
  if (newReps === reps && reps > 1) newReps = reps - 1;
  const pct = Math.round((1 - newReps / reps) * 100);
  return { adjustedSets: sets, adjustedReps: newReps, reductionPct: pct, reductionLabel: `-${pct}%` };
}

const num = (v, fallback = 0) => (v !== '' && v !== null && Number.isFinite(Number(v)) ? Number(v) : fallback);

/** 跑步區塊減量：多組減組、多趟減趟、金字塔拿掉最後一段、連續跑減時間或距離 */
export function reduceRunBlock(block) {
  const cut = (n) => fatigueAdjustReps(1, n).adjustedReps;
  if (isTextOnlyCompound(block)) return block;
  if (isStepped(block)) {
    if (setsOf(block) > 1) return { ...block, sets: fatigueAdjustReps(setsOf(block), 1).adjustedSets };
    if (block.steps.some((s) => num(s.reps, 1) > 1)) {
      return { ...block, steps: block.steps.map((s) => (num(s.reps, 1) > 1 ? { ...s, reps: cut(num(s.reps, 1)) } : s)) };
    }
    return block.steps.length > 1 ? { ...block, steps: block.steps.slice(0, -1) } : block;
  }
  const sets = setsOf(block);
  const reps = num(block.reps, 1);
  if (sets * reps > 1) {
    const next = fatigueAdjustReps(sets, reps);
    return { ...block, sets: next.adjustedSets, reps: next.adjustedReps };
  }
  if (block.unit === 'time') return { ...block, durationSec: Math.round((num(block.durationSec) * FATIGUE_SHARE) / 30) * 30 };
  return num(block.distanceM) >= 2000 ? { ...block, distanceM: Math.round((num(block.distanceM) * FATIGUE_SHARE) / 100) * 100 } : block;
}

/** 舊格式、內容不只一段的內建課表，估跑量時的份量：[照課表, 減量後] */
const OLD_WORKOUT_DOSES = {
  w14: { easySec: [1500, 1200] },
  w15: { easyMin: [20, 15], reps300: [3, 2], reps200: [2, 1] },
  w16: { reps: [5, 4] },
  w17: { minutes: [20, 14] },
  w20: { sets: [2, 1] },
  w22: { easyMin: [15, 12], reps150: [2, 0] },
};
export const oldWorkoutDose = (id, fatigued) =>
  Object.fromEntries(Object.entries(OLD_WORKOUT_DOSES[id] || {}).map(([key, pair]) => [key, pair[fatigued ? 1 : 0]]));
