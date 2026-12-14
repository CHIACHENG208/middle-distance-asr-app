/**
 * 器材精度驗證、手計轉電計校準與雜訊過濾核心引擎 (v3.0)
 * 強制把關 My Jump 240fps 硬地條件、30m 飛躍反偏差法則與 CV/MDC95/SWC 統計門檻
 */

export const TIMING_SOURCES = [
  { id: 'FAT', label: '光電閘 / 全自動電計 (FAT)', short: '電計 FAT', reliability: 'high' },
  { id: 'VIDEO_240', label: '240fps 高速攝影', short: '240fps 攝影', reliability: 'high' },
  { id: 'HAND_RAW', label: '手持碼錶（未校正）', short: '手持碼錶', reliability: 'low' },
];

/**
 * 驗證 My Jump 拍攝與場地精度閘門
 * 僅允許 >= 240 fps、硬地 (hard)、非 ai_60hz 模式寫入 60 天個人基線
 */
export function validateMyJumpEquipment({ fps = 240, surface = 'hard', mode = 'manual_240' } = {}) {
  const numFps = Number(fps);
  const normSurface = String(surface || '').toLowerCase();
  const normMode = String(mode || '').toLowerCase();
  const reasons = [];

  if (!Number.isFinite(numFps) || numFps < 240) {
    reasons.push(`影格率不足（${Number.isFinite(numFps) ? numFps : 0} fps < 240 fps），易高估跳躍高度 1.4–6.9 cm。`);
  }
  if (normSurface !== 'hard') {
    reasons.push(`非硬地測試面（${surface || '未標記'}），沙地或軟墊會嚴重扭曲騰空與觸地時間。`);
  }
  if (normMode === 'ai_60hz' || normMode === '60hz_ai') {
    reasons.push('My Jump 60Hz AI 模式具系統性高估誤差，禁止納入個人 60 天基線。');
  }

  const valid = reasons.length === 0;
  return {
    valid,
    allowBaseline: valid,
    fps: Number.isFinite(numFps) ? numFps : 0,
    surface: normSurface || 'unknown',
    mode: normMode || 'unknown',
    reasons,
  };
}

/**
 * 手持碼錶轉全自動電計 (FAT) 實證校準器
 * - FLY（飛躍跑）：10–20m 封鎖；30m 嚴禁加計 +0.20/+0.24s（反偏慢 -1.6%～-2.5%），標記 5.2% MDC95 警示
 * - STATIC（靜止起跑）：10–20m 封鎖；30m 標記低信度；50–300m 進位至 0.1s 後 +0.24s；400m +0.14s
 */
export function convertToFat({
  rawSec,
  distanceM = 30,
  startType = 'STATIC',
  timingSource = 'HAND_RAW',
} = {}) {
  const sec = Number(rawSec);
  const dist = Number(distanceM);
  const start = String(startType || 'STATIC').toUpperCase();
  const source = String(timingSource || 'HAND_RAW').toUpperCase();

  if (!Number.isFinite(sec) || sec <= 0) {
    return {
      valid: false,
      blocked: true,
      fatSec: null,
      rawSec: null,
      appliedOffset: 0,
      reliability: 'invalid',
      mdc95Pct: null,
      warning: '秒數必須大於 0。',
    };
  }

  if (source === 'FAT' || source === 'VIDEO_240') {
    return {
      valid: true,
      blocked: false,
      fatSec: Number(sec.toFixed(3)),
      rawSec: sec,
      appliedOffset: 0,
      reliability: 'high',
      mdc95Pct: source === 'FAT' ? 1.0 : 1.5,
      warning: null,
    };
  }

  // 以下為 HAND_RAW 手持碼錶分支
  if (Number.isFinite(dist) && dist <= 20) {
    return {
      valid: false,
      blocked: true,
      fatSec: null,
      rawSec: sec,
      appliedOffset: 0,
      reliability: 'blocked',
      mdc95Pct: null,
      warning: `${dist}m 短距（10–20m）嚴禁使用手持碼錶，誤差大於實際訓練變化；請改用 240fps 攝影或光電閘。`,
    };
  }

  if (start === 'FLY') {
    return {
      valid: true,
      blocked: false,
      fatSec: Number(sec.toFixed(3)),
      rawSec: sec,
      appliedOffset: 0,
      reliability: 'low',
      mdc95Pct: 5.2,
      warning:
        '30m 飛躍跑手持碼錶因預判按錶反而偏慢（-1.6%～-2.5%），已移除 +0.20/+0.24s 校正並標記 5.2% MDC95 誤差警示。',
    };
  }

  // STATIC 靜止起跑：先無條件進位至 0.1 秒
  const roundedTenth = Math.ceil(sec * 10 - 1e-9) / 10;
  const offset = dist >= 400 ? 0.14 : 0.24;
  const fatSec = Number((roundedTenth + offset).toFixed(2));
  const isLowReliability = dist < 50;

  return {
    valid: true,
    blocked: false,
    fatSec,
    rawSec: sec,
    roundedTenth: Number(roundedTenth.toFixed(1)),
    appliedOffset: offset,
    reliability: isLowReliability ? 'low' : 'moderate',
    mdc95Pct: isLowReliability ? 5.2 : 2.5,
    warning: isLowReliability
      ? '30m 靜止起跑手持碼錶信度偏低，已進位至 0.1s 後 +0.24s，建議改用 240fps 攝影確認。'
      : null,
  };
}

/**
 * 計算樣本變異係數 (CV%)、最小可偵測變化 (MDC95) 與最小實質變化 (SWC)
 */
export function computeNoiseStats(samples = [], { icc = 0.9 } = {}) {
  const nums = (Array.isArray(samples) ? samples : [])
    .map(Number)
    .filter((v) => Number.isFinite(v) && v > 0);
  if (nums.length === 0) {
    return { n: 0, mean: 0, sd: 0, cvPct: 0, sem: 0, mdc95: 0, swc: 0 };
  }
  const n = nums.length;
  const mean = nums.reduce((s, v) => s + v, 0) / n;
  const variance = n > 1 ? nums.reduce((s, v) => s + (v - mean) ** 2, 0) / (n - 1) : 0;
  const sd = Math.sqrt(variance);
  const cvPct = mean > 0 ? (sd / mean) * 100 : 0;
  const sem = sd * Math.sqrt(Math.max(0, 1 - icc));
  const mdc95 = 1.96 * Math.SQRT2 * sem;
  const swc = 0.2 * sd;

  return {
    n,
    mean: Number(mean.toFixed(4)),
    sd: Number(sd.toFixed(4)),
    cvPct: Number(cvPct.toFixed(2)),
    sem: Number(sem.toFixed(4)),
    mdc95: Number(mdc95.toFixed(4)),
    swc: Number(swc.toFixed(4)),
  };
}

/**
 * 以 MDC95 / SWC / CV% 過濾單次測試雜訊，避免偽陽性警報
 */
export function evaluateChangeAgainstNoise({
  current,
  baseline,
  mdc95 = 0,
  swc = 0,
  cvPct = 0,
} = {}) {
  const cur = Number(current);
  const base = Number(baseline);
  if (!Number.isFinite(cur) || !Number.isFinite(base) || base === 0) {
    return { delta: 0, pctChange: 0, isRealChange: false, exceedsSwc: false, exceedsCv: false, verdict: 'insufficient' };
  }
  const delta = cur - base;
  const pctChange = (delta / base) * 100;
  const absDelta = Math.abs(delta);
  const absPct = Math.abs(pctChange);

  const exceedsMdc = mdc95 > 0 ? absDelta >= mdc95 : true;
  const exceedsSwc = swc > 0 ? absDelta >= swc : absPct >= 1;
  const exceedsCv = cvPct > 0 ? absPct > cvPct : true;
  const isRealChange = exceedsMdc && exceedsCv;

  let verdict = 'noise';
  if (isRealChange) {
    verdict = delta > 0 ? 'real_improvement' : 'real_decline';
  } else if (exceedsSwc) {
    verdict = 'possible_trend';
  }

  return {
    delta: Number(delta.toFixed(4)),
    pctChange: Number(pctChange.toFixed(2)),
    isRealChange,
    exceedsMdc,
    exceedsSwc,
    exceedsCv,
    verdict,
  };
}

/**
 * CMJ 疲勞監控 3 跳平均閘門
 * 強制要求 >= 3 跳有效數據並通過器材精度驗證
 */
export function computeCmj3Avg(trials = [], equipment = { fps: 240, surface: 'hard', mode: 'manual_240' }) {
  const equipCheck = validateMyJumpEquipment(equipment);
  const validTrials = (Array.isArray(trials) ? trials : [])
    .map(Number)
    .filter((v) => Number.isFinite(v) && v > 0);

  if (validTrials.length < 3) {
    return {
      valid: false,
      allowBaseline: false,
      avg: null,
      best: validTrials.length > 0 ? Math.max(...validTrials) : null,
      cvPct: null,
      equipCheck,
      warning: 'CMJ 疲勞監控強制採 3 跳平均，請至少輸入 3 次有效試跳。',
    };
  }

  const firstThree = validTrials.slice(0, 3);
  const stats = computeNoiseStats(firstThree);
  const highVariance = stats.cvPct > 5.0;

  return {
    valid: equipCheck.valid,
    allowBaseline: equipCheck.allowBaseline && !highVariance,
    avg: Number(stats.mean.toFixed(3)),
    best: Number(Math.max(...firstThree).toFixed(3)),
    cvPct: stats.cvPct,
    equipCheck,
    warning: !equipCheck.valid
      ? equipCheck.reasons[0]
      : highVariance
      ? `3 跳變異係數偏高（CV = ${stats.cvPct}% > 5%），建議確認起跳動作一致性。`
      : null,
  };
}
