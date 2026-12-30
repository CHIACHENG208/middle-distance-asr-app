/** 賽季用的日期計算，一律用日曆日 */

export const DAY_MS = 86400000;

export function parseIsoDateUtc(isoStr) {
  if (!isoStr) return null;
  const clean = String(isoStr).slice(0, 10);
  const parts = clean.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return null;
  return new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
}

export function formatIsoDateUtc(dateObj) {
  return dateObj.toISOString().slice(0, 10);
}

export function getMondayUtc(dateObj) {
  const d = new Date(dateObj.getTime());
  const day = d.getUTCDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setUTCDate(d.getUTCDate() + diff);
  return d;
}

export function addDaysIso(isoStr, days) {
  const d = parseIsoDateUtc(isoStr);
  if (!d) return isoStr;
  d.setUTCDate(d.getUTCDate() + days);
  return formatIsoDateUtc(d);
}
