/**
 * 晨間量測（HRV、安靜心率、睡眠）一定要帶日期。
 * 沒有日期、或不是今天的數字，不能當成「今天」；歷史值仍留在 wellnessHistory 算個人基線。
 */
const KEEP_DAYS = 90;
const num = (v, min) => (Number(v) > min ? Number(v) : null);

/** 只有今天量的才回傳，其他給 null */
export function todayMorning({ hrv = {}, sleep = {}, logs = [], today }) {
  const log = [...logs].reverse().find((l) => String(l?.date || '').slice(0, 10) === today) || {};
  const hrvToday = hrv.measuredOn === today;
  const sleepToday = sleep.measuredOn === today;
  return {
    hrv: { ...hrv, todayRmssd: log.hrvMs ?? (hrvToday ? hrv.todayRmssd ?? null : null), todayRhr: log.rhrBpm ?? (hrvToday ? hrv.todayRhr ?? null : null) },
    sleep: { ...sleep, hours: log.sleepHours ?? (sleepToday ? sleep.hours ?? null : null), score: sleepToday ? sleep.score ?? null : null },
  };
}

/** 手錶同步回來的資料併進去：歷史依日期合併，當日值整組換掉，不會留下一半舊的 */
export function mergeWellness({ hrv = {}, sleep = {} }, well) {
  if (!well) return { hrv, sleep };
  const byDate = new Map((Array.isArray(hrv.wellnessHistory) ? hrv.wellnessHistory : []).map((x) => [String(x.date).slice(0, 10), x]));
  for (const row of well.hrvHistory || []) {
    const d = String(row.date).slice(0, 10);
    byDate.set(d, { ...(byDate.get(d) || {}), ...row });
  }
  const wellnessHistory = [...byDate.values()].sort((a, b) => String(a.date).localeCompare(String(b.date))).slice(-KEEP_DAYS);
  const date = String(well.date || '').slice(0, 10);
  const newer = (own) => Boolean(date) && date >= String(own.measuredOn || '');
  return {
    hrv: { ...hrv, wellnessHistory, ...(newer(hrv) ? { todayRmssd: num(well.hrvMs, 10), todayRhr: num(well.rhrBpm, 30), measuredOn: date } : {}) },
    sleep: { ...sleep, ...(newer(sleep) && (num(well.sleepHours, 0) || num(well.sleepScore, 0)) ? { hours: num(well.sleepHours, 0), score: num(well.sleepScore, 0), measuredOn: date } : {}) },
  };
}
