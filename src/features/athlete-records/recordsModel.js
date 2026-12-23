import {
  formatAthleticMark, isHigherBetterEvent, isWindAffectedEvent, normalizeEventKey, parseAthleticMark,
} from '../../engine/seasonEngine';
import { addDaysToDateKey } from '../../utils/taipeiDate';

const windOf = (r) => (r.wind === null || r.wind === undefined || r.wind === '' ? null : Number(r.wind));

/** 正式成績整理成同一種格式，新的在前；超風另外標記，不算最佳 */
export function resultRows(results = []) {
  return (Array.isArray(results) ? results : [])
    .filter((r) => r && !r.deleted_at && !r.deletedAt)
    .map((r) => {
      const event = normalizeEventKey(r.event) || r.event;
      const wind = windOf(r);
      return {
        id: r.id || `${r.meet_date || r.meetDate}-${event}-${r.mark_raw || r.markRaw}`,
        event,
        meet: r.meet_name || r.meetName || '比賽',
        date: String(r.meet_date || r.meetDate || '').slice(0, 10),
        detail: [r.round, r.place].filter(Boolean).join('・'),
        mark: r.mark_raw || r.markRaw || '',
        wind,
        overWind: isWindAffectedEvent(event) && wind !== null && wind > 2,
        notes: r.notes || '',
      };
    })
    .sort((a, b) => b.date.localeCompare(a.date));
}

/** 正式成績表＋選手檔案裡的舊成績，同一筆只算一次 */
export function mergeResults(table, athlete) {
  const byId = new Map();
  const own = (table || []).filter((r) => r && (r.athlete_id === athlete?.id || r.athleteId === athlete?.id));
  for (const r of [...own, ...(athlete?.specialtyMetrics?.competitionResults || [])]) {
    if (!r || r.deleted_at || r.deletedAt) continue;
    const key = r.id || `${r.meet_date || r.meetDate}-${r.event}-${r.mark_raw || r.markRaw}`;
    if (!byId.has(key)) byId.set(key, r);
  }
  return [...byId.values()];
}

/** 每個項目最好的一次：檔案裡的最佳＋正式成績一起比 */
export function bestMarks(athlete, results = []) {
  const best = new Map();
  const put = (rawEvent, mark, date) => {
    const event = normalizeEventKey(rawEvent);
    const val = parseAthleticMark(mark, event);
    if (!event || !val) return;
    const prev = best.get(event);
    if (!prev || (isHigherBetterEvent(event) ? val > prev.val : val < prev.val)) {
      best.set(event, { event, val, mark: formatAthleticMark(val, event).replace(/s$/, ''), date: date || '' });
    }
  };
  (athlete?.personalBests || []).forEach((pb) => put(pb.event, pb.mark, pb.date));
  resultRows(results).filter((r) => !r.overWind).forEach((r) => put(r.event, r.mark, r.date));
  const main = normalizeEventKey(athlete?.mainEvent);
  return [...best.values()].sort((a, b) => (b.event === main) - (a.event === main));
}

/** 最近 n 天每天練多少；同一天兩堂加起來，沒有紀錄就是 0 */
export function dailyLoads(history = [], today, days = 14) {
  const byDay = new Map();
  for (const h of Array.isArray(history) ? history : []) {
    const d = String(h?.date || '').slice(0, 10);
    const load = Number(h?.srpeLoad) || 0;
    byDay.set(d, { load: (byDay.get(d)?.load || 0) + load, count: (byDay.get(d)?.count || 0) + 1 });
  }
  return Array.from({ length: days }, (_, i) => {
    const date = addDaysToDateKey(today, i - days + 1);
    const hit = byDay.get(date);
    return { date, load: Math.round(hit?.load || 0), logged: Boolean(hit) };
  });
}

/** 最近 7 天和前 7 天比；前一週沒有紀錄就不比 */
export function weekOverWeek(daily) {
  const sum = (list) => list.reduce((a, d) => a + d.load, 0);
  const last = sum(daily.slice(-7));
  const prev = sum(daily.slice(-14, -7));
  const prevDays = daily.slice(-14, -7).filter((d) => d.logged).length;
  return { days: daily.slice(-7).filter((d) => d.logged).length, last, prev, pct: prevDays >= 3 && prev > 0 ? Math.round((last / prev - 1) * 100) : null };
}
