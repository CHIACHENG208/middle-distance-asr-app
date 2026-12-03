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
  { id: 'blue', label: '藍色' },
  { id: 'rose', label: '玫紅' },
  { id: 'amber', label: '琥珀' },
  { id: 'violet', label: '紫色' },
  { id: 'emerald', label: '翠綠' },
  { id: 'cyan', label: '青色' },
];

export const GROUP_BADGE_DARK = {
  blue: 'bg-blue-500/20 text-blue-200 border-blue-400/30',
  rose: 'bg-rose-500/20 text-rose-200 border-rose-400/30',
  amber: 'bg-amber-500/20 text-amber-200 border-amber-400/30',
  violet: 'bg-violet-500/20 text-violet-200 border-violet-400/30',
  emerald: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/30',
  cyan: 'bg-cyan-500/20 text-cyan-200 border-cyan-400/30',
};

export const GROUP_BADGE_LIGHT = {
  blue: 'bg-blue-50 text-blue-800 border-blue-200',
  rose: 'bg-rose-50 text-rose-800 border-rose-200',
  amber: 'bg-amber-50 text-amber-900 border-amber-200',
  violet: 'bg-violet-50 text-violet-800 border-violet-200',
  emerald: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  cyan: 'bg-cyan-50 text-cyan-900 border-cyan-200',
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
