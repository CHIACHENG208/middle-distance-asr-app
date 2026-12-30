/** 本機存檔：整包狀態的讀（含舊版升級）和寫 */
import { DEFAULT_ATHLETES } from '../../data/defaultAthletes';
import { DEFAULT_TRAINING_GROUPS, normalizeTrainingGroup } from '../../data/defaultGroups';
import {
  buildDefaultWeeklyHistory,
  buildWeeklyTemplate,
  normalizeWeeklyPlan,
} from '../../data/defaultWeeklyPlan';
import { ALL_DEFAULT_WORKOUTS } from '../../data/defaultWorkouts';
import { normalizeAthleteTelemetry } from '../../engine/metricsEngine';
import { mergeBuiltinWorkouts } from '../../features/workouts/builtinWorkouts';
import { upgradeCompletionMap } from '../completionKey';
import { DEFAULT_APP_CONFIG } from './appConfigDefaults';
import { normalizeAppConfig } from './appConfigNormalize';
import { DEMO_HIST_IDS, stripDemoDataFromAthlete } from './demoData';

export const STORAGE_KEY = 'md_asr_coach_app_v1';

export const SCHEMA_VERSION = 9;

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
