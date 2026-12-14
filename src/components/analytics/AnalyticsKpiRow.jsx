import React from 'react';
import { EditorialStatStrip } from '../ui/TrackPrimitives';

export default function AnalyticsKpiRow({
  analytics,
  volDeltaPct,
  loadDeltaPct,
  isStrengthOrSpeed = false,
}) {
  const a = analytics;

  if (isStrengthOrSpeed) {
    return (
      <EditorialStatStrip
        items={[
          {
            label: '週總 sRPE 負荷',
            value: a.totalLoadAu,
            unit: 'AU',
            badge:
              loadDeltaPct !== null
                ? `${loadDeltaPct >= 0 ? '+' : ''}${loadDeltaPct.toFixed(1)}%`
                : undefined,
            sub: `高神經 ${a.cnsLoadBreakdown?.highCnsAu || 0} · 技術 ${a.cnsLoadBreakdown?.techCircuitAu || 0} AU`,
            highlight: loadDeltaPct > 18 ? 'track' : 'ink',
          },
          {
            label: '高神經負荷日 (HIGH CNS)',
            value: a.highCnsDays || 0,
            unit: `天 / ${a.highCnsSessions || 0} 場`,
            sub: (a.highCnsDays || 0) >= 4 ? '偏密集：須保留 48h 恢復' : '建議每週 2–3 天',
            highlight: (a.highCnsDays || 0) >= 4 ? 'track' : 'sand',
          },
          {
            label: '預估總訓練時數',
            value: a.totalDurationMin,
            unit: 'min',
            sub: a.totalDistKm > 0 ? `含專項跑距 ${a.totalDistKm} km` : '重訓／跳躍／欄架為主',
            highlight: 'ink',
          },
          {
            label: '訓練頻率與單調性',
            value: `${a.trainingDays}/${a.totalSessions}`,
            unit: '天/練',
            sub: `單調性 ${a.monotony} · 峰日 ${a.peakDay.dayLabel}`,
            highlight: Number(a.monotony) >= 2.0 ? 'sand' : 'turf',
          },
        ]}
      />
    );
  }

  return (
    <EditorialStatStrip
      items={[
        {
          label: '預估週總跑量',
          value: a.totalDistKm,
          unit: 'km',
          badge:
            volDeltaPct !== null
              ? `${volDeltaPct >= 0 ? '+' : ''}${volDeltaPct.toFixed(1)}%`
              : undefined,
          sub: `熱身 ${a.partDistKm.warmup} · 主課 ${a.partDistKm.main} · 輔助 ${a.partDistKm.aux}`,
          highlight: volDeltaPct > 15 ? 'sand' : 'ink',
        },
        {
          label: '週總負荷 (sRPE)',
          value: a.totalLoadAu,
          unit: 'AU',
          badge:
            loadDeltaPct !== null
              ? `${loadDeltaPct >= 0 ? '+' : ''}${loadDeltaPct.toFixed(1)}%`
              : undefined,
          sub: `預估總時長 ${a.totalDurationMin} 分鐘`,
          highlight: 'track',
        },
        {
          label: '中高強度比重 (Z3+)',
          value: `${a.qualityPct}%`,
          unit: `${a.qualityDistKm} km`,
          sub: `低強度有氧 ${a.tidPct.low}%`,
          highlight: a.qualityPct > 30 ? 'track' : 'turf',
        },
        {
          label: '訓練頻率與單調性',
          value: `${a.trainingDays}/${a.totalSessions}`,
          unit: '天/練',
          sub: `單調性 ${a.monotony} · 峰日 ${a.peakDay.dayLabel}`,
          highlight: Number(a.monotony) >= 2.0 ? 'sand' : 'ink',
        },
      ]}
    />
  );
}
