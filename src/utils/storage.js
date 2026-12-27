import { normalizeHomeSettings } from '../features/coach-home/homeSettings';
import { DEFAULT_ATHLETES } from '../data/defaultAthletes';
import { DEFAULT_TRAINING_GROUPS, normalizeTrainingGroup } from '../data/defaultGroups';
import { DEFAULT_TRACK_M, normalizeTrackLength } from '../engine/core/trackLaps';
import { ALL_DEFAULT_WORKOUTS } from '../data/defaultWorkouts';
import { mergeBuiltinWorkouts } from '../features/workouts/builtinWorkouts';
import { normalizePeriodSettings } from '../engine/core/periodization/periodSettings';
import {
  buildDefaultWeeklyHistory,
  buildWeeklyTemplate,
  normalizeWeeklyPlan,
} from '../data/defaultWeeklyPlan';
import { normalizeAthleteTelemetry } from '../engine/metricsEngine';
import {
  QUALIFYING_STANDARDS_116_VERSION,
  buildDefaultQualifyingStandards116,
  buildQualifyingStandardRows116,
} from '../data/qualifyingStandards116';
import {
  buildDefaultQualifyingStandards115,
} from '../data/qualifyingStandards115';
import {
  DEFAULT_RACE_DAY_CUES,
} from '../engine/seasonEngine';
import { migrateLegacyLabels, sanitizeOverrides } from '../features/site-copy/copyModel';
import { upgradeCompletionMap } from './completionKey';
import { todayTaipei } from './taipeiDate';
import { normalizeFontScaleConfig } from '../theme/fontScale';

export const STORAGE_KEY = 'md_asr_coach_app_v1';
export const SCHEMA_VERSION = 9;

export const DEFAULT_DASHBOARD_WIDGETS = [
  { id: 'athlete_strip', label: '選手核心狀態條', enabled: true, order: 1 },
  { id: 'readiness_banner', label: '準備度 (<60警示)', enabled: true, order: 2 },
  { id: 'watch_sync_audit', label: '手錶匯入檢查', enabled: true, order: 3 },
  { id: 'pmc_chart', label: 'PMC 體能疲勞走勢', enabled: true, order: 4 },
  { id: 'hrv_personal_band', label: 'HRV 個人範圍', enabled: true, order: 5 },
  { id: 'specialty_metrics', label: '分組專項指標 (LSS/GCT/1RM)', enabled: true, order: 6 },
  { id: 'quick_assign', label: '課表快速指派區', enabled: true, order: 7 },
];

export const DEFAULT_VISIBLE_WORKOUT_COLUMNS = [
  'code',
  'name',
  'structure',
  'intensity',
  't200',
  't400',
  'recovery',
  'copy',
];

export const DEFAULT_APP_CONFIG = {
  site_brand: {
    title: '明德田徑訓練課表管理系統',
  },
  athlete_ui: {
    show_acwr: true,
    show_hrv: true,
    show_trimp: false,
    show_sleep: true,
    allow_self_sync: true,
    allow_self_register: false,
    announcement: '',
  },
  thresholds: {
    readiness_alert: 60,
    acwr_warning: 1.3,
    acwr_danger: 1.5,
    dew_point_alert: 16.5,
    hrv_sd_multiplier: 1.0,
    hrv_min_pct_band: 0.1,
    hrv_window_days: 60,
  },
  watch_sync_rules: {
    allowed_activity_types: [
      'Run',
      'Track',
      'WeightTraining',
      'Workout',
      'VirtualRun',
      'TrailRun',
    ],
    default_sync_days: 7,
    auto_show_audit_drawer: true,
  },
  coach_ui_layout: {
    sidebarMode: 'expanded', // 'expanded' | 'narrow' | 'collapsed'
    headerDensity: 'compact', // 'full' | 'compact' | 'hidden'
    tableDensity: 'compact', // 'ultra_compact' | 'compact' | 'comfortable'
    fontPreset: 'editorial', // 'editorial' | 'precision' | 'instant'
    workoutViewMode: 'table', // 'table' | 'grid'
    gridColumns: 3, // 2 | 3 | 4
    visibleWorkoutColumns: [...DEFAULT_VISIBLE_WORKOUT_COLUMNS],
    dashboardWidgets: DEFAULT_DASHBOARD_WIDGETS.map((w) => ({ ...w })),
    home: { hiddenGroups: null, hiddenBlocks: [] }, // 教練首頁不顯示的組別、區塊；null＝還沒設定，投擲先不放
  },
  shoe_options: [
    '日常有氧慢跑鞋',
    '碳板競速鞋',
    '田徑釘鞋',
    '恢復緩震鞋',
  ],
  competitions: [],
  team_calendar_events: [],
  qualifying_standards_version: QUALIFYING_STANDARDS_116_VERSION,
  qualifying_standards: buildQualifyingStandardRows116(),
  qualifying_standards_116: buildDefaultQualifyingStandards116(),
  qualifying_standards_115: buildDefaultQualifyingStandards115(),
  team_records: {},
  race_day_cues: { ...DEFAULT_RACE_DAY_CUES },
  custom_labels: {},
  site_copy: {},
  ui_mode: 'simple',
  track_length_m: DEFAULT_TRACK_M,
  font_scale: { coach: 'md', athlete: 'md' },
  chart_presets: {
    analyticsWindowWeeks: 6,
    analyticsOverlay: 'load', // 'load' | 'ef' | 'doms' | 'readiness'
    pmcWindowDays: 14,
  },
};

const DEMO_SHOE_IDS = new Set([
  'shoe-1',
  'shoe-2',
  'shoe-3',
  'hzc-shoe-1',
  'hzc-shoe-2',
  'hzh-shoe-1',
  'hzh-shoe-2',
  'hyr-shoe-1',
  'hyr-shoe-2',
  'cxy-shoe-1',
  'cxy-shoe-2',
  'yyj-shoe-1',
  'yyj-shoe-2',
]);

const DEMO_LOG_IDS = new Set([
  'hzc-l1',
  'hzc-l2',
  'hzc-l3',
  'hzh-l1',
  'hzh-l2',
  'hzh-l3',
  'hyr-l1',
  'hyr-l2',
  'cxy-l1',
  'cxy-l2',
  'yyj-l1',
  'yyj-l2',
]);

const DEMO_HIST_IDS = new Set(['hist-w1', 'hist-w2', 'hist-w3']);

export function stripDemoDataFromAthlete(raw) {
  if (!raw || typeof raw !== 'object') return raw;
  const cleanedGear = Array.isArray(raw.gear)
    ? raw.gear.filter((g) => g && !DEMO_SHOE_IDS.has(g.id))
    : [];
  const cleanedLogs = Array.isArray(raw.trainingLog)
    ? raw.trainingLog.filter((l) => l && !DEMO_LOG_IDS.has(l.id))
    : [];

  // 若為系統先前自動注入之固定 PMC 初值 (66/64, 54/52, 46/45 等) 且無實測紀錄，歸零避免污染
  const isKnownDemoPmc =
    cleanedLogs.length === 0 &&
    raw.pmcInitial &&
    ((raw.pmcInitial.ctl === 66 && raw.pmcInitial.atl === 64) ||
      (raw.pmcInitial.ctl === 54 && raw.pmcInitial.atl === 52) ||
      (raw.pmcInitial.ctl === 46 && raw.pmcInitial.atl === 45) ||
      (raw.pmcInitial.ctl === 48 && raw.pmcInitial.atl === 46) ||
      (raw.pmcInitial.ctl === 44 && raw.pmcInitial.atl === 43) ||
      (raw.pmcInitial.ctl === 42 && raw.pmcInitial.atl === 41) ||
      (raw.pmcInitial.ctl === 38 && raw.pmcInitial.atl === 37));

  return {
    ...raw,
    gear: cleanedGear,
    trainingLog: cleanedLogs,
    pmcInitial: isKnownDemoPmc ? { ctl: 0, atl: 0 } : raw.pmcInitial || { ctl: 0, atl: 0 },
  };
}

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

export function loadAppState() {
  const buildDefaults = () => ({
    schemaVersion: SCHEMA_VERSION,
    trainingGroups: DEFAULT_TRAINING_GROUPS.map((g, idx) => normalizeTrainingGroup(g, idx + 1)),
    athletes: DEFAULT_ATHLETES.map(normalizeAthleteTelemetry),
    workouts: mergeBuiltinWorkouts(ALL_DEFAULT_WORKOUTS),
    selectedAthleteId: DEFAULT_ATHLETES[0].id,
    weeklyPlan: buildWeeklyTemplate('clean_empty'),
    weeklyHistory: buildDefaultWeeklyHistory(),
    weeklySheets: [],
    weeklyAssignments: [],
    appConfig: normalizeAppConfig(DEFAULT_APP_CONFIG),
    completedSessions: {},
  });

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return buildDefaults();

    const parsed = JSON.parse(raw);
    const prevSchema = Number(parsed.schemaVersion) || 0;
    const isLegacyDemoAthletes =
      prevSchema < 6 &&
      Array.isArray(parsed.athletes) &&
      parsed.athletes.every(
        (a) => a.id === 'ath-chen-speed-800' || a.id === 'ath-lin-endur-1500'
      );

    const rawAthletes =
      !isLegacyDemoAthletes && Array.isArray(parsed.athletes) && parsed.athletes.length > 0
        ? parsed.athletes
        : DEFAULT_ATHLETES;

    const athletes = rawAthletes
      .map((a) => (prevSchema < 8 ? stripDemoDataFromAthlete(a) : a))
      .map(normalizeAthleteTelemetry);

    const baseWorkouts =
      Array.isArray(parsed.workouts) && parsed.workouts.length > 0
        ? parsed.workouts
        : ALL_DEFAULT_WORKOUTS;
    const workouts = mergeBuiltinWorkouts(baseWorkouts);

    const selectedAthleteId = athletes.some((a) => a.id === parsed.selectedAthleteId)
      ? parsed.selectedAthleteId
      : athletes[0].id;

    // 若舊版為內建 SPP 示範課表標題且升級至 v8，轉為乾淨未排課狀態
    const isDefaultDemoPlan =
      prevSchema < 8 &&
      parsed.weeklyPlan?.title === '專項準備期 (SPP) 標準週課表' &&
      parsed.weeklyPlan?.phaseNote ===
        // 比對舊版存檔用，文字不可改
        '主課間隔 48 小時安排，兼顧最大攝氧功率與專項速度耐力';

    const weeklyPlan = isDefaultDemoPlan
      ? buildWeeklyTemplate('clean_empty')
      : normalizeWeeklyPlan(parsed.weeklyPlan);

    const weeklyHistory = Array.isArray(parsed.weeklyHistory)
      ? parsed.weeklyHistory
          .filter((item) => !(prevSchema < 8 && DEMO_HIST_IDS.has(item?.id)))
          .map((item) => ({
            ...item,
            plan: normalizeWeeklyPlan(item.plan),
          }))
      : buildDefaultWeeklyHistory();

    const appConfig = normalizeAppConfig(parsed.appConfig);
    const completedSessions =
      parsed.completedSessions && typeof parsed.completedSessions === 'object'
        ? upgradeCompletionMap(parsed.completedSessions)
        : {};

    const trainingGroups =
      Array.isArray(parsed.trainingGroups) && parsed.trainingGroups.length > 0
        ? parsed.trainingGroups.map((g, idx) => normalizeTrainingGroup(g, idx + 1))
        : DEFAULT_TRAINING_GROUPS.map((g, idx) => normalizeTrainingGroup(g, idx + 1));

    const weeklySheets = Array.isArray(parsed.weeklySheets)
      ? parsed.weeklySheets.map((s) => ({
          ...s,
          payload: normalizeWeeklyPlan(s.payload),
        }))
      : [];
    const weeklyAssignments = Array.isArray(parsed.weeklyAssignments)
      ? parsed.weeklyAssignments
      : [];

    return {
      schemaVersion: SCHEMA_VERSION,
      trainingGroups,
      athletes,
      workouts,
      selectedAthleteId,
      weeklyPlan,
      weeklyHistory,
      weeklySheets,
      weeklyAssignments,
      appConfig,
      completedSessions,
    };
  } catch {
    return buildDefaults();
  }
}

export function saveAppState({
  trainingGroups,
  athletes,
  workouts,
  selectedAthleteId,
  weeklyPlan,
  weeklyHistory,
  weeklySheets,
  weeklyAssignments,
  appConfig,
  completedSessions,
}) {
  try {
    const payload = {
      schemaVersion: SCHEMA_VERSION,
      updatedAt: new Date().toISOString(),
      trainingGroups:
        Array.isArray(trainingGroups) && trainingGroups.length > 0
          ? trainingGroups
          : DEFAULT_TRAINING_GROUPS,
      athletes,
      workouts,
      selectedAthleteId,
      weeklyPlan,
      weeklyHistory,
      weeklySheets: Array.isArray(weeklySheets) ? weeklySheets : [],
      weeklyAssignments: Array.isArray(weeklyAssignments) ? weeklyAssignments : [],
      appConfig: normalizeAppConfig(appConfig),
      completedSessions: completedSessions || {},
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // 忽略隱私模式或配額上限錯誤
  }
}

export function validateBackupPayload(data) {
  if (!data || typeof data !== 'object') {
    return { ok: false, error: 'JSON 格式錯誤：頂層必須為物件。' };
  }
  if (!Array.isArray(data.athletes) || data.athletes.length === 0) {
    return { ok: false, error: '備份檔缺少有效的選手名單（athletes）。' };
  }
  if (!Array.isArray(data.workouts) || data.workouts.length === 0) {
    return { ok: false, error: '備份檔缺少有效的課表庫（workouts）。' };
  }

  for (const a of data.athletes) {
    if (
      !a.id ||
      !a.name ||
      // 沒測過的測驗值是空的，備份一樣要能還原
      !a.masMethod ||
      !a.mssMethod
    ) {
      return { ok: false, error: `選手資料欄位不完整：${a.name || '未命名選手'}` };
    }
  }
  for (const w of data.workouts) {
    if (!w.id || !w.name || !w.goal || !Array.isArray(w.segments) || w.segments.length === 0) {
      return { ok: false, error: `課表資料欄位不完整：${w.name || '未命名課表'}` };
    }
  }

  if (data.weeklyPlan !== undefined) {
    if (!data.weeklyPlan || !Array.isArray(data.weeklyPlan.days) || data.weeklyPlan.days.length !== 7) {
      return { ok: false, error: '備份檔中的週課表結構無效（須包含 7 天設定）。' };
    }
  }

  return {
    ok: true,
    data: {
      ...data,
      athletes: data.athletes.map(normalizeAthleteTelemetry),
      appConfig: normalizeAppConfig(data.appConfig),
    },
  };
}

export function exportBackupJson({
  athletes,
  workouts,
  selectedAthleteId,
  weeklyPlan,
  weeklyHistory,
  appConfig,
  completedSessions,
}) {
  const payload = {
    schemaVersion: SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    athletes,
    workouts,
    selectedAthleteId,
    weeklyPlan,
    weeklyHistory,
    appConfig: normalizeAppConfig(appConfig),
    completedSessions: completedSessions || {},
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const dateTag = todayTaipei();
  a.href = url;
  a.download = `mingde-track-backup-${dateTag}.json`;
  a.click();
  URL.revokeObjectURL(url);
}
