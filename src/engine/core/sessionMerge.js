/**
 * 課次合併：同一堂課的手錶紀錄與選手回報只算一次（U3）。
 *
 * 資料庫保留兩筆原始紀錄，這裡只在計算時合併，不改動也不刪除原始資料。
 * 資料庫沒有存開始時間，所以只能用「同一天＋訓練時間」配對：
 *   1. 手錶與回報的時間相差在 20 分鐘或 35% 以內 → 同一堂。
 *   2. 當天只有一筆回報，且手錶各段加總沒有超過回報時間太多 → 手錶是分段記錄（熱身／主課／緩和）。
 *   3. 其他情況不合併，寧可多留一筆「缺強度」，也不猜。
 */
import { toNumberOrNull } from '../../utils/nullableNumber';

const DEVICE_SOURCES = new Set(['Garmin', 'COROS', 'Strava', 'Apple Watch', 'CSV 匯入']);
const TOLERANCE_MIN = 20;
const TOLERANCE_RATIO = 0.35;

const dateOf = (log) => String(log?.date || log?.log_date || '').slice(0, 10);
const durationOf = (log) => toNumberOrNull(log?.durationMin) || 0;

export function hasSessionRpe(log) {
  return toNumberOrNull(log?.cr10) !== null;
}

function toleranceOf(report) {
  return Math.max(TOLERANCE_MIN, durationOf(report) * TOLERANCE_RATIO);
}

function combine(report, devices) {
  const sum = (key) => devices.reduce((s, d) => s + (toNumberOrNull(d[key]) || 0), 0);
  const firstValue = (key) => report[key] ?? devices.find((d) => d[key] !== null && d[key] !== undefined)?.[key];
  const hrRows = devices.filter((d) => Number(d.avgHr) > 0 && durationOf(d) > 0);
  const hrMinutes = hrRows.reduce((s, d) => s + durationOf(d), 0);
  const avgHr = hrMinutes
    ? Math.round(hrRows.reduce((s, d) => s + Number(d.avgHr) * durationOf(d), 0) / hrMinutes)
    : report.avgHr;
  const maxHr = Math.max(0, ...[report, ...devices].map((l) => Number(l.maxHr) || 0));
  const distanceKm = Math.max(Number(report.distanceKm) || 0, sum('distanceKm'));
  const trimp = sum('trimp');

  return {
    ...report,
    distanceKm: distanceKm > 0 ? Number(distanceKm.toFixed(2)) : report.distanceKm,
    avgHr,
    maxHr: maxHr || undefined,
    trimp: trimp > 0 ? trimp : report.trimp,
    cadenceSpm: firstValue('cadenceSpm'),
    powerW: firstValue('powerW'),
    gctMs: firstValue('gctMs'),
    voCm: firstValue('voCm'),
    hrvMs: firstValue('hrvMs'),
    rhrBpm: firstValue('rhrBpm'),
    sleepHours: firstValue('sleepHours'),
    mergedLogIds: devices.map((d) => d.id),
  };
}

export function mergeTrainingSessions(logs = []) {
  const list = Array.isArray(logs) ? logs : [];
  const byDate = new Map();
  for (const log of list) {
    const key = dateOf(log);
    if (!byDate.has(key)) byDate.set(key, []);
    byDate.get(key).push(log);
  }

  const replacement = new Map(); // 回報 → 合併後
  const absorbed = new Set(); // 已併入回報的手錶紀錄

  for (const [key, day] of byDate) {
    if (!key) continue;
    const reports = day.filter((l) => !DEVICE_SOURCES.has(l.source) && hasSessionRpe(l) && durationOf(l) > 0);
    const devices = day.filter((l) => DEVICE_SOURCES.has(l.source) && !hasSessionRpe(l));
    if (!reports.length || !devices.length) continue;

    // 先配時間最接近的一組
    const pairs = reports
      .flatMap((r) => devices.map((d) => ({ r, d, gap: Math.abs(durationOf(r) - durationOf(d)) })))
      .filter(({ r, gap }) => gap <= toleranceOf(r))
      .sort((a, b) => a.gap - b.gap);
    const matched = new Map();
    for (const { r, d } of pairs) {
      if (matched.has(r) || absorbed.has(d)) continue;
      matched.set(r, [d]);
      absorbed.add(d);
    }

    // 只有一筆回報時，檢查手錶是否把同一堂課分成幾段
    if (reports.length === 1) {
      const report = reports[0];
      const total = devices.reduce((s, d) => s + durationOf(d), 0);
      if (total <= durationOf(report) + TOLERANCE_MIN) {
        devices.forEach((d) => absorbed.add(d));
        matched.set(report, devices);
      }
    }
    for (const [report, parts] of matched) replacement.set(report, combine(report, parts));
  }

  return list.filter((l) => !absorbed.has(l)).map((l) => replacement.get(l) || l);
}

export const MIN_RPE_COVERAGE = 0.7;

/** 近 N 天有訓練的課次中，多少堂有回報強度。sessions 為 0 時 ratio 為 null。 */
export function summarizeRpeCoverage(sessions = [], { fromKey, toKey } = {}) {
  const inRange = (Array.isArray(sessions) ? sessions : []).filter((l) => {
    const d = dateOf(l);
    return d && durationOf(l) > 0 && (!fromKey || d >= fromKey) && (!toKey || d <= toKey);
  });
  const withRpe = inRange.filter(hasSessionRpe).length;
  return {
    sessions: inRange.length,
    withRpe,
    ratio: inRange.length ? withRpe / inRange.length : null,
  };
}
