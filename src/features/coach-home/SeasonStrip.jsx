import { useMemo, useState } from 'react';
import { md, weekdayText } from './dateText';
import { buildSeasonStrips } from './seasonStrip';
import { linkCls } from './HomeCard';

const TONE = {
  turf: 'pt-blank bg-turf-tint text-turf',
  sand: 'pt-slash bg-sand-tint text-sand',
  sky: 'pt-solid bg-sky-tint text-sky',
  grape: 'pt-line bg-grape-tint text-grape',
  race: 'pt-race race-fill',
  none: 'tint text-muted',
};
const FROM = { race: '照比賽日期推算', sheet: '照週課表' };

/** 這週在哪個階段、第幾週，離下一場比賽多遠。點一週就去排那週 */
export default function SeasonStrip({ onOpenWeek, onOpenSeason, ...input }) {
  const { today, competitions, periodSettings, sheets, assignments, athletes, groups, groupId } = input;
  const strips = useMemo(
    () => buildSeasonStrips({ today, competitions, periodSettings, sheets, assignments, athletes, groups, groupId }),
    [today, competitions, periodSettings, sheets, assignments, athletes, groups, groupId]
  );
  const [pick, setPick] = useState('');
  const strip = strips.find((s) => s.id === pick) || strips[0];
  const { current, next, weeks, segments, weeksToNext } = strip;
  const cols = { gridTemplateColumns: `repeat(${weeks.length}, minmax(0, 1fr))` };

  return (
    <section data-block="season" data-guide="season" aria-label="整季進度" className="field-sheet season-strip px-4 py-3">
      <div className="season-now min-w-0">
        <div className="flex flex-wrap items-center gap-x-2 text-sm text-muted">
          {strips.length > 1 ? (
            <div className="wk-seg -ml-1 flex max-w-full overflow-x-auto rounded-full p-0.5">
              {strips.map((s) => <button key={s.id} type="button" aria-pressed={s.id === strip.id} onClick={() => setPick(s.id)} className={`h-8 whitespace-nowrap rounded-full px-2.5 text-[0.8125rem] font-bold ${s.id === strip.id ? 'wk-seg-on text-ink' : 'text-muted'}`}>{s.label}</button>)}
            </div>
          ) : <span>{strip.label}</span>}
          {FROM[current?.from] && <span className="whitespace-nowrap text-[0.8125rem]">{FROM[current.from]}</span>}
        </div>
        {current ? (
          <p className="mt-0.5 leading-tight text-ink">
            <span className="whitespace-nowrap text-xl font-black">{current.label}{current.weekInPhase ? ` 第 ${current.weekInPhase} 週` : ''}</span>
            {current.totalWeeks ? <span className="ml-1.5 whitespace-nowrap text-sm text-muted">共 {current.totalWeeks} 週</span> : null}
          </p>
        ) : <button type="button" onClick={onOpenSeason} className={`${linkCls} -ml-2`}>還沒有比賽和週期，去設定</button>}
      </div>

      <div className="season-band min-w-0">
        <div className="grid gap-[3px]" style={cols}>
          {segments.map((s) => <span key={s.start} title={s.label} style={{ gridColumn: `span ${s.span}` }} className={`truncate rounded-[5px] px-1 py-1 text-center text-[0.8125rem] font-bold leading-5 ${TONE[s.tone]}`}>{s.label || '還沒排'}</span>)}
        </div>
        <div className="pick-bar mt-1 grid gap-[3px]" style={cols}>
          {weeks.map((w) => {
            const race = w.meets.map((m) => m.name).join('、');
            return (
              <button key={w.weekStart} type="button" onClick={() => onOpenWeek(w.weekStart)} title={`${md(w.weekStart)} 這週的課表${race ? `，有${race}` : ''}`} aria-label={`${w.isNow ? '本週，' : ''}${md(w.weekStart)} 開始的那週${race ? `，有${race}` : ''}`}
                className={`season-week flex min-w-0 flex-col items-center justify-center whitespace-nowrap rounded-[5px] text-[0.8125rem] leading-4 tabular-nums ${w.isNow ? 'now-fill font-bold' : 'text-muted hover:bg-subtle hover:text-ink'}`}>
                {w.isNow ? '本週' : md(w.weekStart)}
                {w.meets.length > 0 && <span className={`text-[0.6875rem] font-bold ${w.isNow ? '' : 'text-track'}`}>比賽</span>}
              </button>
            );
          })}
        </div>
      </div>

      <div className="season-next min-w-0">
        {next ? (
          <>
            <p className="truncate text-sm text-muted" title={next.name}>{next.name} {md(next.dateIso)}（{weekdayText(next.dateIso)}）</p>
            <p className="mt-0.5 whitespace-nowrap text-xl font-black leading-tight text-ink">{next.daysLeft ? <>還有 <span className="font-scoreboard text-2xl">{next.daysLeft}</span> 天</> : '今天比賽'}</p>
            {weeksToNext > 0 && !current?.weekInPhase && <p className="text-sm text-muted">{weeksToNext} 週後</p>}
          </>
        ) : <button type="button" onClick={onOpenSeason} className={linkCls}>加下一場比賽</button>}
      </div>
    </section>
  );
}
