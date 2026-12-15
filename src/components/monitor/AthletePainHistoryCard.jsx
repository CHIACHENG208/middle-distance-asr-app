import React, { useEffect, useMemo, useState } from 'react';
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
    <div className="p-3.5 rounded-xs border border-line bg-paper space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <div className="text-xs font-extrabold text-ink">
            選手自報痛點紀錄（近 14 天）
          </div>
          <p className="text-[0.6875rem] text-muted">
            來自選手快速回報之逐筆部位紀錄，僅供訓練負荷調整參考
          </p>
        </div>
        <button
          type="button"
          onClick={() => setReloadTick((n) => n + 1)}
          disabled={state.loading}
          className="p-1.5 rounded-xs border border-line bg-surface text-muted hover:text-ink"
          title="重新整理痛點紀錄"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${state.loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {state.missing ? (
        <div className="p-2.5 rounded-xs bg-sand-tint border border-sand/40 text-[0.6875rem] text-ink">
          尚未建立 <code className="font-mono">athlete_pain_logs</code> 資料表，請於 Supabase 執行{' '}
          <code className="font-mono">migration_v4_06_athlete_self_service.sql</code>。
        </div>
      ) : state.error ? (
        <div className="p-2.5 rounded-xs bg-track-tint border border-track/35 text-[0.6875rem] text-track font-bold">
          {state.error}
        </div>
      ) : state.loading ? (
        <div className="text-xs text-muted py-2">載入近 14 天痛點紀錄中...</div>
      ) : sortedRows.length === 0 ? (
        <div className="text-xs text-muted py-2">近 14 天尚無選手自報痛點紀錄。</div>
      ) : (
        <>
          {(attentionReasons.length > 0 || trendAlerts.length > 0) && (
            <div className="p-2.5 rounded-xs bg-track-tint border-l-4 border-l-track border border-track/30 space-y-1 text-[0.6875rem]">
              <div className="font-extrabold text-track flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                建議教練留意並調整訓練負荷
              </div>
              {attentionReasons.length > 0 && (
                <div className="text-ink font-semibold">
                  留意項目：{attentionReasons.join('、')}
                </div>
              )}
              {trendAlerts.map((a) => (
                <div key={a.siteCode} className="text-track font-bold">
                  趨勢警示：{a.reason}
                </div>
              ))}
            </div>
          )}

          <div className="space-y-1.5 max-h-60 overflow-y-auto pr-0.5">
            {sortedRows.map((row) => {
              const band = nrsBand(row.nrs);
              const badgeCls =
                row.nrs >= 7
                  ? 'bg-track text-white border-track'
                  : row.nrs >= 4
                    ? 'bg-sand-tint text-sand border-sand/40'
                    : 'bg-surface text-ink border-line';
              return (
                <div
                  key={row.id}
                  className="p-2.5 rounded-xs border border-line bg-surface flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono text-[0.6875rem] text-muted">{row.date}</span>
                      <span className="font-extrabold text-ink">{row.siteLabel}</span>
                      <span className="px-1.5 py-0.5 rounded-xs bg-paper border border-line text-[0.625rem] font-bold text-muted">
                        {SIDE_LABEL[row.side] || row.side}
                      </span>
                      <span className="px-1.5 py-0.5 rounded-xs bg-paper border border-line text-[0.625rem] font-bold text-muted">
                        {findTimingLabel(row.timing)}
                      </span>
                    </div>
                    {row.painTypes?.length > 0 && (
                      <div className="text-[0.6875rem] text-muted">
                        痛感：{row.painTypes.map(findTypeLabel).join('、')}
                      </div>
                    )}
                  </div>
                  <span className={`px-2 py-0.5 rounded-xs border font-mono text-[0.6875rem] font-extrabold shrink-0 ${badgeCls}`}>
                    NRS {row.nrs}/10 · {band.label}
                  </span>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
