/**
 * 數位分身（試驗，預設關閉）— 個人化疲勞與適應模型（Banister impulse–response）
 *
 * performance(t) = p0 + k1 × fitness(t) − k2 × fatigue(t)
 *   fitness(t) = Σ load(s) × e^{−(t−s)/τ1}，fatigue(t) = Σ load(s) × e^{−(t−s)/τ2}
 *
 * - τ1、τ2 先固定為 42、7 天（文獻常用值），只擬合 p0、k1、k2（線性最小平方 + ridge 正則化），
 *   在國中隊「每人表現資料很少」的情況下比較穩定。
 * - 表現以「速度（m/s）」表示，由同一項目的比賽或測驗成績換算。
 * - 至少 4 筆表現才擬合；k1 ≤ 0 或 k2 < 0 時標示「模型不合理」，不輸出預測。
 * - 預測附 95% 區間（以殘差標準誤近似）。
 */

export const FF_DEFAULTS = { tauFitness: 42, tauFatigue: 7, ridge: 1e-3, minPerformances: 4 };

const DAY_MS = 86400000;
const toDay = (key) => Math.round(Date.parse(`${String(key).slice(0, 10)}T00:00:00Z`) / DAY_MS);

/** 將 {date: load} 或 [{date, load}] 轉為以「天序號」為鍵的 Map */
function toDailyMap(dailyLoads) {
  const m = new Map();
  const add = (date, load) => {
    const d = toDay(date);
    const v = Number(load);
    if (Number.isFinite(d) && v > 0) m.set(d, (m.get(d) || 0) + v);
  };
  if (Array.isArray(dailyLoads)) dailyLoads.forEach((r) => add(r?.date, r?.load));
  else if (dailyLoads && typeof dailyLoads === 'object') Object.entries(dailyLoads).forEach(([k, v]) => add(k, v));
  return m;
}

/** 在第 day 天（不含當天負荷）的 fitness 與 fatigue */
export function impulseAt(daily, day, opts = FF_DEFAULTS) {
  let fit = 0;
  let fat = 0;
  for (const [d, load] of daily) {
    if (d >= day) continue;
    const lag = day - d;
    fit += load * Math.exp(-lag / opts.tauFitness);
    fat += load * Math.exp(-lag / opts.tauFatigue);
  }
  return { fitness: fit, fatigue: fat };
}

/** 3×3 線性方程組（Gaussian elimination） */
function solve3(A, b) {
  const M = A.map((row, i) => [...row, b[i]]);
  for (let c = 0; c < 3; c += 1) {
    let p = c;
    for (let r = c + 1; r < 3; r += 1) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    if (Math.abs(M[p][c]) < 1e-12) return null;
    [M[c], M[p]] = [M[p], M[c]];
    for (let r = 0; r < 3; r += 1) {
      if (r === c) continue;
      const f = M[r][c] / M[c][c];
      for (let k = c; k < 4; k += 1) M[r][k] -= f * M[c][k];
    }
  }
  return [M[0][3] / M[0][0], M[1][3] / M[1][1], M[2][3] / M[2][2]];
}

/**
 * 擬合個人模型。
 * performances: [{ date, value }]（value 為速度 m/s，越大越好）
 */
export function fitFitnessFatigue(dailyLoads, performances = [], opts = FF_DEFAULTS) {
  const daily = toDailyMap(dailyLoads);
  const perf = (Array.isArray(performances) ? performances : [])
    .filter((p) => p && Number(p.value) > 0 && Number.isFinite(toDay(p.date)))
    .map((p) => ({ day: toDay(p.date), date: String(p.date).slice(0, 10), value: Number(p.value) }));

  if (perf.length < opts.minPerformances) {
    return { ok: false, reason: `表現資料 ${perf.length} 筆，需 ≥ ${opts.minPerformances} 筆才擬合`, n: perf.length };
  }

  // 為了數值穩定，負荷以 100 AU 為單位
  const rows = perf.map((p) => {
    const { fitness, fatigue } = impulseAt(daily, p.day, opts);
    return { x: [1, fitness / 100, -fatigue / 100], y: p.value, ...p };
  });

  const XtX = [0, 1, 2].map((i) => [0, 1, 2].map((j) => rows.reduce((s, r) => s + r.x[i] * r.x[j], 0)));
  const Xty = [0, 1, 2].map((i) => rows.reduce((s, r) => s + r.x[i] * r.y, 0));
  for (let i = 1; i < 3; i += 1) XtX[i][i] += opts.ridge * rows.length; // 不懲罰截距
  const beta = solve3(XtX, Xty);
  if (!beta) return { ok: false, reason: '資料共線，無法擬合（負荷變化不足）', n: perf.length };

  const [p0, k1, k2] = beta;
  const residuals = rows.map((r) => r.y - (beta[0] * r.x[0] + beta[1] * r.x[1] + beta[2] * r.x[2]));
  const dof = Math.max(1, rows.length - 3);
  const se = Math.sqrt(residuals.reduce((s, e) => s + e * e, 0) / dof);
  const plausible = k1 > 0 && k2 >= 0;

  return {
    ok: plausible,
    reason: plausible ? '' : '擬合結果不合理（適應或疲勞係數為負），資料不足以代表此選手',
    n: perf.length,
    p0,
    k1: k1 / 100,
    k2: k2 / 100,
    tauFitness: opts.tauFitness,
    tauFatigue: opts.tauFatigue,
    residualSe: Number(se.toFixed(4)),
    fitted: rows.map((r, i) => ({ date: r.date, observed: r.y, predicted: r.y - residuals[i] })),
  };
}

/**
 * 試算：在既有負荷之外加上一段「計畫負荷」，預測指定日期的表現（附 95% 區間），
 * 並找出計畫期間預測表現最高的一天（可作為減量時機參考）。
 */
export function simulatePlan(model, pastLoads, plannedLoads, { targetDate = null } = {}, opts = FF_DEFAULTS) {
  if (!model?.ok) return { ok: false, reason: model?.reason || '模型未建立' };
  const daily = toDailyMap(pastLoads);
  const planned = toDailyMap(plannedLoads);
  for (const [d, v] of planned) daily.set(d, (daily.get(d) || 0) + v);

  const predict = (day) => {
    const { fitness, fatigue } = impulseAt(daily, day, opts);
    return model.p0 + model.k1 * fitness - model.k2 * fatigue;
  };

  const plannedDays = [...planned.keys()].sort((a, b) => a - b);
  if (!plannedDays.length && !targetDate) return { ok: false, reason: '沒有計畫負荷或目標日期' };
  const startDay = plannedDays[0] ?? toDay(targetDate);
  const endDay = Math.max(plannedDays[plannedDays.length - 1] ?? startDay, targetDate ? toDay(targetDate) : startDay);

  let best = { day: startDay, value: -Infinity };
  const curve = [];
  for (let d = startDay; d <= endDay + 1; d += 1) {
    const v = predict(d);
    curve.push({ date: new Date(d * DAY_MS).toISOString().slice(0, 10), value: v });
    if (v > best.value) best = { day: d, value: v };
  }

  const half = 1.96 * (model.residualSe || 0);
  const target = targetDate ? predict(toDay(targetDate)) : null;
  return {
    ok: true,
    target:
      target == null ? null : { date: String(targetDate).slice(0, 10), value: target, low95: target - half, high95: target + half },
    peak: { date: new Date(best.day * DAY_MS).toISOString().slice(0, 10), value: best.value },
    curve,
  };
}
