// 回報追蹤的資料邏輯（純函式）。只記幾點填的，不排快慢
import { addDaysToDateKey, toTaipeiDateKey } from '../../utils/taipeiDate';
import { buildActiveLeaveByAthlete } from '../calendar/leaveModel';
import { isReportedLog } from '../checkin/reportedLog';

export const TRACK_DAYS = 7;

export const STATUS = {
  done: { label: '填了', dot: 'bg-turf' },
  pre: { label: '只填練前', dot: 'bg-sand' },
  missing: { label: '沒填', dot: 'bg-line' },
  leave: { label: '請假', dot: 'bg-sand-tint border border-sand' },
  noPin: { label: '還沒設 PIN', dot: 'bg-line' },
  noConsent: { label: '沒有同意書', dot: 'bg-line' },
};
const ORDER = ['missing', 'pre', 'done', 'leave', 'noPin', 'noConsent'];

const pad = (n) => String(n).padStart(2, '0');

/** 台北時間的幾點幾分；不是當天填的就帶日期 */
export function clockText(iso, date) {
  if (!iso) return '';
  const t = new Date(new Date(iso).getTime() + 8 * 3600000);
  if (Number.isNaN(t.getTime())) return '';
  const day = t.toISOString().slice(0, 10);
  const clock = `${pad(t.getUTCHours())}:${pad(t.getUTCMinutes())}`;
  return day === date ? clock : `${Number(day.slice(5, 7))}/${Number(day.slice(8, 10))} ${clock}`;
}

/** 不是當天寫的 */
export const wroteLate = (checkin) => Boolean(checkin?.postAt) && toTaipeiDateKey(checkin.postAt) > checkin.date;

export const windowDates = (date) => Array.from({ length: TRACK_DAYS }, (_, i) => addDaysToDateKey(date, i - TRACK_DAYS + 1));

/**
 * 每人一列，days 是到 date 為止的 7 天。
 * consents：有有效同意書的選手 id（Set）；讀不到就傳 null，不亂說他沒交。
 */
export function buildTrackingRows({ athletes = [], checkins = [], replies = [], leaves = [], consents = null, date }) {
  const key = (id, d) => `${id}|${d}`;
  const byDay = new Map(checkins.map((c) => [key(c.athleteId, c.date), c]));
  const repliesOf = new Map();
  for (const r of replies) repliesOf.set(key(r.athleteId, r.date), [...(repliesOf.get(key(r.athleteId, r.date)) || []), r]);
  const dates = windowDates(date);
  const leaveOf = new Map(dates.map((d) => [d, buildActiveLeaveByAthlete(leaves, d)]));

  return athletes.map((athlete) => {
    const days = dates.map((d) => {
      const c = byDay.get(key(athlete.id, d)) || null;
      const log = (athlete.trainingLog || []).find((l) => l.date === d && isReportedLog(l)) || null;
      const answers = repliesOf.get(key(athlete.id, d)) || [];
      const status = c?.postAt || log ? 'done'
        : c?.preAt ? 'pre'
          : leaveOf.get(d).has(athlete.id) ? 'leave'
            : consents && !consents.has(athlete.id) ? 'noConsent'
              : athlete.hasPin === false ? 'noPin' : 'missing';
      return { date: d, status, checkin: c, log, replies: answers, waiting: Boolean(c?.note) && !answers.some((r) => !c.noteAt || r.at >= c.noteAt) };
    });
    return { athlete, days, today: days[days.length - 1], filled: days.filter((x) => x.status === 'done').length, waiting: days.filter((x) => x.waiting).length };
  });
}

/** 有話等你看的排前面，再來是沒填的。同一類照號碼布 */
export function sortRows(rows, view) {
  const rank = (r) => (view === 'week' ? (r.waiting ? 0 : 1) : r.today.waiting ? 0 : 1 + ORDER.indexOf(r.today.status));
  return [...rows].sort((a, b) => rank(a) - rank(b) || String(a.athlete.classSeat || a.athlete.name).localeCompare(String(b.athlete.classSeat || b.athlete.name), 'zh-Hant'));
}

export function summarize(rows) {
  const count = (s) => rows.filter((r) => r.today.status === s).length;
  return { done: count('done'), pre: count('pre'), missing: count('missing'), leave: count('leave'), noPin: count('noPin'), noConsent: count('noConsent'), waitingToday: rows.filter((r) => r.today.waiting).length, waitingWeek: rows.reduce((n, r) => n + r.waiting, 0) };
}

/** 一天的時間說明。舊紀錄沒有時間，直接說沒有，不推估 */
export function timeLines({ checkin, log, date }) {
  const out = [];
  if (checkin?.preAt) out.push(`練前 ${clockText(checkin.preAt, date)}`);
  if (checkin?.postAt) {
    const first = clockText(checkin.postAt, date);
    const last = clockText(checkin.lastAt, date);
    out.push(`練後 ${first}${checkin.filledBy === 'coach' ? '，教練代填' : wroteLate(checkin) ? '，補寫' : ''}${last && last !== first ? `，${last} 改過` : ''}`);
  } else if (log) out.push('練後有填，當時還沒記時間');
  if (checkin?.offline) out.push('有一次是沒網路時填的，用手機的時間');
  return out;
}
