export const DEFAULT_TRAINING_GROUPS = [
  {
    id: 'distance',
    name: '中長跑組',
    short_name: '中長跑',
    color: 'blue',
    default_events: ['800m', '1500m', '3000m', '2000m障礙', '3000m障礙', '5000m'],
    primary_metrics: ['MAS', 'MSS', 'ASR', 'CTL/ACWR'],
    sort_order: 1,
  },
  {
    id: 'sprint',
    name: '短跑組',
    short_name: '短跑',
    color: 'rose',
    default_events: ['100m', '200m', '400m', '100mH', '110mH', '400mH'],
    primary_metrics: ['MSS', '30m_fly', 'CNS', 'GCT'],
    sort_order: 2,
  },
  {
    id: 'jumps',
    name: '跳部',
    short_name: '跳部',
    color: 'amber',
    default_events: ['跳遠', '三級跳', '跳高', '撐竿跳'],
    primary_metrics: ['MSS', 'LSS', 'RSI', 'CNS'],
    sort_order: 3,
  },
];

export const GROUP_COLOR_OPTIONS = [
  { id: 'blue', label: '內場草綠（耐力／中長跑）' },
  { id: 'rose', label: '跑道磚紅（短跑／欄架）' },
  { id: 'amber', label: '沙坑赭金（跳部／爆發）' },
  { id: 'emerald', label: '深森草綠（全能／體能）' },
  { id: 'violet', label: '炭黑公報（專項／投擲）' },
  { id: 'cyan', label: '計時琥珀（技術／測驗）' },
];

export const GROUP_BADGE_DARK = {
  blue: 'bg-turf/25 text-[#9FE3BE] border-[#9FE3BE]/35',
  rose: 'bg-track/30 text-[#FFD2CA] border-track/60',
  amber: 'bg-split/20 text-split border-split/40',
  violet: 'bg-white/15 text-white border-white/30',
  emerald: 'bg-turf/30 text-[#B6F0D1] border-[#9FE3BE]/40',
  cyan: 'bg-split/25 text-split border-split/45',
};

export const GROUP_BADGE_LIGHT = {
  blue: 'bg-turf-tint text-turf border-turf/35',
  rose: 'bg-track-tint text-track border-track/35',
  amber: 'bg-sand-tint text-sand border-sand/35',
  violet: 'bg-subtle text-ink border-ink/30',
  emerald: 'bg-turf-tint text-turf border-turf/40',
  cyan: 'bg-sand-tint text-sand border-sand/40',
};

export function normalizeTrainingGroup(raw, fallbackOrder = 99) {
  return {
    id: String(raw?.id || `grp-${Date.now()}`).trim(),
    name: String(raw?.name || '自訂組別').trim(),
    short_name: String(raw?.short_name || raw?.shortName || raw?.name || '自訂').trim(),
    color: GROUP_BADGE_DARK[raw?.color] ? raw.color : 'violet',
    default_events: Array.isArray(raw?.default_events || raw?.defaultEvents)
      ? (raw.default_events || raw.defaultEvents).map((e) => String(e).trim()).filter(Boolean)
      : ['100m', '800m'],
    primary_metrics: Array.isArray(raw?.primary_metrics || raw?.primaryMetrics)
      ? (raw.primary_metrics || raw.primaryMetrics)
      : ['MSS', 'CNS'],
    sort_order: Number.isFinite(Number(raw?.sort_order ?? raw?.sortOrder))
      ? Number(raw.sort_order ?? raw.sortOrder)
      : fallbackOrder,
  };
}

export function getWorkoutGroupIds(workout) {
  if (Array.isArray(workout?.groupIds) && workout.groupIds.length > 0) {
    return workout.groupIds;
  }
  if (Array.isArray(workout?.group_ids) && workout.group_ids.length > 0) {
    return workout.group_ids;
  }
  if (workout?.goal === 'speed' || workout?.id === 'w14') {
    return ['distance', 'sprint', 'jumps'];
  }
  if (workout?.id === 'w11' || workout?.id === 'w12') {
    return ['distance', 'sprint'];
  }
  return ['distance'];
}
