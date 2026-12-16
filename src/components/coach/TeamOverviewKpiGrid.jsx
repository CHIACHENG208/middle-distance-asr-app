import React from 'react';
import { EditorialStatStrip } from '../ui/TrackPrimitives';

export default function TeamOverviewKpiGrid({ summary }) {
  return (
    <EditorialStatStrip
      items={[
        {
          label: '納管選手總數',
          value: summary.total,
          unit: '人',
          sub: '點擊列即可切換至個人監控',
          highlight: 'ink',
        },
        {
          label: '警戒介入人數',
          value: summary.alertCount,
          unit: '人',
          badge: summary.alertCount > 0 ? 'ALERT' : 'CLEAR',
          sub: summary.alertCount > 0 ? '需檢視疲勞與減量調整' : '目前全隊負荷穩定',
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
          label: '手錶 / 主觀平權',
          value: `${summary.boundGarmin}/${summary.total}`,
          unit: '錶',
          sub: '無錶選手自動啟用 sRPE-PMC',
          highlight: 'ink',
        },
      ]}
    />
  );
}
