export const SETTINGS_TABS = [
  { id: 'team', label: '隊伍' },
  { id: 'athlete', label: '選手端' },
  { id: 'look', label: '外觀' },
  { id: 'thresholds', label: '提醒和手錶' },
  { id: 'copy', label: '文字和同意書' },
  { id: 'system', label: '帳號和備份' },
];

export const WATCH_ACTIVITY_TYPES = [
  'Run', 'Track', 'WeightTraining', 'Workout', 'VirtualRun', 'TrailRun', 'Other',
];
export const WATCH_ACTIVITY_LABELS = {
  Run: '路跑', Track: '田徑場', WeightTraining: '重訓', Workout: '一般運動', VirtualRun: '跑步機', TrailRun: '越野跑', Other: '其他',
};

export function resolveSettingsTab(rawTab) {
  return SETTINGS_TABS.some((t) => t.id === rawTab) ? rawTab : 'team';
}

export function buildThresholdsPayload(raw) {
  return {
    readiness_alert: Number(raw.readiness_alert) || 60,
    acwr_warning: Number(raw.acwr_warning) || 1.3,
    acwr_danger: Number(raw.acwr_danger) || 1.5,
    dew_point_alert: Number(raw.dew_point_alert) || 16.5,
    hrv_sd_multiplier: Number(raw.hrv_sd_multiplier) || 1.0,
    hrv_min_pct_band: Number(raw.hrv_min_pct_band) || 0.1,
    hrv_window_days: Number(raw.hrv_window_days) || 60,
  };
}

export function createCustomGroupDraft({ name, shortName, color, eventsText, sortOrder }) {
  const cleanName = String(name || '').trim();
  if (!cleanName) return null;
  const events = String(eventsText || '')
    .split(/[,，、]/)
    .map((s) => s.trim())
    .filter(Boolean);
  return {
    id: `grp-${Date.now().toString(36)}`,
    name: cleanName,
    short_name: String(shortName || '').trim() || cleanName.replace(/組$/, ''),
    color: color || 'violet',
    default_events: events.length > 0 ? events : ['專項'],
    primary_metrics: ['MSS', 'CNS'],
    sort_order: sortOrder,
  };
}
