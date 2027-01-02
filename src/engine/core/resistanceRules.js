/**
 * 重訓處方規則（resistance-1.0）
 *
 * 依據：
 * - ACSM 2026（Currier 等，18 歲以上健康成人，137 篇系統性回顧）：
 *   最大肌力 ≥ 80% 1RM、每動作 2–3 組、排在課的前段、每週 ≥ 2 次；
 *   肌肥大每週 ≥ 10 組；爆發力 30–70% 1RM、每動作總次數 ≤ 24 下、向心盡量快，可用舉重衍生動作。
 *   做到力竭、器材種類、組間休息長短（< 1 分 vs > 1 分）、週期化都沒有一致的差別。
 * - ACSM 2009（Ratamess 等）：連續兩次課都比目標多做 1–2 下，下次加重 2–10%（系統預設改照 CSCS 2-for-2）。
 * - 動作排序、目標範圍照教練的 CSCS 規範（cscsRules.js）。
 * - 青少年（NSCA 2009，已讀全文；Lloyd 2014 只列為延伸閱讀）：有合格指導、先學會動作再加重。
 *
 * ACSM 2026 只納入成人。規範與研究不同時，系統照 CSCS 當預設。
 */
import { isOlympicLift } from '../disciplines/strength';
import { CSCS_GOALS, cscsLoadIncrease } from './cscsRules';

export const RESISTANCE_RULES_VERSION = 'resistance-1.1';

/** 三種目標的成人實證範圍（ACSM 2026） */
export const RESISTANCE_GOALS = {
  strength: { label: '最大肌力', pctMin: 80, setsMin: 2, setsMax: 3, perWeekMin: 2, note: '較重的重量、完整活動範圍、排在課的前段' },
  hypertrophy: { label: '肌肥大', weeklySetsMin: 10, note: '每個肌群每週 10 組以上；離心加重有幫助' },
  power: { label: '爆發力', pctMin: 30, pctMax: 70, repsTotalMax: 24, note: '中等重量、每個動作總次數 24 下以內、往上盡量快' },
};

/** 國中生 %1RM 提醒門檻（設計值）：超過就提醒確認技術與指導，不擋存檔 */
export const YOUTH_PCT_ALERT = 85;

const POWER_WORDS = ['擺盪', '跳躍蹲', '蹲跳', '藥球', '爆發', 'swing', 'jump squat', 'push press', 'med ball'];

const SINGLE_JOINT_WORDS = ['彎舉', '三頭', '側平舉', '飛鳥', '腿後收', '舉踵', '腿伸展', '勾腳尖', 'curl', 'raise', 'fly', 'extension', 'pushdown', '下壓'];

/** 單關節輔助動作（CSCS 第 17 章排序的最後一類） */
export function isSingleJointMove(name = '') {
  const n = String(name || '').trim().toLowerCase();
  return Boolean(n) && !isPowerMove(n) && SINGLE_JOINT_WORDS.some((w) => n.includes(w));
}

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

const moveRank = (name) => (isPowerMove(name) ? 0 : isSingleJointMove(name) ? 2 : 1);
const inRange = (v, [lo, hi]) => v >= lo && v <= hi;

/**
 * 檢查一段重訓課，回傳給教練看的提醒（不改內容、不擋存檔）
 * @param {Array} items 重訓動作（StrengthBlockEditor 的格式）
 * @param {{goal?: string, youth?: boolean}} opts goal：CSCS 訓練目標；youth 預設 true（本隊是國中生）
 * @returns {Array<{code: string, level: 'info'|'warn', itemId?: string, text: string, src: string}>}
 */
export function checkStrengthItems(items = [], { goal = '', youth = true } = {}) {
  const list = (items || []).filter((it) => String(it?.name || '').trim());
  const notes = [];
  const g = CSCS_GOALS[goal];

  list.forEach((it) => {
    const power = isPowerMove(it.name);
    const reps = totalReps(it);
    const pct = it.loadMode === 'pct_1rm' ? num(it.loadValue) : null;
    const perSet = ['reps', 'per_side'].includes(it.measureMode || 'reps') ? num(it.repsValue) : null;

    if (g) {
      const off = [];
      if (pct != null && !inRange(pct, g.pct)) off.push(`重量 ${pct}%（${g.pct[0] ? `${g.pct[0]}–` : '≤'}${g.pct[1]}%）`);
      if (perSet != null && !inRange(perSet, g.reps)) off.push(`每組 ${perSet} 下（${g.reps[0]}–${g.reps[1]} 下）`);
      const sets = num(it.sets);
      if (sets != null && !inRange(sets, g.sets)) off.push(`${sets} 組（${g.sets[0]}–${g.sets[1]} 組）`);
      const rest = num(it.restSec);
      if (rest != null && rest > 0 && !inRange(rest, g.restSec)) off.push(`休息 ${rest} 秒（${g.restSec[0]}–${g.restSec[1]} 秒）`);
      if (off.length) notes.push({ code: 'goal_range', level: 'info', itemId: it.id, src: 'cscs', text: `${it.name}：${off.join('、')}，不在「${g.label}」的範圍。` });
    }
    if (power && reps && reps > RESISTANCE_GOALS.power.repsTotalMax && !g) {
      notes.push({ code: 'power_volume', level: 'info', itemId: it.id, src: 'acsm2026', text: `${it.name}：共 ${reps} 下。研究建議爆發力動作每個動作 24 下以內，例如 4×6 或 6×4。` });
    }
  });

  // 排序：爆發力 → 多關節 → 單關節（CSCS 第 17 章）
  let maxRank = -1;
  let maxName = '';
  const ordered = new Set();
  list.forEach((it) => {
    const r = moveRank(it.name);
    if (r < maxRank && !ordered.has(r) && !it.pairedWithPrev) {
      ordered.add(r);
      notes.push({ code: 'order', level: 'warn', itemId: it.id, src: 'cscs', text: `${it.name}排在${maxName}後面。順序建議：爆發力 → 多關節 → 單關節；上下肢交替、推拉交替或配對做可以例外。` });
    }
    if (r > maxRank) { maxRank = r; maxName = it.name; }
  });

  if (youth && list.some((it) => it.loadMode === 'pct_1rm' && num(it.loadValue) >= 85)) {
    notes.push({ code: 'youth_load', level: 'info', src: 'cscs', text: '國中生：CSCS 青少年建議每組 6–15 下；用到 85% 以上請確認動作熟練、有人在旁邊看。' });
  }

  return notes;
}

/** 加重建議：照 CSCS 2-for-2（見 cscsRules.cscsLoadIncrease） */
export const suggestLoadIncrease = cscsLoadIncrease;

// NSCA 2009 青少年立場聲明已列在 PERIOD_SOURCES
export const RESISTANCE_SOURCES = [
  { label: 'ACSM 2026：阻力訓練處方立場聲明（成人，137 篇系統性回顧）', url: 'https://doi.org/10.1249/MSS.0000000000003897' },
  { label: 'ACSM 2009：阻力訓練的進階模式（加重 2–10% 的規則）', url: 'https://doi.org/10.1249/MSS.0b013e3181915670' },
  { label: 'Lloyd 2014：青少年阻力訓練國際共識（延伸閱讀；系統沒有用到其中的數字）', url: 'https://doi.org/10.1136/bjsports-2013-092952' },
];
