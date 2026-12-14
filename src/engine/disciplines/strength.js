/**
 * 肌力與重訓安全演算法引擎 (v3.0)
 * 涵蓋：Wathen e1RM (r_eff <= 10 閘門)、奧舉力竭估算全面封鎖、青少年相對肌力 S_rel 標竿與高箱下落跳安全閘門
 */

const OLYMPIC_LIFT_KEYWORDS = [
  'clean',
  'snatch',
  'jerk',
  'high_pull',
  'high pull',
  '上搏',
  '抓舉',
  '挺舉',
  '高拉',
  '借力推',
];

export function isOlympicLift(liftType = '') {
  const norm = String(liftType || '').trim().toLowerCase();
  return OLYMPIC_LIFT_KEYWORDS.some((kw) => norm.includes(kw));
}

/**
 * Wathen 次最大 1RM 估算（強制 r_eff = reps + RIR <= 10 閘門與奧舉鎖定）
 * e1RM = (100 * W) / (48.8 + 53.8 * exp(-0.075 * r_eff))
 */
export function calcWathenE1rm({
  weightKg,
  reps,
  rir = 0,
  liftType = 'squat',
} = {}) {
  const w = Number(weightKg);
  const r = Number(reps);
  const reserve = Number.isFinite(Number(rir)) && Number(rir) >= 0 ? Number(rir) : 0;

  if (isOlympicLift(liftType)) {
    return {
      valid: false,
      blocked: true,
      blockReason: 'olympic_lift_locked',
      e1rmKg: null,
      rEff: null,
      warning:
        '上搏／抓舉／高拉屬高速技術爆發動作，全面封鎖力竭反推 e1RM 公式；請直接記錄技術完美之 1–3RM 實重。',
    };
  }

  if (!Number.isFinite(w) || w <= 0 || !Number.isFinite(r) || r <= 0) {
    return {
      valid: false,
      blocked: true,
      blockReason: 'invalid_input',
      e1rmKg: null,
      rEff: null,
      warning: '重量與次數必須大於 0。',
    };
  }

  const rEff = Number((r + reserve).toFixed(2));
  if (rEff > 10) {
    return {
      valid: false,
      blocked: true,
      blockReason: 'reff_exceeds_10',
      e1rmKg: null,
      rEff,
      warning: `有效次數 r_eff = ${rEff}（reps ${r} + RIR ${reserve}）超過 10 下可靠上限，已封鎖 Wathen 估算以避免嚴重失真。`,
    };
  }

  const rawE1rm = rEff <= 1 ? w : (100 * w) / (48.8 + 53.8 * Math.exp(-0.075 * rEff));
  const e1rmKg = Number(rawE1rm.toFixed(1));
  const isDeadlift = /deadlift|硬舉/i.test(String(liftType || ''));

  return {
    valid: true,
    blocked: false,
    blockReason: null,
    e1rmKg,
    rEff,
    warning: isDeadlift
      ? '硬舉採用 Wathen 公式估算通常偏保守約 5–10%，排重時可依槓鈴速度微調。'
      : null,
  };
}

/**
 * 青少年相對肌力 (S_rel = e1RM / BW) 評估與 >= 40cm 高箱下落跳安全閘門
 * 注意：1.5x BW 僅作為解鎖高衝擊下落跳 (>= 40cm) 之安全閘門，而非禁止衝刺或低衝擊跳躍
 */
export function evaluateYouthRelativeStrength({
  e1rmKg,
  bodyWeightKg,
  age = 15,
  sex = 'male',
} = {}) {
  const rm = Number(e1rmKg);
  const bw = Number(bodyWeightKg);
  if (!Number.isFinite(rm) || !Number.isFinite(bw) || rm <= 0 || bw <= 0) {
    return {
      sRel: null,
      tier: 'unknown',
      tierLabel: '待補測',
      canUnlockHighDropJump: false,
      note: '請先登錄有效體重與深蹲基準。',
    };
  }

  const sRel = Number((rm / bw).toFixed(2));
  const canUnlockHighDropJump = sRel >= 1.5;

  let tier = 'foundation';
  let tierLabel = '基礎建立期';
  if (sRel >= 1.8) {
    tier = 'elite_youth';
    tierLabel = '高階爆發肌力';
  } else if (sRel >= 1.5) {
    tier = 'high_impact_ready';
    tierLabel = '可解鎖高箱下落跳 (≥40cm)';
  } else if (sRel >= 1.15) {
    tier = 'developing';
    tierLabel = '進階發展期';
  }

  const ageNote =
    Number(age) < 15
      ? '未滿 15 歲優先注重動作控制與無痛全幅深蹲，不強求最大重量。'
      : canUnlockHighDropJump
      ? '相對肌力已達 ≥1.5×BW，可安全解鎖 ≥40cm 高衝擊下落跳（DJ）。'
      : '相對肌力未達 1.5×BW：可正常執行衝刺與中低衝擊增強式跳躍，暫緩 ≥40cm 高箱下落跳。';

  return {
    sRel,
    tier,
    tierLabel,
    sex,
    canUnlockHighDropJump,
    note: ageNote,
  };
}

export const strengthDiscipline = {
  id: 'strength',
  label: '肌力與爆發',
  isOlympicLift,
  calcWathenE1rm,
  evaluateYouthRelativeStrength,
};
