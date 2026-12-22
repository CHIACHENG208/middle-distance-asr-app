import React from 'react';
import { RefreshCw, ShieldCheck } from 'lucide-react';
import { useServerSnapshot } from '../../services/snapshotService';

const ZONE_META = {
  optimal: { label: '負荷適中', cls: 'border-turf/40 bg-turf-tint text-turf' },
  caution: { label: '留意加量', cls: 'border-sand/40 bg-sand-tint text-sand' },
  danger: { label: '高負荷風險', cls: 'border-track/40 bg-track-tint text-track' },
  detraining: { label: '負荷偏低', cls: 'border-line bg-subtle text-muted' },
};

/**
 * 伺服器端黑箱預計算快照條（讀取 public.athlete_computed_snapshots）
 */
export default function ServerSnapshotStrip({ athleteId }) {
  const { snapshot, loading, refresh } = useServerSnapshot(athleteId);
  if (!snapshot && !loading) return null;

  const m = snapshot?.metrics || {};
  const zone = ZONE_META[m.loadZone] || ZONE_META.optimal;

  return (
    <div className="field-sheet flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 text-xs">
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1 font-bold text-ink">
          <ShieldCheck className="h-3.5 w-3.5 text-turf" />
          雲端運算快照
        </span>
        {snapshot ? (
          <>
            <span className={`rounded-xs border px-1.5 py-0.5 text-[0.6875rem] font-bold ${zone.cls}`}>
              {zone.label}
            </span>
            <span className="font-mono text-[0.6875rem] text-ink tabular-nums">
              CTL <strong>{m.ctl ?? '--'}</strong> · ATL <strong>{m.atl ?? '--'}</strong> · TSB{' '}
              <strong>{m.tsb ?? '--'}</strong> · ACWR <strong>{m.acwr ?? '--'}</strong>
            </span>
            <span className="hidden font-mono text-[0.625rem] text-muted sm:inline">
              ({snapshot.snapshotDate} · {snapshot.engineVersion})
            </span>
          </>
        ) : (
          <span className="text-muted">正在同步伺服器端運算快照...</span>
        )}
      </div>

      <button
        type="button"
        disabled={loading}
        onClick={() => refresh({ forceCompute: true })}
        className="inline-flex h-7 items-center gap-1 rounded-xs border border-line bg-paper px-2 text-[0.6875rem] font-bold text-ink hover:bg-subtle disabled:opacity-50"
        title="立即在伺服器端重新計算並更新快照"
      >
        <RefreshCw className={`h-3 w-3 text-track ${loading ? 'animate-spin' : ''}`} />
        重算快照
      </button>
    </div>
  );
}
