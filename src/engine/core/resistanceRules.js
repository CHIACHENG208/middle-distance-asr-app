/**
 * 重訓處方規則（resistance-1.0）
 *
 * 依據：
 * - ACSM 2026（Currier 等，18 歲以上健康成人，137 篇系統性回顧）：
 *   最大肌力 ≥ 80% 1RM、每動作 2–3 組、排在課的前段、每週 ≥ 2 次；
 *   肌肥大每週 ≥ 10 組；爆發力 30–70% 1RM、每動作總次數 ≤ 24 下、向心盡量快，可用舉重衍生動作。
 *   做到力竭、器材種類、組間休息長短（< 1 分 vs > 1 分）、週期化都沒有一致的差別。
 * - ACSM 2009（Ratamess 等）：連續兩次課都比目標多做 1–2 下，下次加重 2–10%。
 * - 青少年（Lloyd 2014 國際共識、NSCA 2009）：有合格指導、先學會動作再加重。
 *
 * ACSM 2026 只納入成人，本隊是國中生；下面的年齡上限與提醒門檻是設計值，不是文獻直接給的數字。
 */
import { isOlympicLift } from '../disciplines/strength';

export const RESISTANCE_RULES_VERSION = 'resistance-1.0';

/** 三種目標的成人實證範圍（ACSM 2026） */
export const RESISTANCE_GOALS = {
  strength: { label: '最大肌力', pctMin: 80, setsMin: 2, setsMax: 3, perWeekMin: 2, note: '較重的重量、完整活動範圍、排在課的前段' },
  hypertrophy: { label: '肌肥大', weeklySetsMin: 10, note: '每個肌群每週 10 組以上；離心加重有幫助' },
  power: { label: '爆發力', pctMin: 30, pctMax: 70, repsTotalMax: 24, note: '中等重量、每個動作總次數 24 下以內、往上盡量快' },
};

/** 國中生 %1RM 提醒門檻（設計值）：超過就提醒確認技術與指導，不擋存檔 */
export const YOUTH_PCT_ALERT = 85;

const POWER_WORDS = ['擺盪', '跳躍蹲', '蹲跳', '藥球', '爆發', 'swing', 'jump squat', 'push press', 'med ball'];

/** 這個動作算不算爆發力動作（舉重衍生動作或明寫的爆發動作） */
export function isPowerMove(name = '') {
  const n = String(name || '').trim().toLowerCase();
  if (!n) return false;
  return isOlympicLift(n) || POWER_WORDS.some((w) => n.includes(w));
}

const num = (v) => {
  const x = Number(String(v ?? '').replace('%', ''));
  return Number.isFinite(x) ? x : null;
};

/** 一項動作的總次數（組 × 次）；單位是秒或公尺時不算 */
export function totalReps(item = {}) {
  const sets = num(item.sets);
  const reps = num(item.repsValue ?? item.reps);
  const mode = item.measureMode || item.measure || 'reps';
  if (!sets || !reps || !['reps', 'per_side'].includes(mode)) return null;
  return sets * reps;
}

/**
 * 檢查一段重訓課，回傳給教練看的提醒（不改內容、不擋存檔）
 * @param {Array} items 重訓動作（StrengthBlockEditor 的格式）
 * @param {{youth?: boolean}} opts youth 預設 true（本隊是國中生）
 * @returns {Array<{code: string, level: 'info'|'warn', itemId?: string, text: string}>}
 */
export function checkStrengthItems(items = [], { youth = true } = {}) {
  const list = (items || []).filter((it) => String(it?.name || '').trim());
  const notes = [];

  list.forEach((it) => {
    const power = isPowerMove(it.name);
    const reps = totalReps(it);
    const pct = it.loadMode === 'pct_1rm' ? num(it.loadValue) : null;

    if (power && reps && reps > RESISTANCE_GOALS.power.repsTotalMax) {
      notes.push({ code: 'power_volume', level: 'warn', itemId: it.id, text: `${it.name}：共 ${reps} 下。爆發力動作每個動作 24 下以內效果較好，例如 4×6 或 6×4。` });
    }
    if (power && pct && !isOlympicLift(it.name) && pct > RESISTANCE_GOALS.power.pctMax) {
      notes.push({ code: 'power_load', level: 'info', itemId: it.id, text: `${it.name}：${pct}% 偏重。練爆發力時，這類動作用 30–70% 1RM、往上盡量快。` });
    }
    if (youth && pct && pct >= YOUTH_PCT_ALERT) {
      notes.push({ code: 'youth_load', level: 'warn', itemId: it.id, text: `${it.name}：${pct}% 1RM。國中生用到這個重量前，請確認動作已經熟練，而且有教練在旁邊看。` });
    }
  });

  // 爆發力動作排在一般肌力動作後面
  const firstNonPower = list.findIndex((it) => !isPowerMove(it.name) && it.loadMode === 'pct_1rm');
  const latePower = firstNonPower >= 0 ? list.slice(firstNonPower + 1).find((it) => isPowerMove(it.name)) : null;
  if (latePower) {
    notes.push({ code: 'order', level: 'info', itemId: latePower.id, text: `${latePower.name} 排在後面。爆發力和主要肌力動作放在課的前段，趁還不累的時候做。` });
  }

  return notes;
}

/**
 * 加重建議（ACSM 2009）：連續兩次課都比目標多做 1–2 下以上，下次加重。
 * 大肌群多關節動作加 5–10%，小肌群或單關節加 2–5%（設計值：取文獻 2–10% 的範圍分兩段）。
 * @param {{targetReps: number, lastTwo: number[], loadKg?: number, bigLift?: boolean}} p
 */
export function suggestLoadIncrease({ targetReps, lastTwo = [], loadKg = null, bigLift = true } = {}) {
  const t = num(targetReps);
  const done = (lastTwo || []).map(num).filter((x) => x != null);
  if (!t || done.length < 2) return { increase: false, reason: 'not_enough_data' };
  const ok = done.slice(-2).every((d) => d >= t + 1);
  if (!ok) return { increase: false, reason: 'not_yet' };
  const [lo, hi] = bigLift ? [5, 10] : [2, 5];
  const kg = num(loadKg);
  return {
    increase: true,
    pctRange: [lo, hi],
    kgRange: kg ? [Math.round(kg * (1 + lo / 100) * 2) / 2, Math.round(kg * (1 + hi / 100) * 2) / 2] : null,
    text: `連續兩次都多做 1 下以上，下次可以加重 ${lo}–${hi}%。`,
  };
}

// NSCA 2009 青少年立場聲明已列在 PERIOD_SOURCES
export const RESISTANCE_SOURCES = [
  { label: 'ACSM 2026：阻力訓練處方立場聲明（成人，137 篇系統性回顧）', url: 'https://doi.org/10.1249/MSS.0000000000003897' },
  { label: 'ACSM 2009：阻力訓練的進階模式（加重 2–10% 的規則）', url: 'https://doi.org/10.1249/MSS.0b013e3181915670' },
  { label: 'Lloyd 2014：青少年阻力訓練國際共識', url: 'https://doi.org/10.1136/bjsports-2013-092952' },
];
