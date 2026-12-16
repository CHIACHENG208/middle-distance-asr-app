import { formatLoadRatio } from '../../engine/core/loadUnification';
import React from 'react';
import { Link } from 'react-router-dom';
import { Activity, ArrowRight, HeartPulse, TrendingUp } from 'lucide-react';
import { useCopy } from '../../features/site-copy/useCopy';
import { formatHrvBand, hrvAxisRange } from '../../engine/core/hrvMonitor';

export default function AthleteTodayChartsRow({ fullPhysiology, ui, thresholds }) {
  const t = useCopy();
  const { pmc, hrv, hooper, srpeDistribution, hasWearableData } = fullPhysiology;

  const chartLogs = pmc.history.slice(-14);
  const maxPmcAxis = Math.max(
    80,
    ...chartLogs.map((d) => Math.max(d.ctl, d.atl, (d.effectiveLoad ?? d.trimp ?? 0) / 1.8))
  );

  const { min: swcMin, max: swcMax } = hrvAxisRange(hrv);
  const toSwcPct = (val) =>
    Math.max(2, Math.min(98, ((val - swcMin) / Math.max(1, swcMax - swcMin)) * 100));

  const toAcwrPct = (val) => Math.max(2, Math.min(98, ((val - 0.4) / 1.4) * 100));

  return (
    <section className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
      {/* 圖表 A：近 14 日雙軌 PMC 趨勢圖（NYT 降噪灰底＋單一跑道磚紅高亮） */}
      <div className="field-sheet p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <TrendingUp className="w-4 h-4 text-track" />
            <h2 className="text-xs sm:text-sm font-bold text-ink">
              {t('athlete.status.trendTitle')} ({pmc.primaryLoadSource === 'HR' ? '心率 PMC' : 'sRPE-PMC'})
            </h2>
          </div>
          <Link
            to="/athlete/analytics"
            className="inline-flex items-center gap-0.5 text-[0.6875rem] font-bold text-track hover:underline"
          >
            {t('athlete.status.fullAnalysis')}
            <ArrowRight className="w-3 h-3" />
          </Link>
        </div>

        {chartLogs.length === 0 ? (
          <div className="h-36 rounded-xs bg-paper border border-line flex items-center justify-center text-xs text-muted">
            {t('athlete.status.noHistory')}
          </div>
        ) : (
          <div className="space-y-2">
            <svg viewBox="0 0 320 132" className="w-full h-36 select-none">
              {[0, 0.5, 1].map((r, idx) => {
                const y = 108 - r * 88;
                return (
                  <g key={idx}>
                    <line
                      x1="28"
                      y1={y}
                      x2="310"
                      y2={y}
                      stroke="#DDD8CE"
                      strokeDasharray={idx === 0 ? undefined : '3 3'}
                    />
                    <text x="24" y={y + 3} textAnchor="end" className="fill-[#5C5852] text-[0.5625rem] font-mono">
                      {Math.round(maxPmcAxis * r)}
                    </text>
                  </g>
                );
              })}

              {chartLogs.map((d, idx) => {
                const step = 282 / Math.max(1, chartLogs.length);
                const cx = 28 + step * idx + step / 2;
                const barW = Math.min(12, step * 0.55);
                const loadVal = d.effectiveLoad ?? d.trimp ?? 0;
                const h = Math.min(86, (loadVal / 1.8 / maxPmcAxis) * 88);
                return (
                  <g key={d.id || idx}>
                    <rect
                      x={cx - barW / 2}
                      y={108 - h}
                      width={barW}
                      height={Math.max(1, h)}
                      rx="1"
                      fill="#DDD8CE"
                    />
                    {(idx === 0 || idx === chartLogs.length - 1 || idx % 3 === 0) && (
                      <text x={cx} y="123" textAnchor="middle" className="fill-[#5C5852] text-[0.5rem] font-mono">
                        {String(d.date || '').slice(5)}
                      </text>
                    )}
                  </g>
                );
              })}

              {chartLogs.length > 1 && (
                <polyline
                  fill="none"
                  stroke="#111110"
                  strokeWidth="2.2"
                  points={chartLogs
                    .map((d, idx) => {
                      const step = 282 / chartLogs.length;
                      return `${28 + step * idx + step / 2},${108 - (d.ctl / maxPmcAxis) * 88}`;
                    })
                    .join(' ')}
                />
              )}

              {chartLogs.length > 1 && (
                <polyline
                  fill="none"
                  stroke="#C83E2B"
                  strokeWidth="2"
                  strokeDasharray="4 2"
                  points={chartLogs
                    .map((d, idx) => {
                      const step = 282 / chartLogs.length;
                      return `${28 + step * idx + step / 2},${108 - (d.atl / maxPmcAxis) * 88}`;
                    })
                    .join(' ')}
                />
              )}
            </svg>

            <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[0.6875rem] font-bold num-precision">
              <div className="flex items-center gap-3">
                <span className="inline-flex items-center gap-1 text-ink">
                  <span className="w-3 h-0.5 bg-ink" />
                  CTL {pmc.ctl}
                </span>
                <span className="inline-flex items-center gap-1 text-track">
                  <span className="w-3 h-0.5 bg-track" />
                  ATL {pmc.atl}
                </span>
                <span className="inline-flex items-center gap-1 text-muted">
                  <span className="w-2.5 h-2.5 rounded-xs bg-line" />
                  {pmc.primaryLoadSource === 'HR' ? 'TRIMP' : '主觀 sRPE'}
                </span>
              </div>
              <span className="text-muted">
                TSB {pmc.tsb >= 0 ? '+' : ''}
                {pmc.tsb}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* 圖表 B：有手錶顯示 HRV SWC + ACWR；無手錶自動適配為 Hooper 恢復 + sRPE 分佈 + ACWR */}
      <div className="field-sheet p-4 flex flex-col justify-between space-y-4 num-precision">
        <div className="flex items-center justify-between">
          <h2 className="text-xs sm:text-sm font-bold text-ink">
            {hasWearableData ? '恢復通道與負荷平衡儀表' : '身心恢復與主觀負荷分佈'}
          </h2>
          <span className="font-mono text-[0.6875rem] text-muted">
            {hasWearableData ? '即時常模對照' : 'Hooper / sRPE 平權視角'}
          </span>
        </div>

        <div className="space-y-4">
          {hasWearableData && ui.show_hrv ? (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-ink flex items-center gap-1">
                  <HeartPulse className="w-3.5 h-3.5 text-track" />
                  晨間 HRV (SWC 常模)
                </span>
                <span className={`font-mono font-extrabold ${hrv.hrvStatus === 'red' ? 'text-track' : 'text-turf'}`}>
                  {hrv.hasMeasuredHrv !== false ? `${hrv.todayRmssd} ms` : '待實測'}
                </span>
              </div>
              <div className="relative h-5 rounded-xs bg-subtle border border-line overflow-hidden">
                {hrv.baselineReady && (
                  <div
                    style={{
                      left: `${toSwcPct(hrv.swcLow)}%`,
                      width: `${Math.max(8, toSwcPct(hrv.swcHigh) - toSwcPct(hrv.swcLow))}%`,
                    }}
                    className="absolute top-0 bottom-0 bg-turf/25 border-x border-turf/50"
                  />
                )}
                {hrv.hasMeasuredHrv !== false && (
                  <div
                    style={{ left: `${toSwcPct(hrv.todayRmssd)}%` }}
                    className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3 h-3.5 rounded-xs border border-white ${
                      hrv.hrvStatus === 'red' ? 'bg-track' : 'bg-ink'
                    }`}
                  />
                )}
              </div>
              <div className="flex items-center justify-between font-mono text-[0.625rem] text-muted">
                <span className="font-bold text-turf">個人範圍 {formatHrvBand(hrv)}</span>
                {hrv.rolling7d ? <span>7 日平均 {hrv.rolling7d} ms</span> : null}
              </div>
            </div>
          ) : !hasWearableData ? (
            <div className="space-y-2.5">
              <div className="p-2.5 rounded-xs bg-paper border border-line space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-ink flex items-center gap-1">
                    <Activity className="w-3.5 h-3.5 text-track" />
                    {t('athlete.status.hooperTitle')}
                  </span>
                  <span className="font-mono font-extrabold text-ink">
                    {hooper.hasData ? `${hooper.total} / 20` : t('athlete.status.hooperEmpty')}
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-1 text-center font-mono text-[0.625rem]">
                  <div className="bg-surface rounded-xs py-1 border border-line">睡眠 {hooper.sleep ?? '—'}</div>
                  <div className="bg-surface rounded-xs py-1 border border-line">疲勞 {hooper.fatigue ?? '—'}</div>
                  <div className="bg-surface rounded-xs py-1 border border-line">痠痛 {hooper.doms ?? '—'}</div>
                  <div className="bg-surface rounded-xs py-1 border border-line">壓力 {hooper.stress ?? '—'}</div>
                </div>
              </div>

              {srpeDistribution.totalAu > 0 && (
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[0.6875rem] font-bold text-ink">
                    <span>近期 sRPE 主觀強度分佈</span>
                    <span className="font-mono text-muted">累計 {srpeDistribution.totalAu} AU</span>
                  </div>
                  <div className="h-3 w-full rounded-xs bg-subtle overflow-hidden flex border border-line">
                    {srpeDistribution.zones.map(
                      (z) =>
                        z.pct > 0 && (
                          <div key={z.id} style={{ width: `${z.pct}%` }} className={z.color} title={`${z.label}: ${z.pct}%`} />
                        )
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2 font-mono text-[0.625rem] text-muted">
                    {srpeDistribution.zones
                      .filter((z) => z.pct > 0)
                      .map((z) => (
                        <span key={z.id}>
                          {z.label.split(' ')[0]} {z.pct}%
                        </span>
                      ))}
                  </div>
                </div>
              )}
            </div>
          ) : null}

          {ui.show_acwr && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-ink">近期負荷變化 (ACWR)</span>
                <span
                  className={`font-mono font-extrabold ${
                    pmc.acwr > thresholds.acwr_danger
                      ? 'text-track'
                      : pmc.acwr > thresholds.acwr_warning
                        ? 'text-sand'
                        : 'text-turf'
                  }`}
                >
                  {formatLoadRatio(pmc)}
                </span>
              </div>
              <div className="relative h-5 rounded-xs overflow-hidden flex border border-line">
                <div style={{ width: `${toAcwrPct(0.8)}%` }} className="bg-subtle" />
                <div
                  style={{ width: `${toAcwrPct(thresholds.acwr_warning) - toAcwrPct(0.8)}%` }}
                  className="bg-turf/30"
                />
                <div
                  style={{ width: `${toAcwrPct(thresholds.acwr_danger) - toAcwrPct(thresholds.acwr_warning)}%` }}
                  className="bg-sand/35"
                />
                <div className="flex-1 bg-track/35" />
                <div
                  style={{ left: `${toAcwrPct(pmc.acwr)}%` }}
                  className="absolute top-0 bottom-0 w-1 -translate-x-1/2 bg-ink"
                />
              </div>
              <div className="flex items-center justify-between font-mono text-[0.625rem] text-muted">
                <span>0.80 平穩</span>
                <span>增加中 {thresholds.acwr_warning}</span>
                <span>大幅增加 {thresholds.acwr_danger}</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
