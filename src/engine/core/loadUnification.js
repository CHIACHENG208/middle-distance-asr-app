/**
 * 單一負荷真相（v4.2 試驗版，審查 A2 / A4）
 *
 * 原本畫面上有兩個「負荷比」：PMC（42/7 天指數衰減）與 EWMA（28/7 天）。
 * 統一規則：
 * - 內部負荷以 sRPE（CR-10 × 分鐘，Foster 2001）為主軌；心率 TRIMP 只作獨立參考。
 * - 「近期負荷變化」一律採 EWMA 7/28 天的 sRPE 比值（以日曆天計算）。
 * - 主指標改為「週增幅 %」與絕對週量；比值為輔助。
 * - 「自動」模式：有手錶心率的課用 TRIMP，沒有的用回報強度換算，兩種合成同一條每日負荷，
 *   再用同一套 7/28 天公式。有負荷可算的課不到 7 成，一樣不判讀。
 * - 建立期（< 28 天）不判讀。
 */

import { MIN_RPE_COVERAGE } from './sessionMerge';

export function formatLoadRatio(pmc) {
  if (!pmc || pmc.buildingPhase || pmc.loadUnreadable || !Number.isFinite(pmc.acwr)) return '—';
  return pmc.acwr.toFixed(2);
}

export function unifyLoadRatio(pmc, threeTrackEwma, thresholds = {}, rpeCoverage = null, { autoTrack = null, autoCoverage = null } = {}) {
  const track = autoTrack || threeTrackEwma?.srpe;
  const coverage = autoTrack ? autoCoverage : rpeCoverage;
  if (!pmc || !track) return pmc;

  const warn = Number(thresholds.acwr_warning ?? thresholds.acwrWarning) > 0 ? Number(thresholds.acwr_warning ?? thresholds.acwrWarning) : 1.3;
  const danger = Number(thresholds.acwr_danger ?? thresholds.acwrDanger) > warn ? Number(thresholds.acwr_danger ?? thresholds.acwrDanger) : 1.5;
  const daysOfData = Math.max(Number(pmc.daysOfData) || 0, Number(threeTrackEwma.daysCount) || 0);
  const buildingPhase = Boolean(pmc.buildingPhase) || daysOfData < 28;
  const ratio = Number(track.ratio) || 0;

  // U2：缺強度的課次太多時，加總出來的負荷偏低，不能拿來判斷增減
  const loadUnreadable = Boolean(coverage) && (coverage.ratio === null || coverage.ratio < MIN_RPE_COVERAGE);

  let acwrStatus = 'green';
  let acwrLabel = `負荷變化平穩（比上週 ${track.weeklyRampPct >= 0 ? '+' : ''}${track.weeklyRampPct}%）`;
  if (buildingPhase) {
    acwrStatus = 'pending';
    acwrLabel = `建立期（已累積 ${daysOfData}/28 天），負荷變化暫不判讀`;
  } else if (loadUnreadable) {
    acwrStatus = 'pending';
    acwrLabel = coverage.sessions
      ? `近 28 天 ${coverage.sessions} 堂課只有 ${coverage.withRpe} 堂${autoTrack ? '有心率或回報' : '回報'}強度，負荷變化暫不判讀`
      : '近 28 天沒有訓練紀錄，負荷變化暫不判讀';
  } else if (ratio > danger || track.weeklyRampAlert) {
    acwrStatus = 'red';
    acwrLabel = `最近負荷增加太多（是平常的 ${ratio.toFixed(2)} 倍，比上週 ${track.weeklyRampPct >= 0 ? '+' : ''}${track.weeklyRampPct}%）`;
  } else if (ratio > warn || track.monotonyAlert) {
    acwrStatus = 'amber';
    acwrLabel = track.monotonyAlert && ratio <= warn
      ? '這週每天都差不多重'
      : `最近負荷增加（是平常的 ${ratio.toFixed(2)} 倍）`;
  } else if (ratio < 0.8 && track.chronic > 10) {
    acwrStatus = 'amber';
    acwrLabel = `最近負荷比平常少（是平常的 ${ratio.toFixed(2)} 倍）`;
  }

  return {
    ...pmc,
    acwr: Number(ratio.toFixed(2)),
    acwrSource: autoTrack ? '近 7／28 天，心率加回報' : 'EWMA 7/28 天 sRPE',
    pmcAcwr: pmc.acwr,
    weeklyRampPct: track.weeklyRampPct,
    weekLoad: track.weekSum,
    prevWeekLoad: track.prevWeekSum,
    monotony: track.monotony,
    daysOfData,
    buildingPhase,
    loadUnreadable,
    rpeCoverage: coverage,
    acwrStatus,
    acwrLabel,
    ...(buildingPhase || loadUnreadable ? { tsbStatus: 'pending', tsbLabel: '紀錄還不夠，先不判斷' } : {}),
  };
}
