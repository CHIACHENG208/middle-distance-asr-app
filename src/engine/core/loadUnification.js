/**
 * 單一負荷真相（v4.2 試驗版，審查 A2 / A4）
 *
 * 原本畫面上有兩個「負荷比」：PMC（42/7 天指數衰減）與 EWMA（28/7 天）。
 * 統一規則：
 * - 內部負荷以 sRPE（CR-10 × 分鐘，Foster 2001）為主軌；心率 TRIMP 只作獨立參考。
 * - 「近期負荷變化」一律採 EWMA 7/28 天的 sRPE 比值（以日曆天計算）。
 * - 主指標改為「週增幅 %」與絕對週量；比值為輔助。
 * - 建立期（< 28 天）不判讀。
 */

import { MIN_RPE_COVERAGE } from './sessionMerge';

export function formatLoadRatio(pmc) {
  if (!pmc || pmc.buildingPhase || pmc.loadUnreadable || !Number.isFinite(pmc.acwr)) return '—';
  return pmc.acwr.toFixed(2);
}

export function unifyLoadRatio(pmc, threeTrackEwma, thresholds = {}, rpeCoverage = null, { loadMode = 'srpe' } = {}) {
  const srpe = threeTrackEwma?.srpe;
  if (!pmc || !srpe) return pmc;

  const warn = Number(thresholds.acwr_warning ?? thresholds.acwrWarning) > 0 ? Number(thresholds.acwr_warning ?? thresholds.acwrWarning) : 1.3;
  const danger = Number(thresholds.acwr_danger ?? thresholds.acwrDanger) > warn ? Number(thresholds.acwr_danger ?? thresholds.acwrDanger) : 1.5;
  const daysOfData = Math.max(Number(pmc.daysOfData) || 0, Number(threeTrackEwma.daysCount) || 0);
  const buildingPhase = Boolean(pmc.buildingPhase) || daysOfData < 28;
  const useHrAuto = loadMode === 'auto' && Number(pmc.hrSessions) > 0;
  const ratio = useHrAuto ? Number(pmc.acwr) || 0 : Number(srpe.ratio) || 0;

  // U2：純問卷模式缺強度課次太多時不判讀；自動混合模式若有手錶心率 TRIMP 則改以心率負荷判讀
  const loadUnreadable =
    !useHrAuto && Boolean(rpeCoverage) && (rpeCoverage.ratio === null || rpeCoverage.ratio < MIN_RPE_COVERAGE);

  let acwrStatus = 'green';
  let acwrLabel = useHrAuto
    ? `負荷變化平穩（心率比值 ${ratio.toFixed(2)}）`
    : `負荷變化平穩（週增幅 ${srpe.weeklyRampPct}%）`;
  if (buildingPhase) {
    acwrStatus = 'pending';
    acwrLabel = `建立期（已累積 ${daysOfData}/28 天），負荷變化暫不判讀`;
  } else if (loadUnreadable) {
    acwrStatus = 'pending';
    acwrLabel = rpeCoverage.sessions
      ? `近 28 天 ${rpeCoverage.sessions} 堂課只有 ${rpeCoverage.withRpe} 堂回報強度，負荷變化暫不判讀`
      : '近 28 天沒有訓練紀錄，負荷變化暫不判讀';
  } else if (ratio > danger || (!useHrAuto && srpe.weeklyRampAlert)) {
    acwrStatus = 'red';
    acwrLabel = useHrAuto
      ? `近期負荷大幅增加（心率比值 ${ratio.toFixed(2)}）`
      : `近期負荷大幅增加（比值 ${ratio.toFixed(2)}，週增幅 ${srpe.weeklyRampPct}%）`;
  } else if (ratio > warn || (!useHrAuto && srpe.monotonyAlert)) {
    acwrStatus = 'amber';
    acwrLabel = !useHrAuto && srpe.monotonyAlert && ratio <= warn
      ? `本週訓練強度變化太少（單調度 ${srpe.monotony}）`
      : `近期負荷增加（比值 ${ratio.toFixed(2)}）`;
  } else if (ratio < 0.8 && (useHrAuto ? pmc.ctl > 10 : srpe.chronic > 10)) {
    acwrStatus = 'amber';
    acwrLabel = `近期負荷偏低（比值 ${ratio.toFixed(2)}）`;
  }

  return {
    ...pmc,
    acwr: Number(ratio.toFixed(2)),
    acwrSource: useHrAuto ? 'EWMA 7/28 天（含心率 TRIMP）' : 'EWMA 7/28 天 sRPE',
    pmcAcwr: pmc.acwr,
    weeklyRampPct: srpe.weeklyRampPct,
    weekLoad: useHrAuto ? Number(pmc.weekTrimp || 0) : srpe.weekSum,
    prevWeekLoad: useHrAuto ? Number(pmc.prevWeekTrimp || 0) : srpe.prevWeekSum,
    monotony: srpe.monotony,
    daysOfData,
    buildingPhase,
    loadUnreadable,
    rpeCoverage,
    acwrStatus,
    acwrLabel,
  };
}
