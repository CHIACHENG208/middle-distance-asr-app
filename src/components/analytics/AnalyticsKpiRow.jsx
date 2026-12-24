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
            label: '這週負荷',
            value: a.totalLoadAu,
            badge:
              loadDeltaPct !== null
                ? `${loadDeltaPct >= 0 ? '+' : ''}${loadDeltaPct.toFixed(1)}%`
                : undefined,
            sub: `重的課 ${a.cnsLoadBreakdown?.highCnsAu || 0}，技術 ${a.cnsLoadBreakdown?.techCircuitAu || 0}`,
            highlight: loadDeltaPct > 18 ? 'track' : 'ink',
          },
          {
            label: '重的課',
            value: a.highCnsDays || 0,
            unit: `天，${a.highCnsSessions || 0} 堂`,
            sub: (a.highCnsDays || 0) >= 4 ? '偏多，兩堂中間隔兩天' : '一週 2–3 天比較剛好',
            highlight: (a.highCnsDays || 0) >= 4 ? 'track' : 'sand',
          },
          {
            label: '大約練多久',
            value: a.totalDurationMin,
            unit: '分',
            sub: a.totalDistKm > 0 ? `跑的加起來 ${a.totalDistKm} km` : '以重訓、跳躍、欄架為主',
            highlight: 'ink',
          },
          {
            label: '練幾天',
            value: a.trainingDays,
            unit: `天，${a.totalSessions} 堂`,
            sub: `${a.peakDay.dayLabel}最重${Number(a.monotony) >= 2 ? '，每天都差不多重' : ''}`,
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
          label: '這週跑量',
          value: a.totalDistKm,
          unit: 'km',
          badge:
            volDeltaPct !== null
              ? `${volDeltaPct >= 0 ? '+' : ''}${volDeltaPct.toFixed(1)}%`
              : undefined,
          sub: `熱身 ${a.partDistKm.warmup}，主課 ${a.partDistKm.main}，輔助 ${a.partDistKm.aux}`,
          highlight: volDeltaPct > 15 ? 'sand' : 'ink',
        },
        {
          label: '這週負荷',
          value: a.totalLoadAu,
          badge:
            loadDeltaPct !== null
              ? `${loadDeltaPct >= 0 ? '+' : ''}${loadDeltaPct.toFixed(1)}%`
              : undefined,
          sub: `大約練 ${a.totalDurationMin} 分`,
          highlight: 'track',
        },
        {
          label: '中高強度占多少',
          value: `${a.qualityPct}%`,
          unit: `${a.qualityDistKm} km`,
          sub: `輕鬆跑 ${a.tidPct.low}%`,
          highlight: a.qualityPct > 30 ? 'track' : 'turf',
        },
        {
          label: '練幾天',
          value: a.trainingDays,
          unit: `天，${a.totalSessions} 堂`,
          sub: `${a.peakDay.dayLabel}最重${Number(a.monotony) >= 2 ? '，每天都差不多重' : ''}`,
          highlight: Number(a.monotony) >= 2.0 ? 'sand' : 'ink',
        },
      ]}
    />
  );
}
