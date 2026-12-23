import { weekdayOf } from '../raceCountdown';

const md = (d) => `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}（${weekdayOf(d).replace('週', '')}）`;

/** 比賽之前：哪一天、還有幾天、這陣子注意什麼。比什麼、幾點集合在下面「我的項目」 */
export default function RaceAheadPanel({ title, date, endDate, location, daysLeft, phase }) {
  return (
    <section className="field-sheet space-y-4 p-5">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-black text-ink">{title}</h1>
          <p className="mt-1 text-sm text-muted">{md(date)}{endDate && endDate !== date ? ` 到 ${md(endDate)}` : ''}{location ? `　${location}` : ''}</p>
        </div>
        {daysLeft > 0 && <div className="shrink-0 text-right"><span className="font-scoreboard text-5xl font-extrabold tabular-nums leading-none text-ink">{daysLeft}</span><span className="ml-1 text-sm text-muted">天後</span></div>}
      </div>
      {phase && <ul className="space-y-1 border-t border-line pt-4 text-sm text-ink">{phase.tips.map((t) => <li key={t}>{t}</li>)}</ul>}
    </section>
  );
}
