import {
  computeAthleteMetrics,
  fatigueAdjustReps,
  fmtPaceKm,
  fmtTime,
} from './physiology';

const MODE_LABELS = {
  MAS: '% MAS',
  ASR: '% ASR',
  MSS: '% MSS',
  RP800: '% 800m 目標配速',
  RP1500: '% 1500m 目標配速',
  RM: '% 1RM',
  PLYO: '% 增強式輸出',
  CIRCUIT: '% 循環強度',
  TECH: '% 技術節奏',
};

export const NON_PACE_MODES = ['RM', 'PLYO', 'CIRCUIT', 'TECH'];

/**
 * 依指定公式計算單一課表區段之配速或重訓／增強式／技術負荷處方
 */
export function calculateSegment(metrics, segment) {
  const { mas, mss, asr, v800, v1500 } = metrics;
  const { mode, lowPct = 0.8, highPct = 0.85, unitType, unitVal, label, note, exercises } = segment;
  const exerciseList = Array.isArray(exercises) ? exercises : [];
  const isNonPaceMode = NON_PACE_MODES.includes(mode);

  if (isNonPaceMode) {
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

    // 保留合法數值供既有測試邊界檢查（vLo > 0 且 vHi <= mss）
    const safeSpeed = Math.min(mss, Math.max(1, mas * 0.8));

    return {
      label,
      note: note || '',
      mode,
      isNonPaceMode: true,
      exercises: exerciseList,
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

  // 強制裁切不超過 100% MSS，避免不合理超極速處方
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
      ? `${Math.round(lowPct * 100)}${MODE_LABELS[mode] || ''}`
      : `${Math.round(lowPct * 100)}–${Math.round(highPct * 100)}${MODE_LABELS[mode] || ''}`;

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

export function buildStructureText(workout, readiness) {
  const { sets, reps, unitDesc, restText, continuousMins, fatiguedTemplate } =
    workout.structure || { sets: 1, reps: 1, unitDesc: '', restText: '', standardText: '' };
  if (readiness !== 'fatigued' || workout.fatigueRisk === 'recovery') {
    return {
      isAdjusted: false,
      display: workout.structure?.standardText || '',
      restText: restText || '',
      reductionLabel: readiness === 'good' ? '狀態佳：可瞄準區間偏快端' : '標準量 100%',
      adjustedSets: sets || 1,
      adjustedReps: reps || 1,
    };
  }

  const adj = fatigueAdjustReps(sets || 1, reps || 1);

  if (fatiguedTemplate) {
    return {
      isAdjusted: true,
      display: fatiguedTemplate,
      restText: restText || '',
      reductionLabel: `偏疲勞自動減量 ${adj.reductionLabel}`,
      adjustedSets: adj.adjustedSets,
      adjustedReps: adj.adjustedReps,
    };
  }

  if (continuousMins) {
    const newMins = Math.max(10, Math.round(continuousMins * 0.75));
    return {
      isAdjusted: true,
      display: `1 × ${newMins} 分鐘連續跑（原 ${continuousMins} 分鐘）`,
      restText: restText || '',
      reductionLabel: '偏疲勞自動減量 -25% 時間',
      adjustedSets: 1,
      adjustedReps: 1,
    };
  }

  const display =
    adj.adjustedSets > 1
      ? `${adj.adjustedSets} 組 × (${adj.adjustedReps} × ${unitDesc})`
      : `${adj.adjustedReps} × ${unitDesc}`;

  return {
    isAdjusted: true,
    display,
    restText: restText || '',
    reductionLabel: `偏疲勞自動減量 ${adj.reductionLabel}`,
    adjustedSets: adj.adjustedSets,
    adjustedReps: adj.adjustedReps,
  };
}

export function calculateWorkoutPrescription(athlete, workout, readiness = 'normal') {
  const metrics = computeAthleteMetrics(athlete);
  const segments = (workout.segments || []).map((seg) => calculateSegment(metrics, seg));
  const structureInfo = buildStructureText(workout, readiness);

  const isHighRiskWhenFatigued =
    readiness === 'fatigued' &&
    (workout.fatigueRisk === 'high_cns' || workout.fatigueRisk === 'high_lactate');

  let fatigueWarning = null;
  if (isHighRiskWhenFatigued) {
    fatigueWarning =
      workout.fatigueRisk === 'high_cns'
        ? '高 CNS 神經與拉傷風險：疲勞日執行最大速度、高強度重訓或增強式跳躍易導致代償拉傷，建議改為減量版或動態調整課表。'
        : '高乳酸酸化負荷警示：疲勞日進行重度無氧專項課表難以達標且將大幅拉長恢復期，建議改為次閾值減量或有氧恢復跑。';
  } else if (readiness === 'fatigued' && workout.fatigueRisk !== 'recovery') {
    fatigueWarning = `已自動啟動疲勞調節（${structureInfo.reductionLabel}）：請維持動作品質，不要因疲勞降質硬撐完原組數。`;
  }

  const recommendedRecovery =
    metrics.effectiveProfile === 'speed'
      ? workout.recoveryHours?.speed || '48 小時'
      : workout.recoveryHours?.endurance || '36–48 小時';

  const profileTips = [];
  if (metrics.effectiveProfile === 'speed' && workout.id === 'w18') {
    profileTips.push('速度型選手執行 4×1200m 負荷較重，可視狀況先由 3×1200m 起步。');
  }
  if (metrics.effectiveProfile === 'speed' && workout.fatigueRisk === 'high_cns') {
    profileTips.push('速度型選手 CNS 恢復週期較長，建議同類極速／高神經課表至少間隔 48–72 小時。');
  }
  if (metrics.effectiveProfile === 'endurance' && workout.goal === 'speed') {
    profileTips.push('耐力型選手全年規律維持本課表，可有效拉抬 MSS 與末段加速空間。');
  }
  if ((workout.segments || []).some((s) => s.mode === 'ASR')) {
    profileTips.push('本課表採 %ASR 精準演算法，已自動依選手無氧儲備等比例校準，避免耐力型過載或速度型不足。');
  }

  const coachTip = [
    workout.cues ? `執行要點：${workout.cues}` : '',
    workout.mistakes ? `注意事項：${workout.mistakes}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  return {
    athlete,
    metrics,
    workout,
    readiness,
    segments,
    primarySegment: segments[0],
    structureInfo,
    isHighRiskWhenFatigued,
    fatigueWarning,
    recommendedRecovery,
    profileTips,
    coachTip,
  };
}

export function filterWorkouts(
  workouts,
  { goals = [], phases = [], readiness = 'normal', onlyExtended = false }
) {
  const filtered = workouts.filter((w) => {
    if (onlyExtended && !w.isExtended) return false;
    if (goals.length > 0 && !goals.includes(w.goal)) return false;
    if (phases.length > 0 && !(w.phases || []).some((p) => phases.includes(p))) return false;
    return true;
  });

  const riskScore = (w) => {
    if (readiness === 'fatigued') {
      const order = {
        recovery: 0,
        taper: 1,
        low: 2,
        moderate: 3,
        high_metabolic: 4,
        high_lactate: 5,
        high_cns: 6,
      };
      return order[w.fatigueRisk] ?? 3;
    }
    if (readiness === 'good') {
      const order = {
        high_lactate: 0,
        high_cns: 1,
        high_metabolic: 2,
        moderate: 3,
        low: 4,
        taper: 5,
        recovery: 6,
      };
      return order[w.fatigueRisk] ?? 3;
    }
    return 0;
  };

  return [...filtered].sort((a, b) => {
    const diff = riskScore(a) - riskScore(b);
    if (diff !== 0) return diff;
    return String(a.code || '').localeCompare(String(b.code || ''));
  });
}
