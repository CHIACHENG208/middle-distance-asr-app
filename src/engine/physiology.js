/**
 * 800m / 1500m 中距離生理學核心引擎
 * 採雙錨點模型：MAS（最大有氧速度）與 MSS（最大衝刺速度）推算 ASR 與 SRR
 */

import {
  RETEST_LABEL,
  PENDING_LABEL,
  baselineStatusOf,
  buildPendingDiag,
  describeBaseline,
  isUsableSpeed,
  safeSpeed,
} from './core/baselineStatus';

/**
 * 有氧維持率隨運動時間（分鐘）衰減曲線
 * 用於將 2000m / 3000m 測驗速度校準至 6 分鐘（Tlim_vVO2max 基準）
 */
export function fVo2(tMin) {
  return (
    0.8 +
    0.1894393 * Math.exp(-0.012778 * tMin) +
    0.2989558 * Math.exp(-0.1932605 * tMin)
  );
}

export const F_6MIN = fVo2(6.0);

/**
 * 計算最大有氧速度 MAS (m/s)
 * @param {'6min' | '2000m' | '3000m'} method
 * @param {number} value - 6min 為公尺數；2000m / 3000m 為總秒數
 * @returns {number} MAS (m/s)
 */
export function calcMas(method, value) {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) {
    throw new Error('有氧基準數值必須大於 0');
  }
  switch (method) {
    case '6min':
      return num / 360.0;
    case '2000m': {
      const v = 2000.0 / num;
      return v * (F_6MIN / fVo2(num / 60.0));
    }
    case '3000m': {
      const v = 3000.0 / num;
      return v * (F_6MIN / fVo2(num / 60.0));
    }
    default:
      throw new Error(`不支援的 MAS 測驗方式：${method}`);
  }
}

/**
 * 計算最大衝刺速度 MSS (m/s)
 * v3.0 實證修正：移除 30m 飛躍跑錯誤的 +0.20s 校正（手持碼錶在飛躍段反因預判略慢），
 * 改以 timingSource ('FAT' | 'VIDEO_240' | 'HAND_RAW') 標記誤差警示。
 * @param {'30m_fly' | '200m' | '400m'} method
 * @param {number} value - 秒數
 * @param {'FAT' | 'VIDEO_240' | 'HAND_RAW' | boolean} timingSource
 * @returns {number} MSS (m/s)
 */
export function calcMss(method, value, timingSource = 'FAT') {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) {
    throw new Error('速度基準秒數必須大於 0');
  }
  switch (method) {
    case '30m_fly':
      // v3.0：飛躍段嚴禁加計 +0.20s / +0.24s，一律以原始秒數換算並由 diagnoseProfile 標註手計 5.2% 誤差警示
      return 30.0 / num;
    case '200m':
      return (200.0 / num) * 1.09;
    case '400m':
      return (400.0 / num) * 1.16;
    default:
      throw new Error(`不支援的 MSS 測驗方式：${method}`);
  }
}

/**
 * 依 MAS 與 MSS 計算 ASR、SRR 並自動分類移動能力輪廓
 * 門檻基準：SRR >= 1.58 速度型；1.48–1.57 均衡型；<= 1.47 耐力型
 */
export function diagnoseProfile(
  mas,
  mss,
  mainEvent = '800m',
  mssMethod = '30m_fly',
  mssTimingSource = 'FAT'
) {
  if (!Number.isFinite(mas) || !Number.isFinite(mss) || mas <= 0 || mss <= 0) {
    throw new Error('MAS 與 MSS 數值無效');
  }
  if (mss <= mas) {
    throw new Error('最大衝刺速度 (MSS) 必須高於最大有氧速度 (MAS)，請檢查輸入單位');
  }

  const asr = mss - mas;
  const srr = mss / mas;

  let autoProfile = 'endurance';
  let autoLabel = '耐力型';
  let shortCue = '有氧基礎強、恢復快；全年須規律安插飛躍跑與陡坡衝刺拉抬 MSS。';

  if (srr >= 1.58) {
    autoProfile = 'speed';
    autoLabel = '速度型';
    shortCue = '快縮肌與極速優勢明顯；高強度後恢復較慢，建議採低量高質並預留 48–72h 恢復。';
  } else if (srr >= 1.48) {
    autoProfile = 'hybrid';
    autoLabel = '均衡型';
    shortCue = '速度與有氧均衡；可依賽季階段彈性平衡閾值與專項速度耐力比重。';
  }

  const warnings = [];
  if (mas > 7.5 || mas < 2.5) {
    warnings.push('MAS 數值超出常見田徑跑者範圍（2.5–7.5 m/s），請確認測驗單位。');
  }
  if (mss > 12.5 || mss < 4.5) {
    warnings.push('MSS 數值超出常見範圍（4.5–12.5 m/s），請確認秒數輸入。');
  }
  if (mssMethod === '400m') {
    warnings.push('400m 推算 MSS 的解釋力偏低（R² = 0.35），強烈建議以 30m 飛躍跑實測校準。');
  } else if (mssMethod === '200m') {
    warnings.push('200m 為生物力學經驗估算（誤差約 ±3–4%），實測 30m 飛躍跑可獲最高精度。');
  }
  if (mssMethod === '30m_fly' && mssTimingSource === 'HAND_RAW') {
    warnings.push(
      '30m 飛躍跑採手持碼錶（已移除 +0.20s 偏差校正），具 ±5.2% MDC95 誤差，建議以 240fps 攝影或光電閘校準。'
    );
  }
  if (mainEvent === '1500m' && srr >= 1.58) {
    warnings.push('主項為 1500m 但 SRR ≥ 1.58，反映有氧引擎（MAS）落後於速度，下週期建議優先強化閾值與有氧基礎。');
  }

  return {
    mas,
    masKmh: mas * 3.6,
    mss,
    mssKmh: mss * 3.6,
    asr,
    asrKmh: asr * 3.6,
    srr,
    autoProfile,
    autoLabel,
    shortCue,
    warnings,
  };
}

/**
 * 完整計算選手生理檔案
 */
export function computeAthleteMetrics(athlete) {
  const safeAth = athlete && typeof athlete === 'object' ? athlete : {};
  const timingSource =
    safeAth.mssTimingSource || (safeAth.handTimedAdjust ? 'HAND_RAW' : 'FAT');
  const safeMasMethod = safeAth.masMethod || '3000m';
  const safeMssMethod = safeAth.mssMethod || '30m_fly';

  // S6：未測就是未測，不再以 3000m 12:00、30m 飛躍 3.8/4.2 秒補假基準
  const rawMas = safeSpeed(() => calcMas(safeMasMethod, safeAth.masValue));
  const rawMss = safeSpeed(() => calcMss(safeMssMethod, safeAth.mssValue, timingSource));
  // S6：MSS ≤ MAS 時不再靜默改寫為 MAS+0.5，兩者都標記為需重測
  const conflict = isUsableSpeed(rawMas) && isUsableSpeed(rawMss) && rawMss <= rawMas;
  const mas = conflict ? NaN : rawMas;
  const mss = conflict ? NaN : rawMss;
  const masStatus = baselineStatusOf(mas, conflict);
  const mssStatus = baselineStatusOf(mss, conflict);
  const profileReady = masStatus === 'measured' && mssStatus === 'measured';
  const diag = profileReady
    ? diagnoseProfile(mas, mss, safeAth.mainEvent || '1500m', safeMssMethod, timingSource)
    : buildPendingDiag({ conflict });

  // 有目標成績用目標；否則以 MAS 推估（標示為估計）；兩者都沒有則待測
  const resolveRaceSpeed = (distM, targetSec, masFactor) => {
    if (Number(targetSec) > 0) return { v: distM / Number(targetSec), source: 'target' };
    if (isUsableSpeed(mas)) return { v: mas * masFactor, source: 'estimated' };
    return { v: NaN, source: 'missing' };
  };
  const rp800 = resolveRaceSpeed(800.0, safeAth.target800Sec, 1.2);
  const rp1500 = resolveRaceSpeed(1500.0, safeAth.target1500Sec, 1.08);
  const v800 = rp800.v;
  const v1500 = rp1500.v;

  const effectiveProfile =
    safeAth.profileOverride && safeAth.profileOverride !== 'auto'
      ? safeAth.profileOverride
      : diag.autoProfile;

  const profileLabels = {
    speed: '速度型',
    hybrid: '均衡型',
    endurance: '耐力型',
  };

  return {
    ...diag,
    // 單項已測時仍保留該項數值（例如只測了 MAS）
    mas,
    masKmh: mas * 3.6,
    mss,
    mssKmh: mss * 3.6,
    effectiveProfile,
    effectiveLabel: profileLabels[effectiveProfile] || diag.autoLabel,
    isOverridden:
      Boolean(safeAth.profileOverride) &&
      safeAth.profileOverride !== 'auto' &&
      safeAth.profileOverride !== diag.autoProfile,
    v800,
    v1500,
    v800Source: rp800.source,
    v1500Source: rp1500.source,
    pctAsr800: ((v800 - mas) / diag.asr) * 100,
    pctAsr1500: ((v1500 - mas) / diag.asr) * 100,
    masPaceKm: fmtPaceKm(mas),
    masStatus,
    mssStatus,
    profileReady,
    baselineConflict: conflict,
    pendingLabel: conflict ? RETEST_LABEL : PENDING_LABEL,
    baselineNote: describeBaseline({ masStatus, mssStatus }),
  };
}

/**
 * 防進位錯誤之秒數格式化器（先四捨五入至 0.1s 再拆解分與秒，絕不出現 1:60.0）
 */
export function fmtTime(sec) {
  if (!Number.isFinite(sec) || sec < 0) return '--';
  const tenths = Math.round(sec * 10);
  if (tenths >= 600) {
    const mins = Math.floor(tenths / 600);
    const remSec = (tenths % 600) / 10;
    return `${mins}:${remSec < 10 ? '0' : ''}${remSec.toFixed(1)}`;
  }
  return `${(tenths / 10).toFixed(1)}s`;
}

/**
 * 每公里配速格式化器（mm:ss.s/km）
 */
export function fmtPaceKm(vMs) {
  if (!Number.isFinite(vMs) || vMs <= 0) return '--';
  const tenths = Math.round((1000.0 / vMs) * 10);
  const mins = Math.floor(tenths / 600);
  const remSec = (tenths % 600) / 10;
  return `${mins}:${remSec < 10 ? '0' : ''}${remSec.toFixed(1)}/km`;
}

/**
 * 將使用者輸入的時間字串（如 "1:52.0"、"8:45"、"112"）轉為秒數
 */
export function parseTimeToSec(input) {
  if (typeof input === 'number') return Number.isFinite(input) ? input : NaN;
  const trimmed = String(input || '').trim();
  if (!trimmed) return NaN;
  if (trimmed.includes(':')) {
    const parts = trimmed.split(':').map((p) => Number(p.trim()));
    if (parts.length !== 2 || parts.some((n) => !Number.isFinite(n) || n < 0)) {
      return NaN;
    }
    return parts[0] * 60 + parts[1];
  }
  const val = Number(trimmed);
  return Number.isFinite(val) ? val : NaN;
}

/**
 * 將秒數格式化為輸入框友善字串（例如 525 -> "8:45.0"；112 -> "1:52.0"；3.2 -> "3.20"）
 */
export function formatSecForInput(sec, decimals = 1) {
  if (!Number.isFinite(sec) || sec <= 0) return '';
  if (sec >= 60) {
    const mins = Math.floor(sec / 60);
    const rem = sec - mins * 60;
    return `${mins}:${rem < 10 ? '0' : ''}${rem.toFixed(decimals)}`;
  }
  return sec.toFixed(decimals);
}

/**
 * 偏疲勞狀態之自動減量演算法（目標削減約 20–30% 訓練量，並維持整數組數/趟數）
 */
export function fatigueAdjustReps(sets, reps) {
  if (sets === 1 && reps === 1) {
    return {
      adjustedSets: 1,
      adjustedReps: 1,
      reductionPct: 25,
      reductionLabel: '-25% 時間',
    };
  }
  if (sets >= 3 && reps <= 2) {
    const newSets = Math.max(1, Math.round(sets * 0.73));
    const pct = Math.round((1 - newSets / sets) * 100);
    return {
      adjustedSets: newSets,
      adjustedReps: reps,
      reductionPct: pct,
      reductionLabel: `-${pct}%`,
    };
  }
  if (sets === 2 && reps <= 2) {
    return {
      adjustedSets: 1,
      adjustedReps: reps,
      reductionPct: 50,
      reductionLabel: '-50%',
    };
  }
  let newReps = Math.max(1, Math.round(reps * 0.73));
  if (newReps === reps && reps > 1) {
    newReps = reps - 1;
  }
  const pct = Math.round((1 - newReps / reps) * 100);
  return {
    adjustedSets: sets,
    adjustedReps: newReps,
    reductionPct: pct,
    reductionLabel: `-${pct}%`,
  };
}
