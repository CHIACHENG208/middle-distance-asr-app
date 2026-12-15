import React, { useMemo } from 'react';
import { Activity, HeartPulse } from 'lucide-react';

const HR_ZONE_STYLES = [
  { id: 'Z1', bar: 'bg-muted/60', dot: 'bg-muted/70', badge: 'bg-subtle text-ink border border-line' },
  { id: 'Z2', bar: 'bg-turf', dot: 'bg-turf', badge: 'bg-turf-tint text-turf border border-turf/30' },
  { id: 'Z3', bar: 'bg-split', dot: 'bg-split', badge: 'bg-sand-tint text-sand border border-sand/30' },
  { id: 'Z4', bar: 'bg-sand', dot: 'bg-sand', badge: 'bg-sand-tint text-sand border border-sand/40' },
  { id: 'Z5', bar: 'bg-track', dot: 'bg-track', badge: 'bg-track-tint text-track border border-track/40' },
];

export default function HrZoneOrSubjectiveCard({ currentAthlete, fullPhysiology }) {
  const hrZoneDistribution = useMemo(() => {
    const zones = fullPhysiology.karvonen.zones;
    const buckets = zones.map((z, idx) => ({
      ...z,
      style: HR_ZONE_STYLES[idx] || HR_ZONE_STYLES[0],
      minutes: 0,
      distKm: 0,
      sessions: 0,
    }));

    for (const log of fullPhysiology.pmc.history) {
      const hr = Number(log.avgHr) || 0;
      const dur = Number(log.durationMin) || 0;
      const dist = Number(log.distanceKm) || 0;
      let matchedIdx = 0;
      for (let i = zones.length - 1; i >= 0; i--) {
        if (hr >= zones[i].low) {
          matchedIdx = i;
          break;
        }
      }
      buckets[matchedIdx].minutes += dur;
      buckets[matchedIdx].distKm += dist;
      buckets[matchedIdx].sessions += 1;
    }

    const totalMin = buckets.reduce((acc, b) => acc + b.minutes, 0);
    const enriched = buckets.map((b) => ({
      ...b,
      distKm: Number(b.distKm.toFixed(1)),
      pct: totalMin > 0 ? Math.round((b.minutes / totalMin) * 100) : 0,
    }));
    const lowMin = (enriched[0]?.minutes || 0) + (enriched[1]?.minutes || 0);
    const lowPct = totalMin > 0 ? Math.round((lowMin / totalMin) * 100) : 0;
    const highPct = totalMin > 0 ? 100 - lowPct : 0;

    return { totalMin, lowPct, highPct, zones: enriched };
  }, [fullPhysiology]);

  const hasHrLogs = fullPhysiology.pmc.history.some((l) => Number(l.avgHr) > 60 && Number(l.durationMin) > 0);
  const srpeDist = fullPhysiology.srpeDistribution;

  if (!hasHrLogs && srpeDist && srpeDist.totalAu > 0) {
    return (
      <section className="field-sheet p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-track" />
            <div>
              <h3 className="font-editorial-title text-sm font-bold text-ink">
                主觀強度 (sRPE) 四區負荷分佈
              </h3>
              <p className="font-mono text-[0.6875rem] text-muted">
                {currentAthlete.name} · CR-10 × 時間
              </p>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-xs font-mono text-xs font-bold border bg-track-tint text-track border-track/30 num-precision">
            總負荷 {srpeDist.totalAu} AU
          </span>
        </div>

        <div className="space-y-3 tabular-nums">
          <div className="h-4 w-full rounded-xs bg-subtle overflow-hidden flex border border-line">
            {srpeDist.zones.map(
              (z) =>
                z.pct > 0 && (
                  <div key={z.id} style={{ width: `${z.pct}%` }} className={z.color} title={`${z.label}: ${z.au} AU (${z.pct}%)`} />
                )
            )}
          </div>
          <div className="space-y-2">
            {srpeDist.zones.map((z) => (
              <div
                key={z.id}
                className="flex items-center justify-between px-3 py-2 rounded-xs bg-paper border border-line text-xs"
              >
                <span className="font-bold text-ink">{z.label}</span>
                <div className="flex items-center gap-2 font-mono">
                  <span className="text-[0.6875rem] text-muted">
                    {z.minutes} min / {z.au} AU
                  </span>
                  <span className={`px-1.5 py-0.5 rounded-xs font-extrabold text-[0.6875rem] ${z.badge}`}>
                    {z.pct}%
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="field-sheet p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <HeartPulse className="w-4 h-4 text-track" />
          <div>
            <h3 className="font-editorial-title text-sm font-bold text-ink">
              實測心率五區分佈與 80/20 極化檢視
            </h3>
            <p className="text-[0.6875rem] text-muted">
              依據 {currentAthlete.name} 之 Karvonen 儲備心率區間（HRmax {fullPhysiology.hrMax}／RHR{' '}
              {fullPhysiology.karvonen.rhr} bpm）統計訓練日誌時數
            </p>
          </div>
        </div>
        <span
          className={`px-2.5 py-1 rounded-xs font-mono text-xs font-extrabold border tabular-nums ${
            hrZoneDistribution.lowPct >= 65
              ? 'bg-turf-tint text-turf border-turf/30'
              : 'bg-sand-tint text-sand border-sand/30'
          }`}
        >
          低強度 {hrZoneDistribution.lowPct}% / 中高強度 {hrZoneDistribution.highPct}%
        </span>
      </div>

      {hrZoneDistribution.totalMin === 0 ? (
        <div className="p-6 rounded-xs bg-paper border border-line text-center text-xs text-muted">
          尚無實測心率訓練紀錄，可於「生理監控」頁面新增或匯入 CSV 活動資料。
        </div>
      ) : (
        <div className="space-y-3 tabular-nums">
          <div className="h-4 w-full rounded-xs bg-subtle overflow-hidden flex border border-line">
            {hrZoneDistribution.zones.map(
              (z) =>
                z.pct > 0 && (
                  <div
                    key={z.id}
                    style={{ width: `${z.pct}%` }}
                    className={`${z.style.bar} transition-all`}
                    title={`${z.name}：${z.minutes} 分鐘 (${z.pct}%)`}
                  />
                )
            )}
          </div>

          <div className="space-y-2">
            {hrZoneDistribution.zones.map((z) => (
              <div
                key={z.id}
                className="flex items-center justify-between px-3 py-2 rounded-xs bg-paper border border-line text-xs"
              >
                <div className="flex items-center gap-2">
                  <span className={`w-2.5 h-2.5 rounded-xs ${z.style.dot}`} />
                  <span className="font-bold text-ink">{z.name}</span>
                  <span className="font-mono text-[0.6875rem] text-muted">
                    {z.low}–{z.high} bpm
                  </span>
                </div>
                <div className="flex items-center gap-2 font-mono">
                  <span className="text-[0.6875rem] text-muted">
                    {z.minutes} min / {z.distKm} km
                  </span>
                  <span className={`px-1.5 py-0.5 rounded-xs font-extrabold text-[0.6875rem] ${z.style.badge}`}>
                    {z.pct}%
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
