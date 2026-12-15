/**
 * 數位分身（試驗，預設關閉）— MAS 的貝氏連續估計（一維 Kalman 濾波）
 *
 * 想法：
 * - 先驗（prior）：同組／同性別已實測選手的 MAS 分布；人數不足時用寬鬆的先驗並明確標示。
 * - 隨時間漂移：MAS 會隨訓練與發育改變，所以每過一天，不確定性增加一點（random walk）。
 * - 觀測（observation）：
 *   1. 正式測驗：誤差小（預設 SD 0.08 m/s，約 2% CV）。
 *   2. 間歇課表現（閉環）：由「實際配速 ÷ 依 RPE 推得的 %MAS」換算出的隱含 MAS，誤差大（預設 SD 0.30 m/s），
 *      只會慢慢推動估計，不會一兩次就改掉。
 * - 輸出：平均、標準差、95% 區間，以及與目前登錄 MAS 差距是否大到值得建議教練重測或調整。
 *
 * 所有數字皆為試驗參數，需以本隊資料校正後才可啟用。
 */

export const TWIN_DEFAULTS = {
  testSd: 0.08, // m/s，正式測驗觀測誤差
  sessionSd: 0.3, // m/s，間歇課推估觀測誤差
  driftVarPerDay: 0.0004, // (m/s)^2／天，約 30 天累積 0.11 m/s 標準差
  weakPrior: { mean: 4.4, sd: 0.6, source: '寬鬆先驗（同組實測人數不足，僅供建立期使用）' },
  minCohort: 5,
};

const DAY_MS = 86400000;
const toMs = (key) => Date.parse(`${String(key).slice(0, 10)}T00:00:00Z`);

function meanSd(values) {
  const n = values.length;
  const m = values.reduce((a, b) => a + b, 0) / n;
  const v = n > 1 ? values.reduce((a, b) => a + (b - m) ** 2, 0) / (n - 1) : 0;
  return { m, sd: Math.sqrt(v) };
}

/**
 * 由同組已實測選手建立先驗。athletes 需含 masStatus === 'measured' 與 masMs（m/s）。
 */
export function buildCohortPrior(athletes = [], { sex = null, groupId = null } = {}, opts = TWIN_DEFAULTS) {
  const pool = (Array.isArray(athletes) ? athletes : []).filter(
    (a) =>
      a &&
      a.masStatus === 'measured' &&
      Number(a.masMs) > 2.5 &&
      Number(a.masMs) < 7.5 &&
      (!sex || a.sex === sex) &&
      (!groupId || a.groupId === groupId)
  );
  if (pool.length < opts.minCohort) {
    return { ...opts.weakPrior, n: pool.length };
  }
  const { m, sd } = meanSd(pool.map((a) => Number(a.masMs)));
  // 先驗標準差至少 0.3 m/s，避免同組太整齊而讓個人資料推不動
  return { mean: m, sd: Math.max(0.3, sd), n: pool.length, source: `同組 ${pool.length} 位已實測選手` };
}

/**
 * 依 RPE（CR-10）與單趟時間，推估這組間歇大約落在多少 %MAS。
 * 只用於「工作段 2–6 分鐘」的有氧間歇；範圍外回傳 null（不採用）。
 */
export function impliedMasFraction(cr10, repDurationSec) {
  const r = Number(cr10);
  const d = Number(repDurationSec);
  if (!(r >= 3 && r <= 10) || !(d >= 120 && d <= 360)) return null;
  // 線性近似：RPE 5 ≈ 85%、RPE 7 ≈ 93%、RPE 9 ≈ 100% MAS（試驗參數，待本隊校正）
  return Math.min(1.05, Math.max(0.75, 0.85 + (r - 5) * 0.04));
}

/**
 * 把一筆間歇課換成隱含 MAS 觀測；資料不足時回傳 null。
 * session: { date, repDistanceM, repTimeSec, cr10 }
 */
export function sessionToObservation(session, opts = TWIN_DEFAULTS) {
  const dist = Number(session?.repDistanceM);
  const time = Number(session?.repTimeSec);
  if (!(dist > 0 && time > 0) || !session?.date) return null;
  const frac = impliedMasFraction(session.cr10, time);
  if (!frac) return null;
  const speed = dist / time;
  return { date: String(session.date).slice(0, 10), value: speed / frac, sd: opts.sessionSd, kind: 'session' };
}

/**
 * 一維 Kalman：依日期依序吸收觀測。
 * observations: [{ date, value(m/s), sd, kind: 'test' | 'session' }]
 */
export function runMasFilter(prior, observations = [], { asOf = null } = {}, opts = TWIN_DEFAULTS) {
  const obs = (Array.isArray(observations) ? observations : [])
    .filter((o) => o && Number(o.value) > 0 && Number(o.sd) > 0 && Number.isFinite(toMs(o.date)))
    .sort((a, b) => String(a.date).localeCompare(String(b.date)));

  let mean = Number(prior?.mean);
  let variance = Number(prior?.sd) ** 2;
  let lastMs = obs.length ? toMs(obs[0].date) : null;
  const trace = [];

  for (const o of obs) {
    const t = toMs(o.date);
    if (lastMs != null && t > lastMs) variance += ((t - lastMs) / DAY_MS) * opts.driftVarPerDay;
    lastMs = t;
    const r = Number(o.sd) ** 2;
    // 間歇課觀測若與目前估計差距超過 3 個標準差，多半是 RPE 填錯或課表不符，不採用
    const innovationSd = Math.sqrt(variance + r);
    if (o.kind === 'session' && Math.abs(Number(o.value) - mean) > 3 * innovationSd) {
      trace.push({ date: o.date, kind: o.kind, observed: o.value, mean, sd: Math.sqrt(variance), gain: 0, rejected: true });
      continue;
    }
    const gain = variance / (variance + r);
    mean = mean + gain * (Number(o.value) - mean);
    variance = (1 - gain) * variance;
    trace.push({ date: o.date, kind: o.kind, observed: o.value, mean, sd: Math.sqrt(variance), gain });
  }

  if (asOf && lastMs != null) {
    const end = toMs(asOf);
    if (Number.isFinite(end) && end > lastMs) variance += ((end - lastMs) / DAY_MS) * opts.driftVarPerDay;
  }

  const sd = Math.sqrt(variance);
  return {
    mean: Number(mean.toFixed(3)),
    sd: Number(sd.toFixed(3)),
    low95: Number((mean - 1.96 * sd).toFixed(3)),
    high95: Number((mean + 1.96 * sd).toFixed(3)),
    priorSource: prior?.source || '',
    observationCount: obs.length,
    testCount: obs.filter((o) => o.kind === 'test').length,
    sessionCount: obs.filter((o) => o.kind === 'session').length,
    rejectedCount: trace.filter((t) => t.rejected).length,
    trace,
  };
}

/**
 * 閉環建議：估計值與目前登錄 MAS 差距超過 2 個標準差且 ≥ 2% 時，建議教練重測或調整（不自動套用）。
 */
export function suggestMasAdjustment(estimate, registeredMas) {
  const reg = Number(registeredMas);
  if (!(reg > 0) || !(estimate?.sd > 0)) return { suggest: false, reason: '尚無登錄 MAS 或估計不足' };
  const diff = estimate.mean - reg;
  const pct = (diff / reg) * 100;
  const significant = Math.abs(diff) > 2 * estimate.sd && Math.abs(pct) >= 2;
  return {
    suggest: significant,
    diffMs: Number(diff.toFixed(3)),
    diffPct: Number(pct.toFixed(1)),
    direction: diff > 0 ? 'up' : 'down',
    reason: significant
      ? `近期表現推估 MAS ${pct > 0 ? '高' : '低'}於登錄值 ${Math.abs(pct).toFixed(1)}%，建議安排重測或調整處方`
      : '差距在估計誤差內，維持現有 MAS',
  };
}
