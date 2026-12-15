/**
 * 輕量 MAS 閉環（原「數位分身」降級版）— v4.2 試驗架設，預設關閉
 *
 * 依外部回饋一：Banister 劑量–反應模型在國中小樣本、生長期資料上參數不穩，已移除。
 * 只保留「依測驗與間歇課表現估計 MAS、差距明顯時建議教練微調 2–3%」的輕量閉環（D1）。
 *
 * 目前狀態：
 * - 只有計算引擎與測試，沒有接到任何畫面或資料流程。
 * - 啟用開關為 app_config.feature_flags.digital_twin（預設 false），且只給總管預覽使用。
 * - 所有參數（觀測誤差、漂移量、RPE→%MAS 換算）皆為試驗值，需以本隊資料校正後才能上線。
 */
import { buildCohortPrior, runMasFilter, sessionToObservation, suggestMasAdjustment, TWIN_DEFAULTS } from './masKalman';

export { buildCohortPrior, runMasFilter, sessionToObservation, suggestMasAdjustment, TWIN_DEFAULTS };

export const TWIN_FLAG_KEY = 'digital_twin';

/** 啟用條件：開關為 true 且使用者是總管。兩者缺一就視為關閉。 */
export function isTwinEnabled(appConfig, staffRole) {
  return appConfig?.feature_flags?.[TWIN_FLAG_KEY] === true && staffRole === 'super_admin';
}

/**
 * 組合單一選手的 MAS 估計（純計算）。
 * input: { athlete: { sex, groupId, masMs, masStatus }, cohort, masTests: [{date, masMs}],
 *          intervalSessions: [{ date, repDistanceM, repTimeSec, cr10 }], asOf }
 */
export function buildAthleteTwin(input = {}) {
  const { athlete = {}, cohort = [], masTests = [], intervalSessions = [], asOf } = input;
  const prior = buildCohortPrior(cohort, { sex: athlete.sex, groupId: athlete.groupId });
  const observations = [
    ...masTests
      .filter((t) => Number(t?.masMs) > 0)
      .map((t) => ({ date: t.date, value: Number(t.masMs), sd: TWIN_DEFAULTS.testSd, kind: 'test' })),
    ...intervalSessions.map((s) => sessionToObservation(s)).filter(Boolean),
  ];
  const mas = runMasFilter(prior, observations, { asOf });
  const masAdvice = athlete.masStatus === 'measured' ? suggestMasAdjustment(mas, athlete.masMs) : null;
  return { experimental: true, asOf: asOf || null, mas, masAdvice };
}
