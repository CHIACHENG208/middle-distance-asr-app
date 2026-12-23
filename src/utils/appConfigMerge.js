/**
 * 合併 app_config 的部分更新（尚未 normalize）。
 * - 物件型設定（site_brand、thresholds、race_day_cues…）做淺層合併：只更新傳入的鍵。
 * - 整份型設定（competitions、team_records、custom_labels、site_copy…）傳入即整份取代，
 *   這樣「還原預設」傳入空物件時才會真的清空。
 */
export function mergeAppConfigPartial(prev = {}, nextPartial = {}) {
  const base = prev || {};
  const patch = nextPartial || {};
  return {
    ...base,
    ...patch,
    site_brand: { ...base.site_brand, ...(patch.site_brand || {}) },
    athlete_ui: { ...base.athlete_ui, ...(patch.athlete_ui || {}) },
    thresholds: { ...base.thresholds, ...(patch.thresholds || {}) },
    watch_sync_rules: { ...base.watch_sync_rules, ...(patch.watch_sync_rules || {}) },
    coach_ui_layout: { ...base.coach_ui_layout, ...(patch.coach_ui_layout || {}) },
    shoe_options: patch.shoe_options ?? base.shoe_options,
    competitions: patch.competitions ?? base.competitions,
    team_calendar_events: patch.team_calendar_events ?? base.team_calendar_events,
    qualifying_standards_version:
      patch.qualifying_standards_version ?? base.qualifying_standards_version,
    qualifying_standards: patch.qualifying_standards ?? base.qualifying_standards,
    team_records:
      patch.team_records !== undefined ? { ...(patch.team_records || {}) } : base.team_records || {},
    race_day_cues: { ...(base.race_day_cues || {}), ...(patch.race_day_cues || {}) },
    custom_labels:
      patch.custom_labels !== undefined
        ? { ...(patch.custom_labels || {}) }
        : base.custom_labels || {},
    chart_presets: { ...(base.chart_presets || {}), ...(patch.chart_presets || {}) },
    site_copy: patch.site_copy !== undefined ? patch.site_copy : base.site_copy,
    ui_mode: patch.ui_mode ?? base.ui_mode ?? 'simple',
    track_length_m: patch.track_length_m ?? base.track_length_m,
    font_scale: { ...(base.font_scale || {}), ...(patch.font_scale || {}) },
  };
}
