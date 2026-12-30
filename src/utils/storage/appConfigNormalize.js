/** 後台設定：補預設、擋掉不合理的值 */
import { buildDefaultQualifyingStandards115 } from '../../data/qualifyingStandards115';
import {
  QUALIFYING_STANDARDS_116_VERSION,
  buildDefaultQualifyingStandards116,
  buildQualifyingStandardRows116,
} from '../../data/qualifyingStandards116';
import { normalizePeriodSettings } from '../../engine/core/periodization/periodSettings';
import { normalizeTrackLength } from '../../engine/core/trackLaps';
import { DEFAULT_RACE_DAY_CUES } from '../../engine/seasonEngine';
import { normalizeHomeSettings } from '../../features/coach-home/homeSettings';
import { migrateLegacyLabels, sanitizeOverrides } from '../../features/site-copy/copyModel';
import { normalizeFontScaleConfig } from '../../theme/fontScale';
import { DEFAULT_APP_CONFIG, DEFAULT_DASHBOARD_WIDGETS, DEFAULT_VISIBLE_WORKOUT_COLUMNS } from './appConfigDefaults';

const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;

export function normalizeExamWeeks(list) {
  return (Array.isArray(list) ? list : [])
    .map((w) => ({
      start: String(w?.start || '').slice(0, 10),
      end: String(w?.end || w?.start || '').slice(0, 10),
      label: String(w?.label || '考試週').trim().slice(0, 20) || '考試週',
    }))
    .filter((w) => DATE_KEY.test(w.start) && DATE_KEY.test(w.end) && w.start <= w.end)
    .sort((a, b) => a.start.localeCompare(b.start))
    .slice(0, 30);
}

export function normalizeTeamCalendarEvents(list) {
  const ALLOWED_TYPES = new Set([
    'stop_practice',
    'camp',
    'time_trial',
    'physio',
    'personal_task',
    'meeting',
    'note',
  ]);
  return (Array.isArray(list) ? list : [])
    .map((ev, idx) => {
      const startDate = String(ev?.startDate || ev?.date || '').slice(0, 10);
      const endDate = String(ev?.endDate || startDate).slice(0, 10);
      if (!DATE_KEY.test(startDate) || !DATE_KEY.test(endDate)) return null;
      const orderedEnd = endDate < startDate ? startDate : endDate;
      const type = ALLOWED_TYPES.has(ev?.type) ? ev.type : 'note';
      const athleteIds = Array.isArray(ev?.athleteIds)
        ? [...new Set(ev.athleteIds.map((x) => String(x || '').trim()).filter(Boolean))]
        : [];
      return {
        id: String(ev?.id || `cev-${startDate}-${idx}`),
        type,
        title: String(ev?.title || '隊務行程').trim().slice(0, 40) || '隊務行程',
        startDate,
        endDate: orderedEnd,
        groupId: ['all', 'sprint', 'distance', 'jumps'].includes(ev?.groupId) ? ev.groupId : 'all',
        athleteIds,
        note: String(ev?.note || '').trim().slice(0, 160),
      };
    })
    .filter(Boolean)
    .sort((a, b) => a.startDate.localeCompare(b.startDate))
    .slice(0, 300);
}

function normalizeTestDayItems(list) {
  if (!Array.isArray(list)) return [];
  return list
    .filter((x) => x && typeof x === 'object' && String(x.name || '').trim())
    .slice(0, 100)
    .map((x) => ({
      id: String(x.id || `custom-${String(x.name).trim()}`).slice(0, 80),
      name: String(x.name).trim().slice(0, 60),
      tier: Math.min(7, Math.max(1, Number(x.tier) || 1)),
      unit: String(x.unit || '').trim().slice(0, 20),
      custom: true,
    }));
}

export function normalizeAppConfig(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const rawLayout = src.coach_ui_layout || {};
  const rawWidgets = Array.isArray(rawLayout.dashboardWidgets)
    ? rawLayout.dashboardWidgets
    : null;

  const mergedWidgets = DEFAULT_DASHBOARD_WIDGETS.map((def) => {
    const found = rawWidgets?.find((w) => w && w.id === def.id);
    return found
      ? {
          id: def.id,
          label: found.label || def.label,
          enabled: found.enabled !== false,
          order: Number.isFinite(Number(found.order)) ? Number(found.order) : def.order,
        }
      : { ...def };
  }).sort((a, b) => a.order - b.order);

  return {
    site_brand: {
      title:
        String(src.site_brand?.title || '').trim() ||
        DEFAULT_APP_CONFIG.site_brand.title,
    },
    track_length_m: normalizeTrackLength(src.track_length_m),
    athlete_ui: {
      ...DEFAULT_APP_CONFIG.athlete_ui,
      ...(src.athlete_ui || {}),
    },
    thresholds: {
      readiness_alert:
        Number.isFinite(Number(src.thresholds?.readiness_alert)) &&
        Number(src.thresholds?.readiness_alert) >= 20
          ? Number(src.thresholds.readiness_alert)
          : DEFAULT_APP_CONFIG.thresholds.readiness_alert,
      acwr_warning:
        Number(src.thresholds?.acwr_warning) > 0
          ? Number(src.thresholds.acwr_warning)
          : DEFAULT_APP_CONFIG.thresholds.acwr_warning,
      acwr_danger:
        Number(src.thresholds?.acwr_danger) > 0
          ? Number(src.thresholds.acwr_danger)
          : DEFAULT_APP_CONFIG.thresholds.acwr_danger,
      dew_point_alert:
        Number.isFinite(Number(src.thresholds?.dew_point_alert))
          ? Number(src.thresholds.dew_point_alert)
          : DEFAULT_APP_CONFIG.thresholds.dew_point_alert,
      hrv_sd_multiplier:
        Number(src.thresholds?.hrv_sd_multiplier) > 0
          ? Number(src.thresholds.hrv_sd_multiplier)
          : DEFAULT_APP_CONFIG.thresholds.hrv_sd_multiplier,
      hrv_min_pct_band:
        Number(src.thresholds?.hrv_min_pct_band) > 0
          ? Number(src.thresholds.hrv_min_pct_band)
          : DEFAULT_APP_CONFIG.thresholds.hrv_min_pct_band,
      hrv_window_days:
        Number(src.thresholds?.hrv_window_days) >= 7
          ? Number(src.thresholds.hrv_window_days)
          : DEFAULT_APP_CONFIG.thresholds.hrv_window_days,
    },
    watch_sync_rules: {
      allowed_activity_types:
        Array.isArray(src.watch_sync_rules?.allowed_activity_types) &&
        src.watch_sync_rules.allowed_activity_types.length > 0
          ? src.watch_sync_rules.allowed_activity_types.map((s) => String(s).trim()).filter(Boolean)
          : [...DEFAULT_APP_CONFIG.watch_sync_rules.allowed_activity_types],
      default_sync_days:
        Number(src.watch_sync_rules?.default_sync_days) > 0
          ? Number(src.watch_sync_rules.default_sync_days)
          : DEFAULT_APP_CONFIG.watch_sync_rules.default_sync_days,
      auto_show_audit_drawer:
        src.watch_sync_rules?.auto_show_audit_drawer !== undefined
          ? Boolean(src.watch_sync_rules.auto_show_audit_drawer)
          : DEFAULT_APP_CONFIG.watch_sync_rules.auto_show_audit_drawer,
    },
    coach_ui_layout: {
      sidebarMode: ['expanded', 'narrow', 'collapsed'].includes(rawLayout.sidebarMode)
        ? rawLayout.sidebarMode
        : DEFAULT_APP_CONFIG.coach_ui_layout.sidebarMode,
      headerDensity: ['full', 'compact', 'hidden'].includes(rawLayout.headerDensity)
        ? rawLayout.headerDensity
        : DEFAULT_APP_CONFIG.coach_ui_layout.headerDensity,
      tableDensity: ['ultra_compact', 'compact', 'comfortable'].includes(rawLayout.tableDensity)
        ? rawLayout.tableDensity
        : DEFAULT_APP_CONFIG.coach_ui_layout.tableDensity,
      fontPreset: ['editorial', 'precision', 'instant'].includes(rawLayout.fontPreset)
        ? rawLayout.fontPreset
        : DEFAULT_APP_CONFIG.coach_ui_layout.fontPreset,
      workoutViewMode: ['table', 'grid'].includes(rawLayout.workoutViewMode)
        ? rawLayout.workoutViewMode
        : DEFAULT_APP_CONFIG.coach_ui_layout.workoutViewMode,
      gridColumns: [2, 3, 4].includes(Number(rawLayout.gridColumns))
        ? Number(rawLayout.gridColumns)
        : DEFAULT_APP_CONFIG.coach_ui_layout.gridColumns,
      visibleWorkoutColumns:
        Array.isArray(rawLayout.visibleWorkoutColumns) &&
        rawLayout.visibleWorkoutColumns.length > 0
          ? rawLayout.visibleWorkoutColumns
          : [...DEFAULT_VISIBLE_WORKOUT_COLUMNS],
      dashboardWidgets: mergedWidgets,
      home: normalizeHomeSettings(rawLayout.home),
    },
    shoe_options:
      Array.isArray(src.shoe_options) && src.shoe_options.length > 0
        ? src.shoe_options.map((s) => String(s).trim()).filter(Boolean)
        : [...DEFAULT_APP_CONFIG.shoe_options],
    competitions: Array.isArray(src.competitions)
      ? src.competitions
          .filter((c) => c && c.name && c.date)
          .sort((a, b) => String(a.date).localeCompare(String(b.date)))
      : [],
    qualifying_standards_version: QUALIFYING_STANDARDS_116_VERSION,
    qualifying_standards:
      src.qualifying_standards_version === QUALIFYING_STANDARDS_116_VERSION &&
      Array.isArray(src.qualifying_standards) &&
      src.qualifying_standards.length > 0
        ? src.qualifying_standards.filter((s) => s && s.event && s.mark)
        : buildQualifyingStandardRows116(),
    qualifying_standards_116:
      src.qualifying_standards_116 &&
      typeof src.qualifying_standards_116 === 'object' &&
      !Array.isArray(src.qualifying_standards_116)
        ? src.qualifying_standards_116
        : buildDefaultQualifyingStandards116(),
    qualifying_standards_115:
      src.qualifying_standards_115 &&
      typeof src.qualifying_standards_115 === 'object' &&
      !Array.isArray(src.qualifying_standards_115)
        ? src.qualifying_standards_115
        : buildDefaultQualifyingStandards115(),
    team_records:
      src.team_records && typeof src.team_records === 'object' && !Array.isArray(src.team_records)
        ? { ...src.team_records }
        : {},
    race_day_cues: {
      ...DEFAULT_RACE_DAY_CUES,
      ...(src.race_day_cues && typeof src.race_day_cues === 'object' ? src.race_day_cues : {}),
    },
    custom_labels:
      src.custom_labels && typeof src.custom_labels === 'object' && !Array.isArray(src.custom_labels)
        ? { ...src.custom_labels }
        : {},
    site_copy:
      src.site_copy !== undefined
        ? sanitizeOverrides(src.site_copy)
        : migrateLegacyLabels(src.custom_labels),
    ui_mode: src.ui_mode === 'advanced' ? 'advanced' : 'simple',
    font_scale: normalizeFontScaleConfig(src.font_scale),
    // D2：學業行事曆（段考／會考），考試週自動降低課表總量
    exam_weeks: normalizeExamWeeks(src.exam_weeks),
    // v6.0：全隊賽季行事曆事件（停練日、移地訓練、隊內測驗、會議）
    team_calendar_events: normalizeTeamCalendarEvents(src.team_calendar_events),
    // 週期化排課：比重表、預設時段、每週高強度課上限、自訂動作
    period_settings: normalizePeriodSettings(src.period_settings),
    // 試驗功能開關（預設全部關閉）
    feature_flags:
      src.feature_flags && typeof src.feature_flags === 'object'
        ? Object.fromEntries(Object.entries(src.feature_flags).map(([k, v]) => [k, v === true]))
        : {},
    chart_presets: {
      ...DEFAULT_APP_CONFIG.chart_presets,
      ...(src.chart_presets && typeof src.chart_presets === 'object' ? src.chart_presets : {}),
    },
    consent_template:
      src.consent_template && typeof src.consent_template === 'object'
        ? src.consent_template
        : null,
    // 測驗日：教練自訂的測驗項目（內建項目在 cscsRules.BUILTIN_TESTS）
    test_day_items: normalizeTestDayItems(src.test_day_items),
    // 小欄架／標誌物：教練自訂的器材名稱與訓練種類
    custom_markers: Array.isArray(src.custom_markers)
      ? src.custom_markers.map((s) => String(s || '').trim()).filter(Boolean)
      : [],
    custom_marker_drills: Array.isArray(src.custom_marker_drills)
      ? src.custom_marker_drills.map((s) => String(s || '').trim()).filter(Boolean)
      : [],
  };
}
