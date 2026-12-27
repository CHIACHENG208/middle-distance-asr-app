import { useMemo, useState } from 'react';
import { evaluateQualifyingGap } from '../../engine/seasonEngine';
import Spark from '../athlete-progress/Spark';
import { eventProgress } from '../athlete-progress/progressModel';
import { bestMarks, resultRows } from './recordsModel';

/** 我的成績：各項最佳、離標準多少、每一場 */
export default function ResultsTab({ athlete, results, standards }) {
  const [event, setEvent] = useState('');
  const bests = useMemo(() => bestMarks(athlete, results), [athlete, results]);
  const rows = useMemo(() => resultRows(results), [results]);
  const gaps = useMemo(
    () => new Map(bests.map((b) => [b.event, evaluateQualifyingGap({ athlete, event: b.event, bestMarkValue: b.val, results, standards })])),
    [athlete, bests, results, standards]
  );
  const progress = useMemo(() => new Map(bests.map((b) => [b.event, eventProgress(results, b.event)])), [bests, results]);
  const shown = event ? rows.filter((r) => r.event === event) : rows;

  return (
    <div className="space-y-4">
      <section data-guide="bests" className="field-sheet">
        <h2 className="card-band px-4 py-2.5 text-base font-black text-ink">最佳成績</h2>
        {!bests.length && <p className="p-4 text-sm text-muted">還沒有成績。比完賽到「比賽日」填，或等教練登錄。</p>}
        <ul className="divide-y divide-line">
          {bests.map((b) => {
            const gap = gaps.get(b.event);
            const p = progress.get(b.event);
            return (
              <li key={b.event} className="flex items-center gap-3 px-4 py-3">
                <span className="min-w-0 flex-1">
                  <span className="block font-bold text-ink">{b.event}</span>
                  {p?.gain && <span className="block text-sm font-bold text-turf">比第一場{p.gain}</span>}
                  {gap?.hasStandard && <span className={`block text-sm ${gap.qualified ? 'font-bold text-turf' : 'text-muted'}`}>{gap.gapText}</span>}
                </span>
                {p && <Spark event={b.event} series={p.series} />}
                <span className="shrink-0 text-right">
                  <span className="block text-xl font-black tabular-nums text-ink">{b.mark}</span>
                  {b.date && <span className="block text-xs text-muted">{b.date}</span>}
                </span>
              </li>
            );
          })}
        </ul>
      </section>

      {rows.length > 0 && (
        <section data-guide="all" className="field-sheet">
          <div className="card-band flex min-h-12 items-center justify-between gap-2 px-4 py-1">
            <h2 className="text-base font-black text-ink">每一場</h2>
            {bests.length > 1 && (
              <select aria-label="項目" value={event} onChange={(e) => setEvent(e.target.value)} className="h-11 rounded-xs border border-line bg-surface px-2 text-sm font-bold text-ink">
                <option value="">全部項目</option>
                {[...new Set(rows.map((r) => r.event))].map((e) => <option key={e}>{e}</option>)}
              </select>
            )}
          </div>
          <ul className="divide-y divide-line">
            {shown.map((r) => (
              <li key={r.id} className="flex items-center gap-3 px-4 py-3">
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-bold text-ink">{r.event}　{r.meet}</span>
                  <span className="block text-sm text-muted">
                    {[r.date, r.detail, r.wind !== null && !Number.isNaN(r.wind) ? `風 ${r.wind >= 0 ? '+' : ''}${r.wind.toFixed(1)}${r.overWind ? ' 超風' : ''}` : ''].filter(Boolean).join('　')}
                  </span>
                </span>
                <span className="shrink-0 text-lg font-black tabular-nums text-ink">{r.mark}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
