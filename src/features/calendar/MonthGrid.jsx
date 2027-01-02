import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { phasePattern } from '../../theme/patterns';
import { WEEKDAY_HEADERS } from './calendarModel';
import { PHASE_BADGE_TONE } from './phaseTone';

const LEAVES_IN_CELL = 2; // 起始值，再多點那一天看

/** 月曆：一列一週，左邊是週期，格子裡是那天的課、比賽、行程和請假 */
export default function MonthGrid({ year, month, grid, dayPlans, athleteMap, selectedDate, onShiftMonth, onToday, onOpenWeek, onSelectDay }) {
  return (
    <section data-guide="month" className="field-sheet overflow-hidden xl:col-span-8">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line card-band px-4 py-2.5">
        <div className="flex w-full items-center justify-between gap-1 sm:w-auto sm:gap-2">
          <button
            type="button"
            onClick={() => onShiftMonth(-1)}
            aria-label="上個月"
            className="icon-btn inline-flex h-11 w-9 shrink-0 items-center justify-center rounded-full text-ink hover:bg-ink/5 sm:w-11"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <h2 className="whitespace-nowrap text-center sm:min-w-[8.5rem] text-base font-bold tabular-nums text-ink">
            {year} 年 {month} 月
          </h2>
          <button
            type="button"
            onClick={() => onShiftMonth(1)}
            aria-label="下個月"
            className="icon-btn inline-flex h-11 w-9 shrink-0 items-center justify-center rounded-full text-ink hover:bg-ink/5 sm:w-11"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onToday}
            className="link-text h-11 shrink-0 whitespace-nowrap px-1 text-sm font-bold text-track sm:px-3"
          >
            今天
          </button>
        </div>

      </div>

      <div className="overflow-x-auto">
        <div className="sm:min-w-[680px]">
          <div className="grid grid-cols-7 border-b border-line bg-paper text-xs text-muted sm:grid-cols-8">
            <div className="hidden border-r border-line px-2 py-2 sm:block">週期</div>
            {WEEKDAY_HEADERS.map((w) => (
              <div key={w} className="px-2 py-2 text-center">
                <span className="hidden sm:inline">週</span>{w.slice(1)}
              </div>
            ))}
          </div>

          <div className="divide-y divide-line">
            {grid.weeks.map((wk) => {
              const phaseTone =
                PHASE_BADGE_TONE[wk.phaseInfo.tone] || PHASE_BADGE_TONE.sand;
              return (
                <div key={wk.weekStart} className="grid grid-cols-7 sm:grid-cols-8">
                  <button
                    type="button"
                    onClick={() => onOpenWeek(wk.weekStart)}
                    title="去排這週的課"
                    className="hidden flex-col justify-between border-r border-line bg-paper p-2 text-left transition hover:bg-subtle sm:flex"
                  >
                    <div>
                      <span
                        className={`inline-block rounded-xs border px-1.5 py-0.5 text-[0.6875rem] font-bold ${phasePattern(wk.phaseInfo.code)} ${phaseTone}`}
                      >
                        {wk.phaseInfo.shortLabel}
                      </span>
                      {wk.phaseInfo.isAthleteSpecific && (
                        <div className="mt-0.5 text-[0.5625rem] font-extrabold text-track">
                          個人週期
                        </div>
                      )}
                    </div>
                    <div className="mt-2 inline-flex items-center gap-0.5 text-xs font-bold text-ink">
                      <span>
                        {wk.sheetCount > 0 ? '看課表' : '去排課'}
                      </span>
                      <ArrowRight className="h-3 w-3" />
                    </div>
                  </button>

                  {wk.days.map((d, dayIndex) => {
                    const plans = (dayPlans.get(wk.weekStart) || []).filter((x) => x.titles[dayIndex]);
                    const isSelected = d.dateIso === selectedDate;
                    return (
                      <button
                        key={d.dateIso}
                        type="button"
                        onClick={() => onSelectDay(d.dateIso)}
                        className={`flex min-h-[64px] min-w-0 flex-col items-stretch border-r border-line p-1 text-left transition last:border-r-0 sm:min-h-[104px] sm:p-1.5 ${
                          isSelected
                            ? 'bg-track-tint/60 ring-2 ring-inset ring-track'
                            : d.inCurrentMonth
                              ? 'bg-surface/50 hover:bg-surface'
                              : 'bg-paper/60 text-muted hover:bg-subtle'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span
                            className={`inline-flex h-5 min-w-5 items-center justify-center rounded-xs px-1 font-mono text-xs font-extrabold ${
                              d.isToday
                                ? 'bg-track text-white'
                                : d.inCurrentMonth
                                  ? 'text-ink'
                                  : 'text-muted'
                            }`}
                          >
                            {d.dayOfMonth}
                          </span>
                          {d.leaves.length > 0 && (
                            <span className="rounded-xs bg-sand-tint px-1 py-0.5 text-[0.6875rem] font-bold tabular-nums text-sand sm:hidden">
                              假{d.leaves.length}
                            </span>
                          )}
                        </div>

                        <div className="mt-1 space-y-0.5 overflow-hidden">
                          {d.meets.map((m) => (
                            <div
                              key={m.id || m.name}
                              className="pt-race truncate rounded-xs bg-track px-1 py-0.5 text-[0.6875rem] font-bold text-white"
                            >
                              {m.name}
                              {m.athleteIds?.length > 0 ? `(${m.athleteIds.length}人)` : ''}
                            </div>
                          ))}
                          {d.exams.map((ex) => (
                            <div
                              key={`${ex.start}-${ex.label}`}
                              className="pt-line truncate rounded-xs border border-sand/45 bg-sand-tint px-1 py-0.5 text-[0.6875rem] font-bold text-sand"
                            >
                              {ex.label}
                            </div>
                          ))}
                          {d.events.map((ev) => (
                            <div
                              key={ev.id}
                              className={`truncate rounded-xs border px-1 py-0.5 text-[0.6875rem] font-bold ${
                                ev.type === 'stop_practice'
                                  ? 'pt-slash border-sand/50 bg-sand-tint text-sand'
                                  : ev.type === 'camp' || ev.type === 'physio'
                                    ? 'border-turf/45 bg-turf-tint text-turf'
                                    : `${ev.type === 'time_trial' ? 'pt-solid ' : ''}border-line bg-paper text-ink`
                              }`}
                            >
                              {ev.title}
                            </div>
                          ))}
                          {d.leaves.slice(0, LEAVES_IN_CELL).map((lv) => (
                            <div key={lv.id} className="hidden truncate rounded-xs border border-sand/45 bg-sand-tint px-1 py-0.5 text-[0.6875rem] font-bold text-sand sm:block">
                              {lv.status === 'pending' ? '要請假' : '假'} {athleteMap.get(String(lv.athleteId))?.name || '選手'}
                            </div>
                          ))}
                          {d.leaves.length > LEAVES_IN_CELL && <div className="hidden text-xs font-bold text-sand sm:block">還有 {d.leaves.length - LEAVES_IN_CELL} 人請假</div>}
                          {plans.length > 0 && <span className="mx-auto mt-1 block h-1.5 w-1.5 rounded-full bg-mark/40 sm:hidden" />}
                          {plans.slice(0, 2).map((x) => (
                            <div key={x.id} className="hidden text-xs leading-snug text-ink sm:line-clamp-2">{plans.length > 1 && <span className="text-muted">{x.label} </span>}{x.titles[dayIndex]}</div>
                          ))}
                          {plans.length > 2 && <div className="hidden text-xs text-muted sm:block">還有 {plans.length - 2} 份</div>}
                        </div>
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
