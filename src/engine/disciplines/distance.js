import { fmtPaceKm, fmtTime } from '../physiology';

const DISTANCE_MODE_LABELS = {
  MAS: '% MAS',
  ASR: '% ASR',
  MSS: '% MSS',
  RP800: '% 800m 目標配速',
  RP1500: '% 1500m 目標配速',
};

export function computeDistanceSegmentTarget(metrics, segment) {
  const { mas, mss, asr, v800, v1500 } = metrics;
  const { mode, lowPct = 0.8, highPct = 0.85, unitType, unitVal, label, note, exercises } = segment;
  const exerciseList = Array.isArray(exercises) ? exercises : [];

  const resolveSpeed = (pct) => {
    switch (mode) {
      case 'MAS':
        return mas * pct;
      case 'ASR':
        return mas + asr * pct;
      case 'MSS':
        return mss * pct;
      case 'RP800':
        return v800 * pct;
      case 'RP1500':
        return v1500 * pct;
      default:
        return mas * pct;
    }
  };

  // 強制裁切不超過 100% MSS，避免不合理超極速目標秒數
  let vLo = Math.min(resolveSpeed(lowPct), mss);
  let vHi = Math.min(resolveSpeed(highPct), mss);
  if (vLo > vHi) {
    [vLo, vHi] = [vHi, vLo];
  }

  const t200Fast = fmtTime(200.0 / vHi);
  const t200Slow = fmtTime(200.0 / vLo);
  const t400Fast = fmtTime(400.0 / vHi);
  const t400Slow = fmtTime(400.0 / vLo);
  const kmFast = fmtPaceKm(vHi);
  const kmSlow = fmtPaceKm(vLo);

  const pctMasLo = Number(((vLo / mas) * 100).toFixed(1));
  const pctMasHi = Number(((vHi / mas) * 100).toFixed(1));
  const pctAsrLo = Number((((vLo - mas) / asr) * 100).toFixed(1));
  const pctAsrHi = Number((((vHi - mas) / asr) * 100).toFixed(1));
  const pctMssLo = Number(((vLo / mss) * 100).toFixed(1));
  const pctMssHi = Number(((vHi / mss) * 100).toFixed(1));

  let repTargetLabel = '單趟目標';
  let repTarget = '依體感穩定執行';

  if (unitType === 'time' && unitVal > 0) {
    const dLo = Math.round(vLo * unitVal);
    const dHi = Math.round(vHi * unitVal);
    repTargetLabel = unitVal >= 60 ? `${Math.round(unitVal / 60)} 分鐘目標跑距` : `${unitVal} 秒目標跑距`;
    repTarget = dLo === dHi ? `${dLo} m` : `${dLo}–${dHi} m`;
  } else if (unitType === 'dist' && unitVal > 0) {
    const tf = fmtTime(unitVal / vHi);
    const ts = fmtTime(unitVal / vLo);
    repTargetLabel = `單趟 ${unitVal}m 目標秒數`;
    repTarget = tf === ts ? tf : `${tf}–${ts}`;
  } else if (unitType === 'hill') {
    repTargetLabel = '斜坡執行基準';
    repTarget = '6–10% 陡坡全力衝刺 8–10 秒（不看平地秒數）';
  }

  const formulaText =
    lowPct === highPct
      ? `${Math.round(lowPct * 100)}${DISTANCE_MODE_LABELS[mode] || ''}`
      : `${Math.round(lowPct * 100)}–${Math.round(highPct * 100)}${DISTANCE_MODE_LABELS[mode] || ''}`;

  return {
    label,
    note: note || '',
    mode,
    isNonPaceMode: false,
    exercises: exerciseList,
    formulaText,
    vLo,
    vHi,
    t200Fast,
    t200Slow,
    t200Text: t200Fast === t200Slow ? t200Fast : `${t200Fast} – ${t200Slow}`,
    t400Fast,
    t400Slow,
    t400Text: t400Fast === t400Slow ? t400Fast : `${t400Fast} – ${t400Slow}`,
    kmFast,
    kmSlow,
    kmText: kmFast === kmSlow ? kmFast : `${kmFast.replace('/km', '')} – ${kmSlow}`,
    repTargetLabel,
    repTarget,
    pctMasLo,
    pctMasHi,
    pctMasText: pctMasLo === pctMasHi ? `${pctMasLo}% MAS` : `${pctMasLo}–${pctMasHi}% MAS`,
    pctAsrLo,
    pctAsrHi,
    pctAsrText:
      pctAsrHi < 0
        ? '有氧域（低於 MAS）'
        : pctAsrLo === pctAsrHi
          ? `${pctAsrLo}% ASR`
          : `${Math.max(0, pctAsrLo)}–${pctAsrHi}% ASR`,
    pctMssLo,
    pctMssHi,
    unitType,
    unitVal,
  };
}

export const distanceDiscipline = {
  id: 'distance',
  label: '中長跑',
  primaryVolumeUnit: 'km',
  requiresDistanceTargets: true,
  benchmarkFields: [],
  computeSegmentTarget: computeDistanceSegmentTarget,
};
