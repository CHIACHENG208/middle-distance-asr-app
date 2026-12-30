/** 後台設定的預設值 */
import { buildDefaultQualifyingStandards115 } from '../../data/qualifyingStandards115';
import {
  QUALIFYING_STANDARDS_116_VERSION,
  buildDefaultQualifyingStandards116,
  buildQualifyingStandardRows116,
} from '../../data/qualifyingStandards116';
import { DEFAULT_TRACK_M } from '../../engine/core/trackLaps';
import { DEFAULT_RACE_DAY_CUES } from '../../engine/seasonEngine';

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
