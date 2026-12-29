/**
 * 有無手錶雙軌負荷與 Hooper Index 平權引擎 (v3.0 Sprint 2)
 * 確保無穿戴裝置選手僅憑 CR-10 + 訓練時間 + 晨間 4 題微問卷，
 * 即可獲得與心率手錶選手完全同量級之 PMC (CTL/ATL/TSB/ACWR) 與 0–100 準備度評分。
 */

import { toNumberOrNull } from '../utils/nullableNumber';

export const SRPE_NORMALIZATION_DIVISOR = 4.0;

export const HOOPER_ITEMS = [
  {
    key: 'sleep',
    logKey: 'hooperSleep',
    label: '睡得好不好',
    lowLabel: '睡很飽',
    highLabel: '幾乎沒睡',
  },
  {
    key: 'fatigue',
    logKey: 'hooperFatigue',
    label: '身體累不累',
    lowLabel: '很有精神',
    highLabel: '累到不想動',
  },
  {
    key: 'doms',
    logKey: 'doms',
    label: '肌肉痠不痠',
    lowLabel: '不痠',
    highLabel: '痠到動作會變形',
  },
  {
    key: 'stress',
    logKey: 'hooperStress',
    label: '壓力大不大',
    lowLabel: '很放鬆',
    highLabel: '壓力很大',
  },
];

/**
 * 偵測選手是否具備穿戴裝置（Garmin / HRV）實測資料
 */
export function detectHasWearableData(athlete) {
  if (!athlete) return false;
  if (Boolean(athlete.hasGarminKey || athlete.intervalsApiKey)) return true;
  const logs = Array.isArray(athlete.trainingLog) ? athlete.trainingLog : [];
  if (logs.some((l) => l?.source === 'Garmin' || Number(l?.hrvMs) > 10)) return true;
  if (Array.isArray(athlete.hrv?.wellnessHistory) && athlete.hrv.wellnessHistory.length > 0) {
    return true;
  }
  return false;
}

/**
 * 計算單次訓練雙軌負荷：
 * - Auto 模式：有有效心率算出 TRIMP > 0 時採 TRIMP (loadSource = 'HR')；
 *              無心率時採正規化主觀負荷 sRPE / 4.0 (loadSource = 'sRPE')。
 * - sRPE 模式：一律採正規化主觀負荷 sRPE / 4.0，便於全隊橫向比較。
 */
export function computeSessionLoad(entry, calcTrimpFn, { rhr, hrMax, sex, loadMode = 'auto' }) {
  const durationMin = Math.max(0, Number(entry?.durationMin) || 0);
  const rpe = toNumberOrNull(entry?.cr10);
  const rpeMissing = rpe === null;
  const cr10 = Math.max(0, Math.min(10, rpe ?? 0));
  const avgHr = Number(entry?.avgHr) || 0;
  const srpeLoad = Number((cr10 * durationMin).toFixed(1));
  const normalizedSrpe = Number((srpeLoad / SRPE_NORMALIZATION_DIVISOR).toFixed(1));

  const explicitTrimp =
    Number.isFinite(Number(entry?.trimp)) && entry?.trimp !== null && entry?.trimp !== undefined
      ? Number(entry.trimp)
      : null;

  const computedTrimp =
    explicitTrimp !== null
      ? explicitTrimp
      : avgHr > 50 && durationMin > 0
        ? calcTrimpFn(durationMin, avgHr, rhr, hrMax, sex)
        : 0;

  const trimp = Number(Math.max(0, computedTrimp).toFixed(1));

  // 有訓練但沒回報強度：負荷是「未知」，不是 0（U2）
  const knownSrpe = rpeMissing ? null : Math.round(srpeLoad);
  if (loadMode === 'srpe') {
    return {
      trimp,
      srpeLoad: knownSrpe,
      normalizedSrpe: rpeMissing ? null : normalizedSrpe,
      effectiveLoad: rpeMissing ? null : normalizedSrpe,
      loadSource: rpeMissing ? 'missing' : 'sRPE',
    };
  }

  if (trimp > 0) {
    return {
      trimp,
      srpeLoad: knownSrpe,
      normalizedSrpe: rpeMissing ? null : normalizedSrpe,
      effectiveLoad: trimp,
      loadSource: 'HR',
    };
  }

  return {
    trimp: 0,
    srpeLoad: knownSrpe,
    normalizedSrpe: rpeMissing ? null : normalizedSrpe,
    effectiveLoad: rpeMissing ? null : normalizedSrpe,
    loadSource: rpeMissing ? 'missing' : 'sRPE',
  };
}

function clamp1to5(val) {
  const n = Number(val);
  if (!Number.isFinite(n) || n < 1) return null;
  return Math.max(1, Math.min(5, Math.round(n)));
}

/**
 * 計算晨間 4 題微問卷 Hooper Index（總分 4–20，越低代表恢復越佳）與歷史趨勢
 */
// v4.2 試驗版（B1）：缺值一律視為「未填」，不再以 2 分或 1 分（最好）補值。
// 部分填寫時，以已填題目的平均換算回 4 題總分（/20），並標示 complete=false。
// 註：本量表為改良式 Hooper（1–5 分），原版 Hooper & Mackinnon (1995) 為 1–7 分，不可直接與文獻數值比較。
export const HOOPER_SCALE_NOTE = '改良式 Hooper（1–5 分，總分 /20）';

function summarizeHooper(sleep, fatigue, doms, stress) {
  const answered = [sleep, fatigue, doms, stress].filter((v) => v != null);
  if (!answered.length) return null;
  const restAnswered = [sleep, fatigue, stress].filter((v) => v != null);
  const total = Math.round((answered.reduce((a, b) => a + b, 0) / answered.length) * 4);
  const restSubTotal = restAnswered.length
    ? Math.round((restAnswered.reduce((a, b) => a + b, 0) / restAnswered.length) * 3)
    : null;
  return { total, restSubTotal, answeredCount: answered.length, complete: answered.length === 4 };
}

export function computeHooperIndex(hooperInput = {}, trainingLog = []) {
  const logs = Array.isArray(trainingLog) ? trainingLog : [];
  const history = logs
    .map((l) => {
      const sleep = clamp1to5(l.hooperSleep);
      const fatigue = clamp1to5(l.hooperFatigue);
      const stress = clamp1to5(l.hooperStress);
      const doms = clamp1to5(l.doms);
      if (sleep === null && fatigue === null && stress === null) return null;
      const sum = summarizeHooper(sleep, fatigue, doms, stress);
      return { date: l.date, sleep, fatigue, doms, stress, ...sum };
    })
    .filter(Boolean)
    .sort((a, b) => String(a.date).localeCompare(String(b.date)))
    .slice(-14);

  const latestFromLog = history[history.length - 1] || null;
  const sIn = clamp1to5(hooperInput?.sleep);
  const fIn = clamp1to5(hooperInput?.fatigue);
  const stIn = clamp1to5(hooperInput?.stress);
  const hasDirectInput = sIn !== null || fIn !== null || stIn !== null;
  const src = hasDirectInput
    ? { sleep: sIn, fatigue: fIn, stress: stIn, doms: clamp1to5(hooperInput?.doms) }
    : latestFromLog || { sleep: null, fatigue: null, stress: null, doms: null };

  const sum = summarizeHooper(src.sleep, src.fatigue, src.doms, src.stress);
  const hasData = Boolean(sum);
  const total = sum?.total ?? null;

  let status = 'pending';
  let label = '尚未填寫晨間微問卷';
  if (hasData) {
    status = 'green';
    label = '身心恢復良好';
    if (total >= 14) {
      status = 'red';
      label = '身心疲勞偏高（建議減量）';
    } else if (total >= 10) {
      status = 'amber';
      label = '輕中度疲勞累積（維持監控）';
    }
    if (!sum.complete) label += `（僅填 ${sum.answeredCount}/4 題，依已填題目換算）`;
  }

  return {
    hasData,
    complete: Boolean(sum?.complete),
    answeredCount: sum?.answeredCount ?? 0,
    sleep: src.sleep,
    fatigue: src.fatigue,
    doms: src.doms,
    stress: src.stress,
    total,
    restSubTotal: sum?.restSubTotal ?? null,
    score100: hasData ? Math.max(0, Math.min(100, Math.round(100 - ((total - 4) / 16) * 80))) : null,
    status,
    label,
    scaleNote: HOOPER_SCALE_NOTE,
    latestDate: !hasDirectInput && latestFromLog ? latestFromLog.date : null,
    history,
  };
}

/**
 * 當選手無手錶 HRV 實測值時，改由 Hooper Index（睡得好不好／全身疲勞／心理壓力）平滑補足準備度評分
 */
export function computeHooperReadinessPenalty(hooper) {
  if (!hooper || !hooper.hasData) return { penalty: 0, note: '' };
  if (hooper.restSubTotal == null) return { penalty: 0, note: '' };
  const sub = Number(hooper.restSubTotal); // 3..15
  let penalty = 0;
  if (sub >= 14) penalty = 32;
  else if (sub >= 12) penalty = 25;
  else if (sub >= 10) penalty = 18;
  else if (sub >= 8) penalty = 12;
  else if (sub >= 6) penalty = 5;

  if (penalty === 0) return { penalty: 0, note: '' };
  return {
    penalty,
    note: `Hooper 身心疲勞偏高（總分 ${hooper.total}/20：睡眠 ${hooper.sleep}、疲勞 ${hooper.fatigue}、壓力 ${hooper.stress}）`,
  };
}

/**
 * 統計主觀 sRPE 強度分佈（供無手錶選手呈現與心率五區同等清晰的負荷結構）
 */
export function computeSrpeDistribution(history = []) {
  const zones = [
    { id: 'easy', label: '輕鬆（0–3 分）', color: 'bg-turf', badge: 'bg-turf-tint text-turf border border-turf/30', minutes: 0, au: 0, sessions: 0 },
    { id: 'steady', label: '穩定（4–5 分）', color: 'bg-split', badge: 'bg-sand-tint text-sand border border-sand/30', minutes: 0, au: 0, sessions: 0 },
    { id: 'threshold', label: '偏強（6–7 分）', color: 'bg-sand', badge: 'bg-sand-tint text-sand border border-sand/40', minutes: 0, au: 0, sessions: 0 },
    { id: 'max', label: '很強（8–10 分）', color: 'bg-track', badge: 'bg-track-tint text-track border border-track/40', minutes: 0, au: 0, sessions: 0 },
  ];

  for (const log of Array.isArray(history) ? history : []) {
    const cr = toNumberOrNull(log.cr10);
    if (cr === null) continue; // 沒回報強度的課不歸入「輕鬆」
    const dur = Number(log.durationMin) || 0;
    const au = Number(log.srpeLoad) || Math.round(cr * dur);
    if (dur <= 0 && au <= 0) continue;
    const idx = cr >= 8 ? 3 : cr >= 6 ? 2 : cr >= 4 ? 1 : 0;
    zones[idx].minutes += dur;
    zones[idx].au += au;
    zones[idx].sessions += 1;
  }

  const totalAu = zones.reduce((acc, z) => acc + z.au, 0);
  const totalMin = zones.reduce((acc, z) => acc + z.minutes, 0);

  return {
    totalAu,
    totalMin,
    zones: zones.map((z) => ({
      ...z,
      pct: totalAu > 0 ? Math.round((z.au / totalAu) * 100) : 0,
    })),
  };
}
