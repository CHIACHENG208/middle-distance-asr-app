import React from 'react';
import { EditorialStatStrip } from '../ui/TrackPrimitives';

export default function TeamOverviewKpiGrid({ summary }) {
  return (
    <EditorialStatStrip
      items={[
        {
          label: '選手人數',
          value: summary.total,
          unit: '人',
          sub: '點一列看個人狀況',
          highlight: 'ink',
        },
        {
          label: '需要留意',
          value: summary.alertCount,
          unit: '人',
          badge: summary.alertCount > 0 ? 'ALERT' : 'CLEAR',
          sub: summary.alertCount > 0 ? '看看是否要減量' : '目前全隊負荷穩定',
          highlight: summary.alertCount > 0 ? 'track' : 'turf',
        },
        {
          label: '全隊平均準備度',
          value: summary.avgReadiness ?? '—',
          unit: '/ 100',
          sub: `只算近 3 天有資料的 ${summary.scoredCount ?? 0} 人`,
          highlight: summary.avgReadiness !== null && summary.avgReadiness < 60 ? 'track' : 'ink',
        },
        {
          label: '手錶 / 問卷',
          value: `${summary.boundGarmin}/${summary.total}`,
          unit: '錶',
          sub: '沒有手錶的用問卷計算',
          highlight: 'ink',
        },
      ]}
    />
  );
}
