import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { addDaysToDateKey } from '../../utils/taipeiDate';
import { getWeekStartMonday } from '../../utils/weeklySheetsEngine';
import HomeCard, { linkCls, smallBtn } from './HomeCard';
import { TONE } from './CalendarGlance';
import { buildCalendarWindow, WINDOW_WEEKS } from './calendarWindow';
import { md, rangeText, weekdayText } from './dateText';
import { buildWeekGlance } from './weekGlance';

const arrow = 'flex h-11 w-9 items-center justify-center text-muted';
const SHOWN = 6; // 起始值
const HEAD = ['一', '二', '三', '四', '五', '六', '日'];

/** 手機版的課表和行事曆合成一塊：上面選哪一天，下面是那天每一組練什麼。打開「五週」就是行事曆。
 * plans／calendar：「首頁顯示」只開其中一個時，就只放那一個 */
export default function DayPlan({ today, plans = true, calendar = true, onOpenWeek, onOpenDay, ...input }) {
  const { sheets, assignments, athletes, groups, workouts, competitions, examWeeks, teamEvents } = input;
  const [day, setDay] = useState(today);
  const [picked, setWide] = useState(false);
  const wide = !plans || (calendar && picked);
  const [from, setFrom] = useState(() => getWeekStartMonday(today));
  const weeks = wide ? WINDOW_WEEKS : 1;
  const weekStart = getWeekStartMonday(day);
  const cal = useMemo(() => buildCalendarWindow({ from, today, competitions, examWeeks, teamEvents, weeks }), [from, today, competitions, examWeeks, teamEvents, weeks]);
  const plan = useMemo(
    () => buildWeekGlance({ weekStart, today, sheets, assignments, athletes, groups, workouts, competitions, examWeeks, teamEvents }),
    [weekStart, today, sheets, assignments, athletes, groups, workouts, competitions, examWeeks, teamEvents]
  );
  const at = plan.days.findIndex((d) => d.iso === day);
  const events = cal.days.find((d) => d.iso === day)?.labels || [];
  const move = (n) => {
    setFrom(addDaysToDateKey(from, n * weeks * 7));
    setDay(addDaysToDateKey(day, n * weeks * 7));
  };
  const toggle = () => {
    setWide(!wide);
    setFrom(weekStart);
  };
  return (
    <HomeCard
      guide="weekglance calglance"
      title={!plans ? '行事曆' : day === today ? '今天的課' : `${md(day)}（${weekdayText(day)}）的課`}
      action={(
        <div className="flex items-center">
          <button type="button" aria-label={`往前 ${weeks} 週`} onClick={() => move(-1)} className={arrow}><ChevronLeft className="h-4 w-4" /></button>
          <button type="button" aria-label={`往後 ${weeks} 週`} onClick={() => move(1)} className={arrow}><ChevronRight className="h-4 w-4" /></button>
          {plans && calendar && <div className="wk-seg flex rounded-full p-0.5">
            {[['一週', false], ['五週', true]].map(([label, on]) => <button key={label} type="button" aria-pressed={wide === on} onClick={() => wide !== on && toggle()} className={`h-9 whitespace-nowrap rounded-full px-3 text-sm font-bold ${wide === on ? 'wk-seg-on text-ink' : 'text-muted'}`}>{label}</button>)}
          </div>}
        </div>
      )}
    >
      <div className="grid grid-cols-7 gap-1 px-3 pb-2.5">
        {HEAD.map((d) => <span key={d} className="text-center text-[0.8125rem] text-muted">{d}</span>)}
        {cal.days.map((d) => (
          <button key={d.iso} type="button" aria-pressed={d.iso === day} onClick={() => setDay(d.iso)} aria-label={`${md(d.iso)}${d.isToday ? '，今天' : ''}${d.labels.length ? `，${d.labels.join('、')}` : ''}`}
            className={`flex h-11 items-center justify-center rounded-[9px] text-base tabular-nums ${d.iso === day ? 'now-fill font-bold' : `${d.kind ? `font-bold ${TONE[d.kind]}` : d.isPast ? 'text-muted' : 'text-ink'} ${d.isToday ? 'cal-day is-today font-bold' : ''}`}`}>
            {d.day === 1 ? md(d.iso) : d.day}
          </button>
        ))}
      </div>
      {wide && cal.items.length > 0 && (
        <ul className="grid grid-cols-2 gap-x-3 gap-y-0.5 px-4 pb-2.5 text-sm">
          {cal.items.slice(0, SHOWN).map((x, i) => (
            <li key={`${x.kind}-${x.from}-${i}`} className="flex min-w-0 items-baseline gap-1.5">
              <span aria-hidden="true" className={`h-2.5 w-2.5 shrink-0 rounded-[3px] ${TONE[x.kind]}`} style={{ boxShadow: 'inset 0 0 0 1px currentColor' }} />
              <span className="min-w-0 truncate text-ink"><span className="text-muted tabular-nums">{rangeText(x.from, x.to, today)}</span> {x.label}</span>
            </li>
          ))}
        </ul>
      )}
      <ul className="divide-y divide-line border-t border-line">
        {events.length > 0 && <li><button type="button" onClick={() => onOpenDay(day)} className="min-h-11 w-full px-4 text-left text-base font-bold text-ink">{events.join('、')}</button></li>}
        {!plans && events.length === 0 && <li className="px-4 py-3 text-base text-muted">{day === today ? '今天' : `${md(day)}（${weekdayText(day)}）`}沒有比賽、停練或考試</li>}
        {plans && plan.rows.length === 0 && <li className="px-4 py-3 text-base text-muted">{weekStart === getWeekStartMonday(today) ? '這週' : '那一週'}還沒有課表</li>}
        {plans && plan.rows.map((row) => {
          const c = row.cells[at];
          return (
            <li key={row.id}>
              <button type="button" onClick={() => onOpenWeek(weekStart, row.id)} className="flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left">
                <span className="w-14 shrink-0"><span className="block truncate text-base font-bold leading-tight text-ink">{row.label}</span><span className="text-xs text-muted">{row.count} 人</span></span>
                <span className="min-w-0 flex-1 text-base leading-snug text-ink">
                  {c.stop ? <span className="font-bold text-sand">停練</span> : !c.sessions.length ? <span className="text-muted">休息</span> : c.sessions.map((s) => <span key={s.id} className="block break-words">{s.when && <span className="mr-1.5 text-sm text-muted">{s.when}</span>}{s.names.join('＋')}</span>)}
                </span>
                {c.hard && !c.stop && <span className="tint-strong shrink-0 rounded-full px-2 py-0.5 text-xs font-bold text-ink">高強度</span>}
              </button>
            </li>
          );
        })}
      </ul>
      <div className="flex items-center justify-between gap-2 border-t border-line py-1 pl-4 pr-2 text-sm text-ink">
        <span>{plans && [plan.withoutCount > 0 && `還沒有課表：${plan.without.map((g) => `${g.name} ${g.count} 人`).join('、')}`, plan.more > 0 && `還有 ${plan.more} 份課表`].filter(Boolean).join('，')}</span>
        {!plans ? <button type="button" onClick={() => onOpenDay(day)} className={linkCls}>打開行事曆</button> : plan.withoutCount > 0 ? <button type="button" onClick={() => onOpenWeek(weekStart)} className={smallBtn}>去排</button> : <button type="button" onClick={() => onOpenWeek(weekStart)} className={linkCls}>打開週課表</button>}
      </div>
    </HomeCard>
  );
}
