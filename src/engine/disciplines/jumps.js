/**
 * 跳部專項外掛模組 (v3.0)
 * 整合課表配重換算與 My Jump / 跳遠 / 三級跳 / 跳高演算法介面
 */
import { compute1RmTargetsForAthlete } from '../../utils/weeklySheetsEngine';
import {
  calcBoscoPower,
  calcDalleauLegStiffness,
  calcDropJumpRsi,
  calcEur,
  calcHighJumpEfficiency,
  calcJumpHeightFromFlight,
  calcLongJumpEfficiency,
  calcLsiAndDirectionalAsym,
  calcRjt10_5,
  calcRsiModBishop,
  calcTakeoffVelocity,
  calcTripleJumpEfficiency,
  calcVerticalFV,
} from './jumpsMath';

export {
  calcBoscoPower,
  calcDalleauLegStiffness,
  calcDropJumpRsi,
  calcEur,
  calcHighJumpEfficiency,
  calcJumpHeightFromFlight,
  calcLongJumpEfficiency,
  calcLsiAndDirectionalAsym,
  calcRjt10_5,
  calcRsiModBishop,
  calcTakeoffVelocity,
  calcTripleJumpEfficiency,
  calcVerticalFV,
};

export const JUMPS_BENCHMARK_FIELDS = [
  { key: 'approachMss', label: '助跑最後 10m 速度 V10 (m/s，240fps)', type: 'number', step: '0.1', placeholder: '如 8.9' },
  { key: 'rsi', label: 'DJ / 10-5 RJT RSI (m/s)', type: 'number', step: '0.1', placeholder: '如 2.4' },
  { key: 'cmjAvgCm', label: 'CMJ 3 跳平均 (cm，240fps)', type: 'number', step: '0.5', placeholder: '如 44.5' },
  { key: 'rmSquat', label: '深蹲 1RM (kg)', type: 'number', step: '2.5', placeholder: '如 110' },
  { key: 'rmClean', label: '上搏 1–3RM 實重 (kg，禁用力竭反推)', type: 'number', step: '2.5', placeholder: '如 70' },
  { key: 'rmDeadlift', label: '硬舉 1RM (kg)', type: 'number', step: '2.5', placeholder: '如 130' },
  { key: 'rmBench', label: '臥推 1RM (kg)', type: 'number', step: '2.5', placeholder: '選填' },
];

export function computeNonPaceSegmentTarget(metrics, segment, athlete = null) {
  const { mas, mss } = metrics;
  const { mode, lowPct = 0.8, highPct = 0.85, unitType, unitVal, label, note, exercises } = segment;
  const exerciseList = Array.isArray(exercises) ? exercises : [];

  const loInt = Math.round(lowPct * 100);
  const hiInt = Math.round(highPct * 100);
  const pctRange = loInt === hiInt ? `${loInt}%` : `${loInt}–${hiInt}%`;

  let formulaText = `${pctRange} 強度`;
  let pctMasText = '專項肌力／技術';
  if (mode === 'RM') {
    formulaText = `${pctRange} 1RM`;
    pctMasText = '重量／爆發力';
  } else if (mode === 'PLYO') {
    formulaText = `增強式 (${pctRange})`;
    pctMasText = 'SSC 彈性剛性';
  } else if (mode === 'CIRCUIT') {
    formulaText = unitType === 'sec' ? `${unitVal || 30}s 循環` : `肌力循環 (${pctRange})`;
    pctMasText = '循環／核心穩定';
  } else if (mode === 'TECH') {
    formulaText = `專項技術 (${pctRange})`;
    pctMasText = '動作控制／步點';
  }

  let repTargetLabel = '執行組次';
  let repTarget = '依動作清單執行';
  if (unitType === 'reps' && unitVal > 0) {
    repTargetLabel = '單組基準次數';
    repTarget = `${unitVal} 下 / 趟`;
  } else if ((unitType === 'sec' || unitType === 'time') && unitVal > 0) {
    repTargetLabel = '單站／單組時間';
    repTarget = `${unitVal} 秒`;
  } else if (unitType === 'dist' && unitVal > 0) {
    repTargetLabel = '單趟執行距離';
    repTarget = `${unitVal} m`;
  }

  const rmTargets = mode === 'RM' && athlete ? compute1RmTargetsForAthlete(athlete, segment) : [];
  if (rmTargets.length > 0) {
    repTargetLabel = '個人 1RM 參考目標';
    repTarget = rmTargets.map((t) => `${t.label.split(' ')[0]} ${t.targetText}`).join(' · ');
  }

  const safeSpeed = Math.min(mss, Math.max(1, mas * 0.8));

  return {
    label,
    note: note || '',
    mode,
    isNonPaceMode: true,
    exercises: exerciseList,
    rmTargets,
    formulaText,
    vLo: safeSpeed,
    vHi: safeSpeed,
    t200Fast: '--',
    t200Slow: '--',
    t200Text: '--',
    t400Fast: '--',
    t400Slow: '--',
    t400Text: repTarget,
    kmFast: '--',
    kmSlow: '--',
    kmText: pctMasText,
    repTargetLabel,
    repTarget,
    pctMasLo: 0,
    pctMasHi: 0,
    pctMasText,
    pctAsrLo: 0,
    pctAsrHi: 0,
    pctAsrText: pctMasText,
    pctMssLo: loInt,
    pctMssHi: hiInt,
    unitType,
    unitVal,
  };
}

export const jumpsDiscipline = {
  id: 'jumps',
  label: '跳部',
  primaryVolumeUnit: '組/跳次',
  requiresDistanceTargets: false,
  benchmarkFields: JUMPS_BENCHMARK_FIELDS,
  computeSegmentTarget: computeNonPaceSegmentTarget,
  calcVerticalFV,
  calcDropJumpRsi,
  calcRjt10_5,
  calcRsiModBishop,
  calcDalleauLegStiffness,
  calcBoscoPower,
  calcEur,
  calcLsiAndDirectionalAsym,
  calcLongJumpEfficiency,
  calcTripleJumpEfficiency,
  calcHighJumpEfficiency,
};
