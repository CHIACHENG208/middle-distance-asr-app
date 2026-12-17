export const RM_PERCENT_ROWS = [
  { pct: 100, rmLabel: '1 RM',     goal: '最大肌力極限' },
  { pct: 95,  rmLabel: '2 RM',     goal: '最大肌力' },
  { pct: 90,  rmLabel: '3–4 RM',   goal: '最大肌力養成' },
  { pct: 87,  rmLabel: '4–5 RM',   goal: '高強度爆發力（高拉／硬舉）' },
  { pct: 85,  rmLabel: '5–6 RM',   goal: '力量—速度轉換' },
  { pct: 80,  rmLabel: '7–8 RM',   goal: '上搏／1/4 蹲主訓練區' },
  { pct: 75,  rmLabel: '9–10 RM',  goal: '基礎肌力與結構適應' },
  { pct: 70,  rmLabel: '11–12 RM', goal: '肌肥大與循環肌力' },
  { pct: 67,  rmLabel: '12–14 RM', goal: '重量接跳躍／慢放' },
  { pct: 60,  rmLabel: '15–18 RM', goal: '快速力量活化／輕負荷補強' },
  { pct: 50,  rmLabel: '20+ RM',   goal: '熱身組／單邊穩定' },
];

export const LIFT_DEFINITIONS = [
  { key: 'powerClean',   legacyKey: 'rmClean',        label: '上搏' },
  { key: 'quarterSquat', legacyKey: 'rmQuarterSquat', label: '1/4 蹲' },
  { key: 'squat',        legacyKey: 'rmSquat',        label: '深蹲' },
  { key: 'deadlift',     legacyKey: 'rmDeadlift',     label: '硬舉' },
  { key: 'benchPress',   legacyKey: 'rmBench',        label: '臥推' },
];

/** 向下相容整合選手 1RM：同時讀取 benchmarks / strength1RM 與既有 rmClean / rmSquat 等欄位 */
export function extractAthleteBenchmarks(athlete) {
  const spec = athlete?.specialtyMetrics || {};
  const bm = spec.benchmarks || {};
  const s1 = spec.strength1RM || {};
  const out = { ...s1, ...bm };
  for (const def of LIFT_DEFINITIONS) {
    const val = Number(bm[def.key] ?? s1[def.key] ?? spec[def.legacyKey] ?? spec[def.key]);
    if (val > 0) out[def.key] = val;
  }
  return out;
}

export function roundToPlate(kg, step = 2.5) {
  const n = Number(kg);
  const s = Number(step) > 0 ? Number(step) : 2.5;
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.round(n / s) * s;
}

/** 換算標準槓鈴（20kg 男槓／15kg 女槓）單邊需掛載之槓片公斤數 */
export function calcPlatePerSide(totalKg, barKg = 20) {
  const total = Number(totalKg);
  const bar = Number(barKg) || 20;
  if (!Number.isFinite(total) || total <= 0) return null;
  if (total < bar) return '低於空槓（改啞鈴／輕槓）';
  const perSide = Math.round(((total - bar) / 2) * 100) / 100;
  return perSide === 0 ? '空槓' : `單邊 ${perSide} kg`;
}

export function estimateOneRm({ weightKg, reps, isOlympicLift = false }) {
  const w = Number(weightKg);
  const r = Math.round(Number(reps));
  if (!(w > 0) || !(r >= 1)) {
    return { valid: false, reason: '請輸入大於 0 的重量與次數' };
  }
  if (isOlympicLift && r > 3) {
    return {
      valid: false,
      blockedOlympic: true,
      reason: '上搏／抓舉等爆發舉重超過 3 下公式不準，請直接輸入動作標準的 1–3 下重量。',
    };
  }
  if (r > 10) {
    return {
      valid: false,
      reason: '超過 10 下偏肌耐力區間，公式誤差過大（建議採用 3–8 下實測反推）。',
    };
  }
  if (r === 1) {
    return { valid: true, wathen: w, epley: w, confidence: 'high', note: '實測 1RM' };
  }
  const wathen = (100 * w) / (48.8 + 53.8 * Math.exp(-0.075 * r));
  const epley = w * (1 + r / 30);
  return {
    valid: true,
    wathen: Math.round(wathen * 10) / 10,
    epley: Math.round(epley * 10) / 10,
    confidence: r <= 6 ? 'high' : 'medium',
    note: r <= 6 ? '最佳精度區間（3–6 RM）' : '參考精度區間（7–10 RM，建議保守取整）',
  };
}

export function buildRmLoadTable(oneRmKg, plateStep = 2.5, barKg = 20) {
  const base = Number(oneRmKg);
  return RM_PERCENT_ROWS.map((row) => {
    const exactKg = base > 0 ? Math.round(base * (row.pct / 100) * 10) / 10 : null;
    const plateKg = base > 0 ? roundToPlate(base * (row.pct / 100), plateStep) : null;
    return {
      ...row,
      exactKg,
      plateKg,
      perSideText: plateKg !== null ? calcPlatePerSide(plateKg, barKg) : '--',
    };
  });
}

/** 課表重訓列換算：未建檔 1RM 時平滑回傳近似 RM 提示，絕不出現 NaN */
export function resolveStrengthLoadLabel(item, athlete, plateStep = 2.5) {
  if (!item) return '自訂強度';
  if (item.loadMode === 'fixed_kg' && Number(item.loadValue) > 0) return `${item.loadValue} kg`;
  if (item.loadMode === 'pct_bw' && Number(item.loadValue) > 0) {
    const weight = Number(athlete?.weightKg);
    return weight > 0 ? `${Math.round((weight * Number(item.loadValue)) / 50) / 2} kg（${item.loadValue}% 體重）` : `${item.loadValue}% 體重`;
  }
  if (item.loadMode === 'rm_rpe' && item.loadValue) return `${item.loadValue} RM`;
  if (item.loadMode === 'flywheel') return `飛輪 ${item.loadValue || 'Med'}`;
  if (item.loadMode === 'bodyweight') return '自體重';

  if (item.loadMode === 'pct_1rm' && Number(item.loadValue) > 0) {
    const pct = Number(item.loadValue);
    const benchmarks = extractAthleteBenchmarks(athlete);
    const oneRm = Number(benchmarks[item.refLift]);
    if (oneRm > 0) {
      const kg = roundToPlate(oneRm * (pct / 100), plateStep);
      return `${pct}% (${kg} kg)`;
    }
    const approx = RM_PERCENT_ROWS.reduce((best, cur) =>
      Math.abs(cur.pct - pct) < Math.abs(best.pct - pct) ? cur : best
    );
    return `${pct}% (約 ${approx.rmLabel})`;
  }
  return item.loadValue ? String(item.loadValue) : '自訂強度';
}
