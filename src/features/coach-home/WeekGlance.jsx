import { useMemo, useState } from 'react';
import { addDaysToDateKey } from '../../utils/taipeiDate';
import { getWeekStartMonday } from '../../utils/weeklySheetsEngine';
import HomeCard, { linkCls, smallBtn } from './HomeCard';
import { md } from './dateText';
import { buildWeekGlance } from './weekGlance';
import { useLookOn } from '../../theme/look';

/** 每份課表一列、一天一格。只看不改，點了才去週課表 */
export default function WeekGlance({ today, onOpenWeek, ...input }) {
  const { sheets, assignments, athletes, groups, workouts, competitions, examWeeks, teamEvents } = input;
  const thisWeek = getWeekStartMonday(today);
  const [offset, setOffset] = useState(0);
  const weekStart = addDaysToDateKey(thisWeek, offset * 7);
  const view = useMemo(
    () => buildWeekGlance({ weekStart, today, sheets, assignments, athletes, groups, workouts, competitions, examWeeks, teamEvents }),
    [weekStart, today, sheets, assignments, athletes, groups, workouts, competitions, examWeeks, teamEvents]
  );
  const roomy = view.rows.length <= 2; // 列數少，格子高，就把每一項分行寫
  const swatch = useLookOn('nav'); // 這個外觀的高強度格子是搭配色，不是深色
  const tight = view.rows.length > 3; // 列數多就壓矮，整塊不要比旁邊高太多

  return (
    <HomeCard
      block="week" guide="weekglance" title={offset ? '下週的課' : '這週的課'}
      hint={view.rows.some((r) => r.cells.some((c) => c.hard)) ? (swatch ? <><span aria-hidden="true" className="cell-hard mr-1 inline-block h-3 w-3 rounded-[3px] align-[-1px]" />高強度</> : '深色是高強度') : ''}
      action={(
        <div className="flex items-center gap-1">
          <div className="wk-seg flex rounded-full p-0.5">
            {['這週', '下週'].map((label, i) => <button key={label} type="button" aria-pressed={offset === i} onClick={() => setOffset(i)} className={`h-9 whitespace-nowrap rounded-full px-3 text-sm font-bold ${offset === i ? 'wk-seg-on text-ink' : 'text-muted'}`}>{label}</button>)}
          </div>
          <button type="button" onClick={() => onOpenWeek(weekStart)} className={linkCls}>打開週課表</button>
        </div>
      )}
    >
      <div className="week-grid flex-1 px-3 pb-3" style={{ gridTemplateRows: `min-content repeat(${Math.max(1, view.rows.length)}, minmax(${tight ? '3.25rem' : '4.25rem'}, auto))` }}>
        <span aria-hidden="true" />
        {view.days.map((d) => (
          <div key={d.iso} className={`flex min-w-0 flex-col items-center justify-center rounded-[7px] py-1 text-center text-sm leading-tight ${d.isToday ? 'now-fill font-bold' : 'text-muted'}`}>
            <span className="whitespace-nowrap tabular-nums">{d.short} {md(d.iso)}</span>
            {(d.meet || d.exam) && <span className={`max-w-full truncate text-xs font-bold ${d.isToday ? '' : d.meet ? 'text-track' : 'text-grape'}`} title={d.meet?.name || d.exam?.label}>{d.meet ? '比賽' : d.exam.label || '段考'}</span>}
          </div>
        ))}
        {view.rows.length === 0 && <p className="col-span-full flex items-center justify-center text-base text-muted">{offset ? '下週' : '這週'}還沒有課表</p>}
        {view.rows.map((row) => (
          <Row key={row.id} row={row} days={view.days} roomy={roomy} tight={tight} onOpen={() => onOpenWeek(weekStart, row.id)} />
        ))}
      </div>
      {(view.withoutCount > 0 || view.more > 0) && (
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-line px-4 py-1.5 text-sm text-ink">
          <span>{view.withoutCount > 0 ? <>還沒有課表：{view.without.map((g) => `${g.name} ${g.count} 人`).join('、')}</> : `還有 ${view.more} 份課表`}{view.withoutCount > 0 && view.more > 0 ? `　另外還有 ${view.more} 份課表` : ''}</span>
          <button type="button" onClick={() => onOpenWeek(weekStart)} className={smallBtn}>{view.withoutCount > 0 ? '去排' : '去看'}</button>
        </div>
      )}
    </HomeCard>
  );
}

function Row({ row, days, roomy, tight, onOpen }) {
  return (
    <>
      <div className="flex min-w-0 flex-col justify-center pr-1">
        <span className="line-clamp-3 break-words text-sm font-bold leading-tight text-ink" title={row.label}>{row.label}</span>
        <span className="text-xs text-muted tabular-nums">{row.count} 人</span>
      </div>
      {row.cells.map((c, i) => {
        const text = c.sessions.map((s) => `${s.when ? `${s.when} ` : ''}${s.names.join('＋')}`).join('；');
        const tone = c.stop ? 'pt-slash bg-sand-tint text-sand' : !c.sessions.length ? 'text-muted' : c.hard ? 'cell-hard font-bold text-ink' : 'cell text-ink';
        return (
          <button key={c.iso} type="button" onClick={onOpen} title={text || undefined} aria-label={`${row.label} ${days[i].short} ${md(c.iso)}：${c.stop ? '停練' : text || '休息'}${c.hard && !c.stop ? '，高強度' : ''}`}
            className={`week-cell flex min-w-0 flex-col items-center justify-center gap-0.5 overflow-hidden rounded-[7px] px-1.5 py-1 text-center text-[0.8125rem] leading-snug hover:outline hover:outline-1 hover:outline-line-strong ${tone} ${days[i].isToday ? 'is-today' : ''}`}>
            {c.stop && <span className="font-bold">停練</span>}
            {!c.stop && !c.sessions.length && '休'}
            {!c.stop && c.sessions.map((s) => (
              <span key={s.id} className="max-w-full">
                {(roomy ? s.names : [s.names.join('＋')]).map((n, k) => (
                  <span key={n} className={`break-words ${roomy ? 'line-clamp-3' : c.sessions.length > 1 ? (tight ? 'line-clamp-1' : 'line-clamp-2') : tight ? 'line-clamp-2' : 'line-clamp-3'}`}>
                    {k === 0 && s.when && <span className="mr-1 text-xs font-normal text-muted">{s.when}</span>}{n}
                  </span>
                ))}
              </span>
            ))}
          </button>
        );
      })}
    </>
  );
}
