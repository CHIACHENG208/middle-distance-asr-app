/**
 * 三層決策覆寫協調器 (v3.0 Readiness Orchestrator)
 * Tier 1: 五大局部骨骼／生長板紅旗（最高覆寫權，凌駕於 0–100 準備度總分）
 * Tier 2: PHV / 高速生長期週期保護（跳躍上限 × 0.75）
 * Tier 3: CMJ 3 跳平均 / 10-5 RJT 神經快篩 + Hooper 背離矩陣 + 0–100 準備度 (<60 警示)
 */
import {
  calcGrowthVelocity,
  calcHooperAndDivergence,
  calcMooreMaturityOffset,
  evaluateLocalRedFlags,
} from './youthSafety';

export function orchestrateReadiness({
  baseReadinessScore = 80,
  redflags = {},
  growth = null,
  maturity = null,
  cmjDropPct = null,
  rjtDropPct = null,
  rjtMdcExceeded = false,
  hooperInput = null,
  threeTrackEwma = null,
} = {}) {
  const score = Math.max(0, Math.min(100, Math.round(Number(baseReadinessScore) || 0)));

  // Tier 1: 五大局部紅旗（最高覆寫）
  const localRedFlags = evaluateLocalRedFlags(redflags);

  // Tier 2: 青少年生長與 PHV 保護
  const gvEval = growth ? calcGrowthVelocity(growth) : { valid: false, isHighGrowth: false, plyoCapMultiplier: 1.0 };
  const moEval = maturity ? calcMooreMaturityOffset(maturity) : { valid: false, isCircaPhv: false, plyoCapMultiplier: 1.0 };
  const plyoCapMultiplier = gvEval.isHighGrowth || moEval.isCircaPhv ? 0.75 : 1.0;

  // Tier 3: CMJ 3 跳平均 / 10-5 RJT / Hooper 背離矩陣
  const hooperMatrix = hooperInput
    ? calcHooperAndDivergence({ ...hooperInput, cmjDropPct, rjtDropPct, rjtMdcExceeded })
    : null;

  const cmjDrop = Number.isFinite(Number(cmjDropPct)) ? Number(cmjDropPct) : null;
  const rjtDrop = Number.isFinite(Number(rjtDropPct)) ? Number(rjtDropPct) : null;
  const cnsRed =
    (cmjDrop != null && cmjDrop > 5.0) ||
    (rjtDrop != null && rjtDrop > 8.0 && Boolean(rjtMdcExceeded));
  const cnsYellow = !cnsRed && cmjDrop != null && cmjDrop >= 3.0;

  let triageLevel = 'green';
  let overrideAction = 'PROCEED_NORMAL';
  let recommendedVolumeMultiplier = 1.0;
  let suggestedReadiness = 'normal';
  const reasons = [];

  if (localRedFlags.hasHardOverride) {
    // 第一層硬覆寫：即便準備度 85 分仍強制停衝擊並轉介
    triageLevel = 'red';
    overrideAction = 'STOP_IMPACT_AND_REFER';
    recommendedVolumeMultiplier = 0;
    suggestedReadiness = 'fatigued';
    reasons.push(...localRedFlags.hardTriggers);
    reasons.push(localRedFlags.medicalDisclaimer);
  } else if (cnsRed) {
    triageLevel = 'red';
    overrideAction = 'SWITCH_LOW_CNS';
    recommendedVolumeMultiplier = 0.5;
    suggestedReadiness = 'fatigued';
    reasons.push(
      cmjDrop != null && cmjDrop > 5.0
        ? `CMJ 3 跳平均下降 ${cmjDrop.toFixed(1)}%（>5% 紅線），強制切換 Low-CNS 課表。`
        : `10/5 RJT 下降 ${rjtDrop.toFixed(1)}%（>8% 且超 MDC），強制切換 Low-CNS 課表。`
    );
  } else if (score < 60) {
    triageLevel = 'red';
    overrideAction = 'REDUCE_OR_RECOVER';
    recommendedVolumeMultiplier = 0.7;
    suggestedReadiness = 'fatigued';
    reasons.push(`綜合準備度 ${score}/100 低於 60 分警戒線，建議降量 20–30% 或改為恢復日。`);
  } else if (cnsYellow || localRedFlags.triageLevel === 'yellow' || threeTrackEwma?.pvl?.status === 'red' || threeTrackEwma?.sel?.status === 'red') {
    triageLevel = 'yellow';
    overrideAction = 'REDUCE_VOL_20_30';
    recommendedVolumeMultiplier = 0.75;
    suggestedReadiness = 'fatigued';
    if (cnsYellow) reasons.push(`CMJ 3 跳平均下降 ${cmjDrop.toFixed(1)}%（3–5% 黃燈），主課表降量 20–30%。`);
    reasons.push(...localRedFlags.yellowTriggers);
  }

  if (plyoCapMultiplier < 1.0) {
    if (gvEval.warning) reasons.push(gvEval.warning);
    if (moEval.warning) reasons.push(moEval.warning);
  }
  if (hooperMatrix && hooperMatrix.matrixCode !== 'concordant_ready') {
    reasons.push(`${hooperMatrix.matrixLabel}：${hooperMatrix.guidance}`);
  }

  return {
    baseReadinessScore: score,
    triageLevel,
    isHardOverride: localRedFlags.hasHardOverride,
    overrideAction,
    suggestedReadiness,
    recommendedVolumeMultiplier,
    plyoCapMultiplier,
    localRedFlags,
    growthVelocity: gvEval,
    maturityOffset: moEval,
    hooperMatrix,
    reasons,
  };
}
