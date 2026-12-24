import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { fetchRecentPain } from '../../services/athleteSelfService';
import {
  PAIN_SIDES,
  findTimingLabel,
  findTypeLabel,
  nrsBand,
} from '../../features/pain/painCatalog';
import { coachAttentionReasons, worseningAlerts } from '../../features/pain/painModel';
import { addDaysToDateKey, todayTaipei } from '../../utils/taipeiDate';

const SIDE_LABEL = Object.fromEntries(PAIN_SIDES.map((s) => [s.id, s.label]));

export default function AthletePainHistoryCard({ athleteId }) {
  const [state, setState] = useState({ rows: [], missing: false, loading: true, error: '' });
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    let active = true;
    const fromDate = addDaysToDateKey(todayTaipei(), -13);
    setState((s) => ({ ...s, loading: true, error: '' }));
    fetchRecentPain(athleteId, fromDate)
      .then(({ rows, missing }) => {
        if (!active) return;
        setState({ rows, missing, loading: false, error: '' });
      })
      .catch((err) => {
        if (!active) return;
        setState({ rows: [], missing: false, loading: false, error: err?.message || '讀取痛點紀錄失敗' });
      });
    return () => {
      active = false;
    };
  }, [athleteId, reloadTick]);

  const attentionReasons = useMemo(() => coachAttentionReasons(state.rows), [state.rows]);
  const trendAlerts = useMemo(() => worseningAlerts(state.rows), [state.rows]);
  const sortedRows = useMemo(
    () => [...state.rows].sort((a, b) => String(b.date || '').localeCompare(String(a.date || ''))),
    [state.rows]
  );

  return (
    <section data-guide="pain" className="field-sheet p-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-base font-bold text-ink">選手說哪裡痛<span className="ml-2 text-sm font-normal text-muted">近 14 天</span></h3>
        <button type="button" onClick={() => setReloadTick((n) => n + 1)} disabled={state.loading} aria-label="重新讀取" className="flex h-10 w-10 items-center justify-center rounded-full text-muted hover:bg-subtle hover:text-ink"><RefreshCw className={`h-4 w-4 ${state.loading ? 'animate-spin' : ''}`} /></button>
      </div>
      {state.missing ? <p className="text-sm text-muted">這個功能的資料表還沒建立（migration_v4_06）</p>
        : state.error ? <p className="text-sm font-bold text-track">讀不到，按右上角再試一次</p>
        : state.loading ? <p className="text-sm text-muted">讀取中…</p>
        : sortedRows.length === 0 ? <p className="text-sm text-muted">沒有回報疼痛</p> : (
          <>
            {(attentionReasons.length > 0 || trendAlerts.length > 0) && (
              <div className="mt-2 space-y-1 rounded-xs bg-track-tint p-3 text-sm text-track">
                {attentionReasons.length > 0 && <p className="flex items-start gap-1.5 font-bold"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />{attentionReasons.join('、')}</p>}
                {trendAlerts.map((a) => <p key={a.siteCode}>{a.reason}</p>)}
              </div>
            )}
            <ul className="max-h-72 divide-y divide-line overflow-y-auto">
              {sortedRows.map((row) => (
                <li key={row.id} className="flex items-start justify-between gap-3 py-2.5 text-sm">
                  <span className="min-w-0"><strong className="text-ink">{row.siteLabel}</strong> <span className="text-muted">{SIDE_LABEL[row.side] || ''}　{findTimingLabel(row.timing)}</span>{row.painTypes?.length > 0 && <span className="block text-xs text-muted">{row.painTypes.map(findTypeLabel).join('、')}</span>}</span>
                  <span className="shrink-0 text-right"><strong className={`tabular-nums ${row.nrs >= 7 ? 'text-track' : row.nrs >= 4 ? 'text-sand' : 'text-ink'}`}>{row.nrs} 分</strong><span className="block text-xs text-muted">{Number(row.date.slice(5, 7))}/{Number(row.date.slice(8, 10))}　{nrsBand(row.nrs).label}</span></span>
                </li>
              ))}
            </ul>
          </>
        )}
    </section>
  );
}
