import { fmtPaceKm, fmtTime } from '../physiology';
import { BASELINE_NAMES, PENDING_LABEL, isUsableSpeed } from '../core/baselineStatus';
import { intensityUnit, isPbMode, resolvePbMode, resolvePbSpeed } from '../core/pbIntensity';
import { isStartDominated } from '../core/sessionInsight';

const DISTANCE_MODE_LABELS = {
  MAS: '% MAS',
  ASR: '% ASR',
  MSS: '% MSS',
  RP800: '% 800m 目標配速',
  RP1500: '% 1500m 目標配速',
};

// S6：每種配速模式需要的基準；缺任何一項就不產生配速
const MODE_REQUIREMENTS = {
  MAS: ['mas'],
  ASR: ['mas', 'mss'],
  MSS: ['mss'],
  RP800: ['v800'],
  RP1500: ['v1500'],
};

export function missingBaselinesFor(metrics, mode) {
  const needs = MODE_REQUIREMENTS[mode] || ['mas'];
  return needs.filter((key) => !isUsableSpeed(metrics?.[key]));
}

function formulaTextOf(mode, lowPct, highPct, athlete = null) {
  const unit = isPbMode(mode) ? intensityUnit(mode, athlete) : DISTANCE_MODE_LABELS[mode] || '';
  return lowPct === highPct
    ? `${Math.round(lowPct * 100)}${unit}`
    : `${Math.round(lowPct * 100)}–${Math.round(highPct * 100)}${unit}`;
}

/** 基準未測或需重測時的區段：所有配速欄位顯示待測，數值為 null */
function buildPendingPaceSegment(metrics, segment, missing, { athlete = null, pbReason = '' } = {}) {
  const { mode, lowPct = 0.8, highPct = 0.85, unitType, unitVal, label, note, exercises } = segment;
  const conflict = !pbReason && metrics?.baselineConflict;
  const status = pbReason ? '缺 PB' : conflict ? metrics.pendingLabel : PENDING_LABEL;
  const reason = pbReason || (conflict
    ? `${status}：MSS 低於或等於 MAS`
    : `${status}：${missing.map((k) => BASELINE_NAMES[k] || k).join('、')}`);
  return {
    label,
    note: note || '',
    mode,
    isNonPaceMode: false,
    isPendingBaseline: true,
    pendingReason: reason,
    exercises: Array.isArray(exercises) ? exercises : [],
    formulaText: formulaTextOf(mode, lowPct, highPct, athlete),
    vLo: null,
    vHi: null,
    t200Fast: status,
    t200Slow: status,
    t200Text: status,
    t400Fast: status,
    t400Slow: status,
    t400Text: status,
    kmFast: status,
    kmSlow: status,
    kmText: status,
    repTargetLabel: '配速',
    repTarget: reason,
    pctMasLo: null,
    pctMasHi: null,
    pctMasText: status,
    pctAsrLo: null,
    pctAsrHi: null,
    pctAsrText: status,
    pctMssLo: null,
    pctMssHi: null,
    unitType,
    unitVal,
  };
}

/** 上限到 100% 才叫全力；90–95% 這類照實寫範圍，不然學生會跑太快 */
const isAllOut = (lowPct, highPct) => highPct >= 0.995 && lowPct >= 0.95;
const effortRange = (lowPct, highPct) => {
  const lo = Math.round(lowPct * 100);
  const hi = Math.round(highPct * 100);
  return lo === hi ? `${hi}% 力跑` : `${lo}–${hi}% 力跑`;
};

/** 上坡不看平地秒數，只寫這一趟跑多久、用多少力；坡度由課表的提醒決定，這裡不寫死 */
function hillTarget({ unitVal, hillUnit = 'time', lowPct = 0.9, highPct = 0.98 }) {
  const size = Number(unitVal) > 0 ? `${unitVal}${hillUnit === 'dist' ? 'm' : ' 秒'}` : '';
  const effort = highPct >= 0.9 ? '用力衝' : `${Math.round(lowPct * 100)}–${Math.round(highPct * 100)}% 力`;
  return { repTargetLabel: '上坡怎麼跑', repTarget: `上坡${size ? ` ${size}` : ''}${effort}，不看平地秒數` };
}

const pctOrNull = (v) => (Number.isFinite(v) ? Number(v.toFixed(1)) : null);

export function computeDistanceSegmentTarget(metrics, segment, athlete = null) {
  const pb = isPbMode(segment?.mode) ? resolvePbSpeed(segment.mode, athlete) : null;
  if (pb && pb.v === null) {
    return buildPendingPaceSegment(metrics, segment, [], { athlete, pbReason: pb.reason });
  }
  const missing = pb ? [] : missingBaselinesFor(metrics, segment?.mode);
  if (missing.length > 0) {
    const pending = buildPendingPaceSegment(metrics, segment, missing);
    return segment.unitType === 'hill' ? { ...pending, ...hillTarget(segment) } : pending;
  }

  const { mas, mss, asr, v800, v1500 } = metrics;
  const { mode, lowPct = 0.8, highPct = 0.85, unitType, unitVal, label, note, exercises } = segment;
  const exerciseList = Array.isArray(exercises) ? exercises : [];

  const resolveSpeed = (pct) => {
    if (pb) return pb.v * pct;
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

  // 強制裁切不超過 100% MSS，避免不合理超極速目標秒數（MSS 未測時不裁切）
  // PB 是實際跑出來的速度，不用 MSS 測驗值裁切
  const speedCap = !pb && isUsableSpeed(mss) ? mss : Infinity;
  let vLo = Math.min(resolveSpeed(lowPct), speedCap);
  let vHi = Math.min(resolveSpeed(highPct), speedCap);
  if (vLo > vHi) {
    [vLo, vHi] = [vHi, vLo];
  }

  const t200Fast = fmtTime(200.0 / vHi);
  const t200Slow = fmtTime(200.0 / vLo);
  const t400Fast = fmtTime(400.0 / vHi);
  const t400Slow = fmtTime(400.0 / vLo);
  const kmFast = fmtPaceKm(vHi);
  const kmSlow = fmtPaceKm(vLo);

  // 只測了其中一項基準時，另一項的百分比為 null
  const pctMasLo = pctOrNull((vLo / mas) * 100);
  const pctMasHi = pctOrNull((vHi / mas) * 100);
  const pctAsrLo = pctOrNull(((vLo - mas) / asr) * 100);
  const pctAsrHi = pctOrNull(((vHi - mas) / asr) * 100);
  const pctMssLo = pctOrNull((vLo / mss) * 100);
  const pctMssHi = pctOrNull((vHi / mss) * 100);

  let repTargetLabel = '單趟目標';
  let repTarget = '照感覺穩定跑';

  if (unitType === 'time' && unitVal > 0) {
    const dLo = Math.round(vLo * unitVal);
    const dHi = Math.round(vHi * unitVal);
    repTargetLabel = unitVal >= 60 ? `${Math.round(unitVal / 60)} 分鐘目標跑距` : `${unitVal} 秒目標跑距`;
    repTarget = dLo === dHi ? `${dLo} m` : `${dLo}–${dHi} m`;
  } else if (pb && unitType === 'dist' && isStartDominated(resolvePbMode(mode, athlete), unitVal)) {
    // 80m 以內起跑加速佔比大，用 100m 平均速度換算會比實際能跑的快，所以不給秒數
    return {
      ...buildPendingPaceSegment(metrics, segment, [], { athlete }),
      isPendingBaseline: false,
      pendingReason: '',
      vLo,
      vHi,
      pctMasText: `PB ${pb.markText}`,
      pctAsrText: '含起跑加速，不換算秒數',
      repTargetLabel: '執行方式',
      repTarget: isAllOut(lowPct, highPct) ? '全力跑' : effortRange(lowPct, highPct),
      sprintView: true,
      effortOnly: true,
      speedMsText: lowPct >= 0.95 ? '比當天最快慢 3% 就停' : '動作放鬆，不計秒',
      ...Object.fromEntries(['t200Fast', 't200Slow', 't200Text', 't400Fast', 't400Slow', 't400Text', 'kmFast', 'kmSlow', 'kmText'].map((k) => [k, '--'])),
    };
  } else if (unitType === 'dist' && unitVal > 0) {
    const tf = fmtTime(unitVal / vHi);
    const ts = fmtTime(unitVal / vLo);
    repTargetLabel = `單趟 ${unitVal}m 目標秒數`;
    repTarget = tf === ts ? tf : `${tf}–${ts}`;
  } else if (unitType === 'hill') {
    ({ repTargetLabel, repTarget } = hillTarget(segment));
  }

  const formulaText = formulaTextOf(mode, lowPct, highPct, athlete);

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
    // PB 模式改顯示所依據的成績，讓教練和選手知道秒數從哪裡來
    pctMasText: pb
      ? `PB ${pb.markText}`
      : pctMasLo === null || pctMasHi === null
        ? `MAS ${PENDING_LABEL}`
        : pctMasLo === pctMasHi
          ? `${pctMasLo}% MAS`
          : `${pctMasLo}–${pctMasHi}% MAS`,
    pctAsrLo,
    pctAsrHi,
    pctAsrText:
      pctAsrLo === null || pctAsrHi === null
        ? `ASR ${PENDING_LABEL}`
        : pctAsrHi < 0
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
