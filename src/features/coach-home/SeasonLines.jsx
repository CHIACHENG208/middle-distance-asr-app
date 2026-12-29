import { useMemo } from 'react';
import { linkCls } from './HomeCard';
import { md, weekdayText } from './dateText';
import { buildSeasonStrips, mergeStrips } from './seasonStrip';

const TONE = { turf: 'pt-blank bg-turf', sand: 'pt-slash bg-sand', sky: 'pt-solid bg-sky', grape: 'pt-line bg-grape', race: 'pt-race race-fill', none: 'bg-subtle' };

/** 手機版整季進度：一組一行，不用切換就看得到每一組在第幾週 */
export default function SeasonLines({ onOpenWeek, onOpenSeason, ...input }) {
  const { today, competitions, periodSettings, sheets, assignments, athletes, groups, groupId } = input;
  const strips = useMemo(
    () => buildSeasonStrips({ today, competitions, periodSettings, sheets, assignments, athletes, groups, groupId }),
    [today, competitions, periodSettings, sheets, assignments, athletes, groups, groupId]
  );
  const next = strips.map((s) => s.next).filter(Boolean).sort((a, b) => a.daysLeft - b.daysLeft)[0] || null;
  const rows = mergeStrips(strips);
  return (
    <section data-guide="season" aria-label="整季進度" className="field-sheet px-4 py-1.5">
      <div className="flex items-center justify-between gap-3">
        {next ? (
          <>
            <p className="min-w-0 truncate text-[0.8125rem] leading-5 text-muted" title={next.name}>{next.name} {md(next.dateIso)}（{weekdayText(next.dateIso)}）</p>
            <p className="shrink-0 whitespace-nowrap text-sm font-black leading-5 text-ink">{next.daysLeft ? <>還有 <span className="font-scoreboard text-base">{next.daysLeft}</span> 天</> : '今天比賽'}</p>
          </>
        ) : <button type="button" onClick={onOpenSeason} className={`${linkCls} -ml-2`}>加下一場比賽</button>}
      </div>
      <ul>
        {rows.map((s) => {
          const at = s.weeks.findIndex((w) => w.isNow);
          return (
            <li key={s.id}>
              <button type="button" onClick={() => onOpenWeek(s.weeks[at].weekStart)} className="flex min-h-7 w-full items-center gap-2 text-left">
                <span className="min-w-[3rem] max-w-[7.5rem] shrink-0 text-sm font-bold leading-tight text-ink">{s.label}</span>
                <span className="min-w-[6.25rem] shrink-0 whitespace-nowrap text-sm text-ink">{s.current ? <>{s.current.label}{s.current.weekInPhase ? <> <strong>第 {s.current.weekInPhase} 週</strong></> : ''}</> : <span className="text-muted">還沒設定</span>}{s.current?.from === 'race' && <span title="照比賽日期推算" className="ml-1.5 text-xs text-muted">推算</span>}</span>
                <span aria-hidden="true" className="relative grid h-2 min-w-0 flex-1 gap-[2px]" style={{ gridTemplateColumns: `repeat(${s.weeks.length}, minmax(0, 1fr))` }}>
                  {s.segments.map((g) => <span key={g.start} style={{ gridColumn: `span ${g.span}` }} className={`pt-sm rounded-[2px] opacity-60 ${TONE[g.tone]}`} />)}
                  <span className="now-fill absolute -bottom-1 -top-1 w-1 rounded-full" style={{ left: `calc(${((at + 0.5) / s.weeks.length) * 100}% - 2px)` }} />
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
