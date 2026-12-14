/**
 * 有無手錶雙軌負荷與 Hooper Index 平權引擎 (v3.0 Sprint 2)
 * 確保無穿戴裝置選手僅憑 CR-10 + 訓練時間 + 晨間 4 題微問卷，
 * 即可獲得與心率手錶選手完全同量級之 PMC (CTL/ATL/TSB/ACWR) 與 0–100 準備度評分。
 */

export const SRPE_NORMALIZATION_DIVISOR = 4.0;

export const HOOPER_ITEMS = [
  {
    key: 'sleep',
    logKey: 'hooperSleep',
    label: '睡眠品質',
    lowLabel: '1 熟睡飽滿',
    highLabel: '5 嚴重失眠',
  },
  {
    key: 'fatigue',
    logKey: 'hooperFatigue',
    label: '全身疲勞感',
    lowLabel: '1 精力充沛',
    highLabel: '5 極度疲憊',
  },
  {
    key: 'doms',
    logKey: 'doms',
    label: '肌肉痠痛 (DOMS)',
    lowLabel: '1 無痠痛',
    highLabel: '5 劇痛限制',
  },
  {
    key: 'stress',
    logKey: 'hooperStress',
    label: '心理壓力',
    lowLabel: '1 放鬆平靜',
    highLabel: '5 高壓緊繃',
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
  const cr10 = Math.max(0, Math.min(10, Number(entry?.cr10) || 0));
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

  if (loadMode === 'srpe') {
    return {
      trimp,
      srpeLoad: Math.round(srpeLoad),
      normalizedSrpe,
      effectiveLoad: normalizedSrpe,
      loadSource: 'sRPE',
    };
  }

  if (trimp > 0) {
    return {
      trimp,
      srpeLoad: Math.round(srpeLoad),
      normalizedSrpe,
      effectiveLoad: trimp,
      loadSource: 'HR',
    };
  }

  return {
    trimp: 0,
    srpeLoad: Math.round(srpeLoad),
    normalizedSrpe,
    effectiveLoad: normalizedSrpe,
    loadSource: 'sRPE',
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
export function computeHooperIndex(hooperInput = {}, trainingLog = [], fallbackDoms = 1) {
  const logs = Array.isArray(trainingLog) ? trainingLog : [];
  const history = logs
    .map((l) => {
      const s = clamp1to5(l.hooperSleep);
      const f = clamp1to5(l.hooperFatigue);
      const st = clamp1to5(l.hooperStress);
      const d = clamp1to5(l.doms);
      if (s === null && f === null && st === null) return null;
      const sleep = s ?? 2;
      const fatigue = f ?? 2;
      const doms = d ?? 2;
      const stress = st ?? 2;
      return {
        date: l.date,
        sleep,
        fatigue,
        doms,
        stress,
        total: sleep + fatigue + doms + stress,
      };
    })
    .filter(Boolean)
    .sort((a, b) => String(a.date).localeCompare(String(b.date)))
    .slice(-14);

  const latestFromLog = history[history.length - 1] || null;
  const sIn = clamp1to5(hooperInput?.sleep);
  const fIn = clamp1to5(hooperInput?.fatigue);
  const stIn = clamp1to5(hooperInput?.stress);
  const hasDirectInput = sIn !== null || fIn !== null || stIn !== null;
  const hasData = hasDirectInput || Boolean(latestFromLog);

  const sleep = sIn ?? latestFromLog?.sleep ?? 2;
  const fatigue = fIn ?? latestFromLog?.fatigue ?? 2;
  const stress = stIn ?? latestFromLog?.stress ?? 2;
  const doms = clamp1to5(hooperInput?.doms) ?? latestFromLog?.doms ?? clamp1to5(fallbackDoms) ?? 1;

  const total = sleep + fatigue + doms + stress;
  const restSubTotal = sleep + fatigue + stress; // 3–15（排除 DOMS 避免重複扣分）
  const score100 = Math.max(0, Math.min(100, Math.round(100 - ((total - 4) / 16) * 80)));

  let status = 'green';
  let label = '身心恢復良好';
  if (!hasData) {
    label = '尚未填寫晨間微問卷';
  } else if (total >= 14) {
    status = 'red';
    label = '身心疲勞偏高（建議減量調整）';
  } else if (total >= 10) {
    status = 'amber';
    label = '輕中度疲勞累積（維持監控）';
  }

  return {
    hasData,
    sleep,
    fatigue,
    doms,
    stress,
    total,
    restSubTotal,
    score100,
    status,
    label,
    history,
  };
}

/**
 * 當選手無手錶 HRV 實測值時，改由 Hooper Index（睡眠品質／全身疲勞／心理壓力）平滑補足準備度評分
 */
export function computeHooperReadinessPenalty(hooper) {
  if (!hooper || !hooper.hasData) return { penalty: 0, note: '' };
  const sub = Number(hooper.restSubTotal) || 3; // 3..15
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
    { id: 'easy', label: '輕鬆恢復 (CR-10 0–3)', color: 'bg-turf', badge: 'bg-turf-tint text-turf border border-turf/30', minutes: 0, au: 0, sessions: 0 },
    { id: 'steady', label: '有氧穩定 (CR-10 4–5)', color: 'bg-split', badge: 'bg-sand-tint text-sand border border-sand/30', minutes: 0, au: 0, sessions: 0 },
    { id: 'threshold', label: '中高強度 (CR-10 6–7)', color: 'bg-sand', badge: 'bg-sand-tint text-sand border border-sand/40', minutes: 0, au: 0, sessions: 0 },
    { id: 'max', label: '高強度專項 (CR-10 8–10)', color: 'bg-track', badge: 'bg-track-tint text-track border border-track/40', minutes: 0, au: 0, sessions: 0 },
  ];

  for (const log of Array.isArray(history) ? history : []) {
    const cr = Number(log.cr10) || 0;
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
