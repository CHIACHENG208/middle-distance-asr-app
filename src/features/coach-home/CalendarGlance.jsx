import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { addDaysToDateKey } from '../../utils/taipeiDate';
import { getWeekStartMonday } from '../../utils/weeklySheetsEngine';
import HomeCard, { linkCls } from './HomeCard';
import { buildCalendarWindow, WINDOW_WEEKS } from './calendarWindow';
import { md, rangeText } from './dateText';

export const TONE = {
  meet: 'pt-race race-fill',
  stop: 'pt-slash bg-sand-tint text-sand',
  exam: 'pt-line bg-grape-tint text-grape',
  test: 'pt-solid bg-sky-tint text-sky',
  other: 'tint-strong text-ink',
};
const SHOWN = 4; // 起始值
const arrow = 'icon-btn flex h-11 w-9 items-center justify-center text-muted hover:text-ink';

/** 從這週起 5 週：比賽、停練、段考、測驗。點一天去看那天的安排 */
export default function CalendarGlance({ today, competitions, examWeeks, teamEvents, onOpenDay }) {
  const [step, setStep] = useState(0);
  const from = addDaysToDateKey(getWeekStartMonday(today), step * WINDOW_WEEKS * 7);
  const view = useMemo(() => buildCalendarWindow({ from, today, competitions, examWeeks, teamEvents }), [from, today, competitions, examWeeks, teamEvents]);
  return (
    <HomeCard
      block="calendar" guide="calglance"
      title={<>行事曆<span className="ml-1.5 whitespace-nowrap text-sm font-normal text-muted tabular-nums">{rangeText(view.from, view.to)}</span></>}
      action={(
        <div className="flex items-center">
          <button type="button" aria-label="往前 5 週" onClick={() => setStep((n) => n - 1)} className={arrow}><ChevronLeft className="h-4 w-4" /></button>
          <button type="button" aria-label="往後 5 週" onClick={() => setStep((n) => n + 1)} className={arrow}><ChevronRight className="h-4 w-4" /></button>
          <button type="button" onClick={() => onOpenDay('')} className={linkCls}>打開</button>
        </div>
      )}
    >
      <div className="cal-body">
        <div className="grid flex-1 auto-rows-fr grid-cols-7 gap-0.5 px-3">
          {['一', '二', '三', '四', '五', '六', '日'].map((d) => <span key={d} className="flex items-center justify-center text-[0.8125rem] text-muted">{d}</span>)}
          {view.days.map((d) => (
            <button key={d.iso} type="button" onClick={() => onOpenDay(d.iso)} title={d.labels.join('、') || undefined} aria-label={`${md(d.iso)}${d.isToday ? '，今天' : ''}${d.labels.length ? `，${d.labels.join('、')}` : ''}`}
              className={`cal-day flex min-h-8 items-center justify-center whitespace-nowrap rounded-[7px] text-sm tabular-nums hover:outline hover:outline-1 hover:outline-line-strong ${d.isToday ? 'is-today font-bold' : ''} ${d.kind ? `font-bold ${TONE[d.kind]}` : d.isPast ? 'text-muted' : 'text-ink'}`}>
              {d.day === 1 ? md(d.iso) : d.day}
            </button>
          ))}
        </div>
        <ul className="shrink-0 space-y-0.5 px-4 pb-3 pt-2 text-sm">
          {view.items.length === 0 && <li className="text-muted">這 5 週沒有比賽、停練或考試</li>}
          {view.items.slice(0, view.items.length > SHOWN ? SHOWN - 1 : SHOWN).map((x, i) => (
            <li key={`${x.kind}-${x.from}-${i}`} className="flex items-baseline gap-2">
              <span aria-hidden="true" className={`h-2.5 w-2.5 shrink-0 rounded-[3px] shadow-[inset_0_0_0_1px_currentColor] pt-sm ${TONE[x.kind]}`} />
              <span className="w-[4.75rem] shrink-0 text-muted tabular-nums">{rangeText(x.from, x.to, today)}</span>
              <span className="min-w-0 flex-1 truncate font-bold text-ink" title={x.label}>{x.label}</span>
            </li>
          ))}
          {view.items.length > SHOWN && <li><button type="button" onClick={() => onOpenDay('')} className="text-muted underline underline-offset-4">還有 {view.items.length - SHOWN + 1} 件</button></li>}
        </ul>
      </div>
    </HomeCard>
  );
}
