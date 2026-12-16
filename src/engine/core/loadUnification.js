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

export function unifyLoadRatio(pmc, threeTrackEwma, thresholds = {}, rpeCoverage = null) {
  const srpe = threeTrackEwma?.srpe;
  if (!pmc || !srpe) return pmc;

  const warn = Number(thresholds.acwr_warning ?? thresholds.acwrWarning) > 0 ? Number(thresholds.acwr_warning ?? thresholds.acwrWarning) : 1.3;
  const danger = Number(thresholds.acwr_danger ?? thresholds.acwrDanger) > warn ? Number(thresholds.acwr_danger ?? thresholds.acwrDanger) : 1.5;
  const daysOfData = Math.max(Number(pmc.daysOfData) || 0, Number(threeTrackEwma.daysCount) || 0);
  const buildingPhase = Boolean(pmc.buildingPhase) || daysOfData < 28;
  const ratio = Number(srpe.ratio) || 0;

  // U2：缺強度的課次太多時，加總出來的負荷偏低，不能拿來判斷增減
  const loadUnreadable = Boolean(rpeCoverage) && (rpeCoverage.ratio === null || rpeCoverage.ratio < MIN_RPE_COVERAGE);

  let acwrStatus = 'green';
  let acwrLabel = `負荷變化平穩（週增幅 ${srpe.weeklyRampPct}%）`;
  if (buildingPhase) {
    acwrStatus = 'pending';
    acwrLabel = `建立期（已累積 ${daysOfData}/28 天），負荷變化暫不判讀`;
  } else if (loadUnreadable) {
    acwrStatus = 'pending';
    acwrLabel = rpeCoverage.sessions
      ? `近 28 天 ${rpeCoverage.sessions} 堂課只有 ${rpeCoverage.withRpe} 堂回報強度，負荷變化暫不判讀`
      : '近 28 天沒有訓練紀錄，負荷變化暫不判讀';
  } else if (ratio > danger || srpe.weeklyRampAlert) {
    acwrStatus = 'red';
    acwrLabel = `近期負荷大幅增加（比值 ${ratio.toFixed(2)}，週增幅 ${srpe.weeklyRampPct}%）`;
  } else if (ratio > warn || srpe.monotonyAlert) {
    acwrStatus = 'amber';
    acwrLabel = srpe.monotonyAlert && ratio <= warn
      ? `本週訓練強度變化太少（單調度 ${srpe.monotony}）`
      : `近期負荷增加（比值 ${ratio.toFixed(2)}）`;
  } else if (ratio < 0.8 && srpe.chronic > 10) {
    acwrStatus = 'amber';
    acwrLabel = `近期負荷偏低（比值 ${ratio.toFixed(2)}）`;
  }

  return {
    ...pmc,
    acwr: Number(ratio.toFixed(2)),
    acwrSource: 'EWMA 7/28 天 sRPE',
    pmcAcwr: pmc.acwr,
    weeklyRampPct: srpe.weeklyRampPct,
    weekLoad: srpe.weekSum,
    prevWeekLoad: srpe.prevWeekSum,
    monotony: srpe.monotony,
    daysOfData,
    buildingPhase,
    loadUnreadable,
    rpeCoverage,
    acwrStatus,
    acwrLabel,
  };
}
