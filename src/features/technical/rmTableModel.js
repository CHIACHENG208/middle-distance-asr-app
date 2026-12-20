import { CSCS_GOALS } from '../../engine/core/cscsRules';

// %1RM 與最多能做幾下的常用對照（NSCA 教材常見的表；尚未逐列和課本核對，個人差異大，只當起點）
const PCT_TO_REPS = [
  [100, '1'], [95, '2'], [93, '3'], [90, '4'], [87, '5'], [85, '6'], [83, '7'],
  [80, '8'], [77, '9'], [75, '10'], [70, '11'], [67, '12'], [65, '15'], [60, '15 以上'], [50, '熱身組'],
];

/** 這個百分比落在哪些訓練目標（CSCS 目標表，可能同時屬於好幾個） */
export function goalsForPct(pct) {
  const p = Number(pct);
  return Object.values(CSCS_GOALS)
    .filter((g) => (g.pct[0] === 0 ? p > 50 && p <= g.pct[1] : p >= g.pct[0] && p <= g.pct[1]))
    .map((g) => g.label);
}

export const RM_PERCENT_ROWS = PCT_TO_REPS.map(([pct, reps]) => ({
  pct,
  rmLabel: reps === '熱身組' ? '—' : reps === '15 以上' ? '15 下以上' : `${reps} 下`,
  goal: reps === '熱身組' ? '熱身組' : goalsForPct(pct).join('、') || '—',
}));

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
    const approx = RM_PERCENT_ROWS.filter((r) => r.rmLabel !== '—').reduce((best, cur) =>
      Math.abs(cur.pct - pct) < Math.abs(best.pct - pct) ? cur : best
    );
    return pct < 60 ? `${pct}%（輕重量）` : `${pct}% (約 ${approx.rmLabel})`;
  }
  return item.loadValue ? String(item.loadValue) : '自訂強度';
}
