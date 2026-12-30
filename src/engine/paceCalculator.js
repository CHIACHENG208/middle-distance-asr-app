import { loadTargetFor, loadText } from './core/runLoad';
import { computeAthleteMetrics } from './physiology';
import { cutMinutes, fatigueAdjustReps } from './core/fatigueReduction';
import { NON_PACE_MODES, computeDisciplineSegment } from './disciplines';
import { planTissueAdjustments } from './core/tissueRules';
import { resolvePbMode } from './core/pbIntensity';
import { todayTaipei } from '../utils/taipeiDate';
import { tiredPlanOf } from '../domain/workouts/tiredPlan';

export { NON_PACE_MODES };

/**
 * 依指定公式計算單一課表區段之配速或重訓／增強式／技術負荷目標（委派至 disciplines 外掛）
 */
export function calculateSegment(metrics, segment, athlete = null) {
  return computeDisciplineSegment(metrics, segment, athlete);
}

export function buildStructureText(workout, readiness) {
  const { sets, reps, unitDesc, restText, continuousMins } = workout.structure || {};
  const base = { isAdjusted: false, display: workout.structure?.standardText || '', restText: restText || '', adjustedSets: sets || 1, adjustedReps: reps || 1 };
  if (readiness !== 'fatigued') return { ...base, reductionLabel: readiness === 'good' ? '狀態佳：可瞄準區間偏快端' : '標準量 100%' };

  // 以選手端看到的內容為準
  const adj = fatigueAdjustReps(sets || 1, reps || 1);
  const plan = tiredPlanOf(workout);
  if (plan && !plan.changed) return { ...base, reductionLabel: plan.reductionLabel };
  if (plan?.structure) {
    const { sets: ownSets, reps: ownReps, restText: ownRest } = plan.structure;
    return { ...base, isAdjusted: true, display: plan.display, reductionLabel: plan.reductionLabel, restText: ownRest || '', adjustedSets: ownSets, adjustedReps: ownReps };
  }
  if (plan) return { ...base, isAdjusted: true, display: plan.display, reductionLabel: plan.reductionLabel, adjustedSets: adj.adjustedSets, adjustedReps: adj.adjustedReps };

  // 沒有任何段落的舊課表，只剩組數文字可以算
  if (continuousMins) {
    return { ...base, isAdjusted: true, display: `1 × ${cutMinutes(continuousMins)} 分鐘連續跑（原 ${continuousMins} 分鐘）`, reductionLabel: '偏疲勞自動減量 -25% 時間', adjustedSets: 1, adjustedReps: 1 };
  }
  const { adjustedSets, adjustedReps } = adj;
  return {
    ...base,
    isAdjusted: true,
    display: adjustedSets > 1 ? `${adjustedSets} 組 × (${adjustedReps} × ${unitDesc})` : `${adjustedReps} × ${unitDesc}`,
    reductionLabel: `偏疲勞自動減量 ${adj.reductionLabel}`,
    adjustedSets,
    adjustedReps,
  };
}

/** #11：依部位調整後的組數（取代一律 ×0.75） */
function applyTissueToStructure(workout, structureInfo, tissue) {
  if (!tissue?.hasAdjustment) return structureInfo;
  if (tissue.workoutBlocked) {
    return {
      ...structureInfo,
      isAdjusted: true,
      display: `改替代課表：${tissue.substitute}`,
      reductionLabel: '依部位改替代課表',
    };
  }
  if (tissue.volumeMultiplier >= 1) return { ...structureInfo, tissueNote: tissue.adjustments.map((a) => a.label) };
  const { sets = 1, reps = 1, unitDesc = '', continuousMins } = workout.structure || {};
  const m = tissue.volumeMultiplier;
  if (continuousMins) {
    const mins = Math.max(10, Math.round(continuousMins * m));
    return { ...structureInfo, isAdjusted: true, display: `1 × ${mins} 分鐘連續跑（原 ${continuousMins} 分鐘）`, reductionLabel: `依部位減量 -${Math.round((1 - m) * 100)}%` };
  }
  const total = (sets || 1) * (reps || 1);
  const target = Math.max(1, Math.round(total * m));
  const newSets = sets > 1 ? Math.max(1, Math.round(target / (reps || 1))) : 1;
  const newReps = sets > 1 ? reps : target;
  return {
    ...structureInfo,
    isAdjusted: true,
    display: newSets > 1 ? `${newSets} 組 × (${newReps} × ${unitDesc})` : `${newReps} × ${unitDesc}`,
    reductionLabel: `依部位減量 -${Math.round((1 - m) * 100)}%`,
    adjustedSets: newSets,
    adjustedReps: newReps,
  };
}

const isPace = (seg) => seg && !seg.isNonPaceMode;

/** 只能顯示一段時用哪一段：積木課表取最快的一段，避免拿暖身慢跑當主課 */
function leadSegmentOf(workout, segments) {
  if (workout.schemaVersion !== 2 || !isPace(segments[0])) return segments[0];
  return segments.filter(isPace).reduce((a, b) => ((b.vHi || 0) > (a.vHi || 0) ? b : a));
}

/** 負重跑：不給 PB 換算的秒數，改列重量和用力程度 */
function withLoad(result, seg, athlete) {
  if (seg.noPct) return { ...result, formulaText: seg.mode === 'RM' ? '重量照各動作' : '照各動作', pctMasText: '', repTargetLabel: '執行方式', repTarget: '照每個動作的組數和次數' };
  if (!seg.load) return result;
  const step = { kind: 'fast', ...seg.loadStep, load: seg.load };
  const target = loadTargetFor(step, athlete);
  return { ...result, load: seg.load, isNonPaceMode: true, sprintView: false, isPendingBaseline: false, pendingReason: '', formulaText: loadText(seg.load), pctMasText: '', repTargetLabel: '執行方式', repTarget: target, exercises: [`${seg.loadLabel}：${target}`, ...(seg.exercises || [])] };
}

/** 兩段以上的跑步內容，逐段列出目標；只有一段時回傳空陣列 */
function stepTargetsOf(segments) {
  const pace = segments.filter(isPace);
  if (pace.length < 2) return [];
  return pace.map((s) => ({ label: s.label, formula: s.formulaText, target: s.repTarget, pending: Boolean(s.isPendingBaseline) }));
}

/**
 * context（選填）：{ examWeeks, todayKey, painSites }
 * 選手的 injuryStatus 與 RTP 階段（specialtyMetrics.rtp.stage）直接由 athlete 讀取。
 */
export function calculateWorkoutPrescription(athlete, workout, readiness = 'normal', context = {}) {
  const metrics = computeAthleteMetrics(athlete);
  const tissue = planTissueAdjustments({ ...workout, segments: (workout.segments || []).map((s) => ({ ...s, mode: resolvePbMode(s.mode, athlete) })) }, {
    injuryStatus: athlete?.injuryStatus,
    painSites: context.painSites,
    rtpStage: athlete?.specialtyMetrics?.rtp?.stage,
    examWeeks: context.examWeeks,
    todayKey: context.todayKey || todayTaipei(),
  });
  // 有部位資訊時用部位規則；只有全身疲勞時才用原本的整體減量
  const byTissue = tissue.hasAdjustment && (tissue.workoutBlocked || tissue.volumeMultiplier < 1);
  const structureInfo = byTissue
    ? applyTissueToStructure(workout, buildStructureText(workout, 'normal'), tissue)
    : buildStructureText(workout, readiness);
  // 減量時，動作清單也寫減量後的組數，和選手看到的一樣
  const tiredSegments = readiness === 'fatigued' && !byTissue ? tiredPlanOf(workout)?.segments : null;
  const segments = (tiredSegments || workout.segments || []).map((seg) => withLoad(calculateSegment(metrics, seg, athlete), seg, athlete));

  const isHighRiskWhenFatigued =
    readiness === 'fatigued' &&
    (workout.fatigueRisk === 'high_cns' || workout.fatigueRisk === 'high_lactate');

  let fatigueWarning = null;
  if (isHighRiskWhenFatigued) {
    fatigueWarning =
      workout.fatigueRisk === 'high_cns'
        ? '今天比較累，做全速跑、大重量或跳躍容易拉傷，建議改減量版或輕鬆課。'
        : '今天比較累，跑很痠的課達不到目標，恢復也會更久，建議改閾值減量或恢復跑。';
  } else if (readiness === 'fatigued' && structureInfo.isAdjusted) {
    fatigueWarning = tiredPlanOf(workout)?.allSkipped && !byTissue ? structureInfo.reductionLabel : `已改成減量版（${structureInfo.reductionLabel}）：動作做好就好，不要硬做完原本的組數。`;
  }
  if (tissue.hasAdjustment) {
    const extra = [
      ...tissue.adjustments.map((a) => a.label),
      tissue.speedCapPctMss ? `速度上限 ${tissue.speedCapPctMss}% 極速` : '',
      tissue.surface ? `場地：${tissue.surface}` : '',
    ].filter(Boolean);
    fatigueWarning = [fatigueWarning, ...extra].filter(Boolean).join('\n');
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
    profileTips.push('速度型選手恢復比較慢，全速跑的課至少隔 48–72 小時。');
  }
  if (metrics.effectiveProfile === 'endurance' && workout.goal === 'speed') {
    profileTips.push('耐力型選手整年固定做這份課表，可以提高最高速度和最後衝刺。');
  }
  if ((workout.segments || []).some((s) => s.mode === 'ASR')) {
    profileTips.push('這份課表依每個人的 MAS 和最高速度換算，速度型和耐力型的目標不一樣。');
  }

  const coachTip = [
    workout.cues ? `怎麼做：${workout.cues}` : '',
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
    primarySegment: leadSegmentOf(workout, segments),
    stepTargets: stepTargetsOf(segments),
    structureInfo,
    tissue,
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
