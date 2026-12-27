// 首頁的行事曆（純函式）：從這一週開始往後 5 週，不照月份切，月底也看得到下個月
import { addDaysToDateKey } from '../../utils/taipeiDate';
import { TEAM_EVENT_TYPE_MAP } from '../calendar/calendarModel';
import { dayOf } from './dateText';

export const WINDOW_WEEKS = 5; // 起始值

// 同一天有好幾件事時，顏色照這個順序挑
const ORDER = ['meet', 'stop', 'exam', 'test', 'other'];

export function buildCalendarWindow({ from, today, competitions = [], examWeeks = [], teamEvents = [], weeks = WINDOW_WEEKS }) {
  const to = addDaysToDateKey(from, weeks * 7 - 1);
  const items = [
    ...competitions.map((c) => ({ kind: 'meet', label: c.name, from: dayOf(c.date), to: dayOf(c.endDate) })),
    ...examWeeks.map((x) => ({ kind: 'exam', label: x.label || '段考', from: dayOf(x.start), to: dayOf(x.end) })),
    ...teamEvents.map((e) => ({
      kind: e.type === 'stop_practice' ? 'stop' : e.type === 'time_trial' ? 'test' : 'other',
      label: e.title || TEAM_EVENT_TYPE_MAP[e.type]?.short || '備忘',
      from: dayOf(e.startDate || e.date), to: dayOf(e.endDate),
    })),
  ]
    .filter((x) => x.from && x.label)
    .map((x) => ({ ...x, to: x.to && x.to > x.from ? x.to : x.from }))
    .filter((x) => x.to >= from && x.from <= to)
    .sort((a, b) => a.from.localeCompare(b.from) || ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind));

  const days = Array.from({ length: weeks * 7 }, (_, i) => {
    const iso = addDaysToDateKey(from, i);
    const own = items.filter((x) => x.from <= iso && iso <= x.to);
    return { iso, day: Number(iso.slice(8, 10)), isToday: iso === today, isPast: iso < today, kind: ORDER.find((k) => own.some((x) => x.kind === k)) || null, labels: own.map((x) => x.label) };
  });
  return { from, to, days, items: items.filter((x) => x.to >= today || from > today) };
}
