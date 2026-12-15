/**
 * 數位分身（Digital Twin）— v4.2 試驗架設，預設關閉
 *
 * 目前狀態：
 * - 只有計算引擎與測試，沒有接到任何畫面或資料流程。
 * - 啟用開關為 app_config.feature_flags.digital_twin（預設 false），且只給總管預覽使用。
 * - 所有參數（觀測誤差、漂移量、RPE→%MAS 換算、τ）皆為試驗值，需以本隊資料校正後才能上線。
 */
import { buildCohortPrior, runMasFilter, sessionToObservation, suggestMasAdjustment, TWIN_DEFAULTS } from './masKalman';
import { fitFitnessFatigue, simulatePlan } from './fitnessFatigue';

export { buildCohortPrior, runMasFilter, sessionToObservation, suggestMasAdjustment, TWIN_DEFAULTS };
export { fitFitnessFatigue, simulatePlan };

export const TWIN_FLAG_KEY = 'digital_twin';

/** 啟用條件：開關為 true 且使用者是總管。兩者缺一就視為關閉。 */
export function isTwinEnabled(appConfig, staffRole) {
  return appConfig?.feature_flags?.[TWIN_FLAG_KEY] === true && staffRole === 'super_admin';
}

const EVENT_DISTANCE_M = { '800m': 800, '1000m': 1000, '1500m': 1500, '2000m': 2000, '3000m': 3000, '5000m': 5000 };

/** 中長跑成績 → 速度（m/s）；非中長跑項目或格式不符回傳 null */
export function markToSpeed(event, markValueSec) {
  const dist = EVENT_DISTANCE_M[String(event || '').toLowerCase()];
  const t = Number(markValueSec);
  return dist && t > 0 ? dist / t : null;
}

/**
 * 組合單一選手的分身狀態（純計算）。
 * input: {
 *   athlete: { id, sex, groupId, masMs, masStatus, mainEvent },
 *   cohort: athletes[],
 *   masTests: [{ date, masMs }],
 *   intervalSessions: [{ date, repDistanceM, repTimeSec, cr10 }],
 *   dailyLoads: [{ date, load }],
 *   results: [{ date, event, markValueSec }],
 *   asOf: 'YYYY-MM-DD'
 * }
 */
export function buildAthleteTwin(input = {}) {
  const { athlete = {}, cohort = [], masTests = [], intervalSessions = [], dailyLoads = [], results = [], asOf } = input;

  const prior = buildCohortPrior(cohort, { sex: athlete.sex, groupId: athlete.groupId });
  const observations = [
    ...masTests
      .filter((t) => Number(t?.masMs) > 0)
      .map((t) => ({ date: t.date, value: Number(t.masMs), sd: TWIN_DEFAULTS.testSd, kind: 'test' })),
    ...intervalSessions.map((s) => sessionToObservation(s)).filter(Boolean),
  ];
  const mas = runMasFilter(prior, observations, { asOf });
  const masAdvice = athlete.masStatus === 'measured' ? suggestMasAdjustment(mas, athlete.masMs) : null;

  const mainEvent = athlete.mainEvent;
  const performances = results
    .filter((r) => r && (!mainEvent || r.event === mainEvent))
    .map((r) => ({ date: r.date, value: markToSpeed(r.event, r.markValueSec) }))
    .filter((p) => p.value);
  const ff = fitFitnessFatigue(dailyLoads, performances);

  return {
    experimental: true,
    asOf: asOf || null,
    mas,
    masAdvice,
    fitnessFatigue: ff,
    simulate: (plannedLoads, options) => simulatePlan(ff, dailyLoads, plannedLoads, options),
  };
}
