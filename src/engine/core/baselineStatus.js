/**
 * 生理基準（MAS／MSS）的測驗狀態與顯示工具（S6）
 * - 未測：不再以假基準（3000m 12:00、30m 飛躍 3.8/4.2 秒）補值，數值為 NaN。
 * - 互相矛盾（MSS ≤ MAS）：不再靜默改寫為 MAS+0.5，兩者都標記為需重測。
 * 用 NaN 而不是 null：畫面若漏改，算式與格式化不會當掉，也不會顯示成看起來像實測的數字。
 */

export const PENDING_LABEL = '待測';
export const RETEST_LABEL = '需重測';

export const BASELINE_NAMES = {
  mas: 'MAS（3000m／2000m／6 分鐘跑）',
  mss: 'MSS（30m 飛躍）',
  v800: '800m 目標成績或 MAS',
  v1500: '1500m 目標成績或 MAS',
};

export function isUsableSpeed(v) {
  return Number.isFinite(v) && v > 0;
}

/** 執行換算；輸入缺漏或格式錯誤時回傳 NaN，而不是拋錯或給預設值 */
export function safeSpeed(compute) {
  try {
    const v = compute();
    return isUsableSpeed(v) ? v : NaN;
  } catch {
    return NaN;
  }
}

export function baselineStatusOf(value, conflict) {
  if (conflict) return 'invalid';
  return isUsableSpeed(value) ? 'measured' : 'missing';
}

/** 基準不足時的輪廓診斷（欄位與 diagnoseProfile 相同） */
export function buildPendingDiag({ conflict = false } = {}) {
  return {
    mas: NaN,
    masKmh: NaN,
    mss: NaN,
    mssKmh: NaN,
    asr: NaN,
    asrKmh: NaN,
    srr: NaN,
    autoProfile: 'unknown',
    autoLabel: conflict ? RETEST_LABEL : PENDING_LABEL,
    shortCue: conflict
      ? 'MSS 低於或等於 MAS，兩者至少一項可能有誤，請重測後再判定輪廓與配速。'
      : '完成 MAS 與 MSS 測驗後，才會判定速度輪廓並產生對應配速。',
    warnings: conflict
      ? ['MSS 低於或等於 MAS：請檢查單位或重測（系統不再自動改寫 MSS）。']
      : [],
  };
}

/** 給教練看的一句說明；基準齊全時為空字串 */
export function describeBaseline({ masStatus, mssStatus }) {
  if (masStatus === 'invalid' || mssStatus === 'invalid') {
    return `${RETEST_LABEL}：MSS 低於或等於 MAS`;
  }
  const missing = [];
  if (masStatus === 'missing') missing.push('MAS');
  if (mssStatus === 'missing') missing.push('MSS');
  return missing.length > 0 ? `${PENDING_LABEL}：${missing.join('、')}` : '';
}

/** 速度數字（兩位小數）；未測時回傳 fallback */
export function fmtSpeedValue(v, fallback = PENDING_LABEL) {
  return isUsableSpeed(v) ? v.toFixed(2) : fallback;
}

/** 速度數字加單位；未測時只回傳 fallback（不接 m/s） */
export function fmtSpeedWithUnit(v, fallback = PENDING_LABEL) {
  return isUsableSpeed(v) ? `${v.toFixed(2)} m/s` : fallback;
}

/** 比值（如 SRR）；未測時回傳 fallback */
export function fmtRatio(v, fallback = PENDING_LABEL) {
  return Number.isFinite(v) ? v.toFixed(2) : fallback;
}
