/**
 * 晨間 HRV / RHR 判讀（v4.2 試驗版，審查項目 A3、A5）
 *
 * 方法：
 * - 以自然對數 ln(rMSSD) 計算，降低偏態與個體間尺度差異。
 * - 判讀訊號為「近 7 天的 ln(rMSSD) 平均」，不看單日值（Plews 2012/2013；Buchheit 2014）。
 * - 個人正常範圍 = 個人 ln 平均 ± max(0.5 × 個人 ln 標準差, 最小寬度)。
 * - 個人基線需至少 14 筆實測；近 7 天需至少 3 筆。未達門檻一律顯示「建立中／資料不足」，
 *   不使用任何預設基線，也不發出紅黃燈。
 * - RHR 基線優先使用實測登錄值；否則取近 14 筆晨測的中位數（需 ≥ 7 筆）；都沒有就不判讀。
 */

export const HRV_MIN_BASELINE_READINGS = 14;
export const HRV_MIN_WEEKLY_READINGS = 3;
export const RHR_MIN_BASELINE_READINGS = 7;
const MIN_LN_HALF_WIDTH = 0.03; // 約 ±3%，避免標準差極小時範圍過窄

const DAY_MS = 86400000;

function dateKeyToMs(key) {
  const ms = Date.parse(`${String(key).slice(0, 10)}T00:00:00Z`);
  return Number.isFinite(ms) ? ms : null;
}

const round = (v, d = 1) => (Number.isFinite(v) ? Number(v.toFixed(d)) : null);

function mean(arr) {
  return arr.length ? arr.reduce((s, v) => s + v, 0) / arr.length : NaN;
}

function sd(arr, m = mean(arr)) {
  if (arr.length < 2) return 0;
  return Math.sqrt(arr.reduce((s, v) => s + (v - m) ** 2, 0) / (arr.length - 1));
}

function median(arr) {
  if (!arr.length) return NaN;
  const s = [...arr].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

/**
 * 從手錶每日紀錄與訓練日誌萃取依日期去重的晨測序列。
 * @returns {{ hrv: Array<[string, number]>, rhr: Array<[string, number]> }} 依日期排序
 */
export function collectMorningReadings(wellnessHistory = [], trainingLogs = []) {
  const hrv = new Map();
  const rhr = new Map();
  const add = (row) => {
    const dt = String(row?.date || row?.log_date || '').slice(0, 10);
    if (!dt) return;
    const h = Number(row?.hrv_ms ?? row?.hrvMs);
    const r = Number(row?.rhr_bpm ?? row?.rhrBpm);
    if (h >= 10 && h <= 250) hrv.set(dt, h);
    if (r >= 30 && r <= 120) rhr.set(dt, r);
  };
  (Array.isArray(wellnessHistory) ? wellnessHistory : []).forEach(add);
  (Array.isArray(trainingLogs) ? trainingLogs : []).forEach(add);
  const sorted = (m) => Array.from(m.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  return { hrv: sorted(hrv), rhr: sorted(rhr) };
}

/**
 * HRV 判讀。status：'pending'（資料不足）| 'green' | 'amber' | 'red'
 */
export function evaluateHrvTrend(
  readings = [],
  { todayMs = null, todayKey = null, windowDays = 60, swcFactor = 0.5 } = {}
) {
  let series = readings.filter(([, v]) => v > 0);
  const explicitToday = Number(todayMs) > 0 ? Number(todayMs) : null;
  if (explicitToday && todayKey) {
    series = [...series.filter(([d]) => d !== todayKey), [todayKey, explicitToday]].sort((a, b) =>
      a[0].localeCompare(b[0])
    );
  }

  const lastKey = series.length ? series[series.length - 1][0] : null;
  // 從今天往回看 7 天、60 天。上次量是兩個月前的話，不能還說「落在正常範圍」
  const lastMs = dateKeyToMs(todayKey && lastKey && todayKey > lastKey ? todayKey : lastKey || '');
  const inWindow = (key, days) => {
    const ms = dateKeyToMs(key);
    return ms != null && lastMs != null && lastMs - ms < days * DAY_MS;
  };

  const baselineSeries = series.filter(([d]) => inWindow(d, windowDays));
  const lnBaseline = baselineSeries.map(([, v]) => Math.log(v));
  const recent = series.filter(([d]) => inWindow(d, 7));
  const lnRecent = recent.map(([, v]) => Math.log(v));

  const sampleCount = baselineSeries.length;
  const weeklyCount = recent.length;
  const latestMs = explicitToday ?? (series.length ? series[series.length - 1][1] : null);
  const hasMeasuredHrv = latestMs != null;
  const baselineReady = sampleCount >= HRV_MIN_BASELINE_READINGS;
  const weeklyReady = weeklyCount >= HRV_MIN_WEEKLY_READINGS;

  const base = {
    method: 'ln-rmssd-7d',
    sampleCount,
    weeklyCount,
    baselineReady,
    weeklyReady,
    hasMeasuredHrv,
    todayRmssd: latestMs,
    latestDate: lastKey,
    isToday: Boolean(todayKey) && lastKey === todayKey,
    lnRmssd: latestMs ? round(Math.log(latestMs), 2) : null,
    rolling7d: weeklyCount ? round(Math.exp(mean(lnRecent))) : null,
    lnRolling7d: weeklyCount ? round(mean(lnRecent), 3) : null,
    mean60: null,
    sd60: null,
    lnMean: null,
    lnSd: null,
    halfWidth: null,
    swcLow: null,
    swcHigh: null,
    useAutoPersonal: baselineReady,
  };

  if (!hasMeasuredHrv) {
    return {
      ...base,
      hrvStatus: 'pending',
      hrvLabel: '尚無晨間 HRV 實測',
      baselineSource: `資料累積中（0/${HRV_MIN_BASELINE_READINGS} 筆）`,
    };
  }
  if (!baselineReady) {
    return {
      ...base,
      hrvStatus: 'pending',
      hrvLabel: `資料累積中（${sampleCount}/${HRV_MIN_BASELINE_READINGS} 筆），暫不判讀`,
      baselineSource: `資料累積中（${sampleCount}/${HRV_MIN_BASELINE_READINGS} 筆）`,
    };
  }

  const lnMean = mean(lnBaseline);
  const lnSd = sd(lnBaseline, lnMean);
  const lnHalf = Math.max(swcFactor * lnSd, MIN_LN_HALF_WIDTH);
  const swcLow = Math.exp(lnMean - lnHalf);
  const swcHigh = Math.exp(lnMean + lnHalf);
  const filled = {
    ...base,
    mean60: round(Math.exp(lnMean)),
    sd60: round(Math.exp(lnMean) * lnSd),
    lnMean: round(lnMean, 3),
    lnSd: round(lnSd, 3),
    halfWidth: round((swcHigh - swcLow) / 2),
    swcLow: round(swcLow),
    swcHigh: round(swcHigh),
    baselineSource: `個人近 ${sampleCount} 筆實測（ln 轉換）`,
  };

  if (!weeklyReady) {
    return {
      ...filled,
      hrvStatus: 'pending',
      hrvLabel: `近 7 天晨測僅 ${weeklyCount} 次（需 ≥ ${HRV_MIN_WEEKLY_READINGS} 次），暫不判讀`,
    };
  }

  const signal = mean(lnRecent);
  let hrvStatus = 'green';
  let hrvLabel = `7 日平均 ${filled.rolling7d} ms，落在個人正常範圍（${filled.swcLow}–${filled.swcHigh}）`;
  if (signal < lnMean - 2 * lnHalf) {
    hrvStatus = 'red';
    hrvLabel = `7 日平均明顯低於個人正常範圍（${filled.rolling7d} ms）：恢復可能不足`;
  } else if (signal < lnMean - lnHalf) {
    hrvStatus = 'amber';
    hrvLabel = `7 日平均低於個人正常範圍（${filled.rolling7d} ms）：留意恢復`;
  } else if (signal > lnMean + 2 * lnHalf) {
    hrvStatus = 'amber';
    hrvLabel = `7 日平均明顯高於個人正常範圍（${filled.rolling7d} ms）：搭配主觀感受判讀`;
  }
  return { ...filled, hrvStatus, hrvLabel };
}

/**
 * RHR 判讀。measuredBaseline 為實測登錄值（沒有就傳 null）。
 */
export function evaluateRhr(readings = [], { measuredBaseline = null, todayBpm = null, todayKey = null } = {}) {
  const values = readings.map(([, v]) => v);
  // 最近一筆超過兩天前，就不能拿來說今天的狀況
  const lastDay = readings.length ? dateKeyToMs(readings[readings.length - 1][0]) : null;
  const recentEnough = !todayKey || lastDay === null || dateKeyToMs(todayKey) - lastDay <= 2 * DAY_MS;
  const explicitToday = Number(todayBpm) > 0 ? Number(todayBpm) : null;
  const todayRhr = explicitToday ?? (values.length && recentEnough ? values[values.length - 1] : null);
  const hasMeasuredRhr = todayRhr != null;

  let rhrBaseline = Number(measuredBaseline) > 0 ? Number(measuredBaseline) : null;
  let rhrBaselineSource = rhrBaseline ? '實測登錄值' : null;
  if (!rhrBaseline) {
    const prior = explicitToday ? values : values.slice(0, -1);
    const recent = prior.slice(-14);
    if (recent.length >= RHR_MIN_BASELINE_READINGS) {
      rhrBaseline = round(median(recent), 0);
      rhrBaselineSource = `近 ${recent.length} 筆晨測中位數`;
    }
  }

  if (!hasMeasuredRhr) {
    return {
      todayRhr: null,
      hasMeasuredRhr,
      rhrBaseline,
      rhrBaselineSource,
      rhrDelta: null,
      rhrStatus: 'pending',
      rhrLabel: '尚無晨間量測',
    };
  }
  if (!rhrBaseline) {
    return {
      todayRhr,
      hasMeasuredRhr,
      rhrBaseline: null,
      rhrBaselineSource: `資料累積中（需 ≥ ${RHR_MIN_BASELINE_READINGS} 筆）`,
      rhrDelta: null,
      rhrStatus: 'pending',
      rhrLabel: `資料累積中（需 ≥ ${RHR_MIN_BASELINE_READINGS} 筆晨測），暫不判讀`,
    };
  }

  const rhrDelta = round(todayRhr - rhrBaseline, 1);
  let rhrStatus = 'green';
  let rhrLabel = '平穩正常';
  if (rhrDelta >= 5) {
    rhrStatus = 'red';
    rhrLabel = `比平常高 ${rhrDelta} bpm（留意疲勞、睡眠或感冒前兆）`;
  } else if (rhrDelta >= 3) {
    rhrStatus = 'amber';
    rhrLabel = `比平常略高（+${rhrDelta} bpm）`;
  }
  return { todayRhr, hasMeasuredRhr, rhrBaseline, rhrBaselineSource, rhrDelta, rhrStatus, rhrLabel };
}

/** 顯示用：最近一次 HRV。不是今天量的就把日期寫出來 */
export function formatHrvLatest(hrv) {
  if (!hrv || hrv.hasMeasuredHrv === false || hrv.todayRmssd == null) return '還沒量';
  const d = hrv.isToday === false && hrv.latestDate ? `（${Number(hrv.latestDate.slice(5, 7))}/${Number(hrv.latestDate.slice(8, 10))} 量的）` : '';
  return `${hrv.todayRmssd} ms${d}`;
}

/** 顯示用：個人正常範圍文字；基線未建立時回傳建立進度 */
export function formatHrvBand(hrv) {
  if (!hrv?.baselineReady || hrv?.swcLow == null) {
    return `累積中 ${hrv?.sampleCount ?? 0}/${HRV_MIN_BASELINE_READINGS}`;
  }
  return `${hrv.swcLow}–${hrv.swcHigh} ms`;
}

/** 顯示用：圖表座標軸（基線未建立時以近期實測值估一個寬軸，僅作畫圖用） */
export function hrvAxisRange(hrv) {
  const center = hrv?.mean60 ?? hrv?.rolling7d ?? hrv?.todayRmssd ?? 60;
  const spread = Math.max(15, (hrv?.halfWidth ?? 0) * 4);
  return { min: Math.max(10, center - spread), max: center + spread };
}
