/**
 * 三軌獨立 EWMA 訓練負荷引擎 (v3.0)
 * 內部負荷 sRPE、跳部外部負荷 PVL、短跑外部負荷 HSSD_90 / SEL
 * 採用急性 7d (lambda=0.25) / 慢性 28d (lambda=2/29)，同步檢查單週增幅、單調度與低基線暴增
 */

export const EWMA_LAMBDA_ACUTE = 0.25; // 2 / (7 + 1)
export const EWMA_LAMBDA_CHRONIC = 2 / 29; // 2 / (28 + 1)
export const FULL_TRIPLE_JUMP_WU = 12; // 3 次觸地 × 4.0 權重

export const PVL_DAILY_CAPS = {
  pre: 90,
  circa: 150,
  post: 220,
};

/**
 * 通用單軌 EWMA (7d / 28d) ＋ 單週增幅 ＋ 單調度 ＋ 慢性低基線暴增檢查
 */
export function calcEwmaTrack(
  dailyValues = [],
  {
    lambdaA = EWMA_LAMBDA_ACUTE,
    lambdaC = EWMA_LAMBDA_CHRONIC,
    weeklyRampCapPct = 25,
    lowChronicFloor = 10,
  } = {}
) {
  const nums = (Array.isArray(dailyValues) ? dailyValues : []).map((v) =>
    Number.isFinite(Number(v)) && Number(v) >= 0 ? Number(v) : 0
  );

  if (nums.length === 0) {
    return {
      acute: 0,
      chronic: 0,
      ratio: 1,
      weekSum: 0,
      prevWeekSum: 0,
      weeklyRampPct: 0,
      monotony: 0,
      monotonyAlert: false,
      lowBaselineSpike: false,
      weeklyRampAlert: false,
      status: 'green',
      series: [],
    };
  }

  let acute = nums[0];
  let chronic = nums[0];
  const series = [];

  for (let i = 0; i < nums.length; i += 1) {
    const load = nums[i];
    if (i > 0) {
      acute = load * lambdaA + acute * (1 - lambdaA);
      chronic = load * lambdaC + chronic * (1 - lambdaC);
    }
    const ratio = chronic > 0.5 ? acute / chronic : acute > 0 ? 1.5 : 1;
    series.push({
      dayIndex: i,
      load: Number(load.toFixed(1)),
      acute: Number(acute.toFixed(2)),
      chronic: Number(chronic.toFixed(2)),
      ratio: Number(ratio.toFixed(2)),
    });
  }

  const last7 = nums.slice(-7);
  const prev7 = nums.slice(-14, -7);
  const weekSum = last7.reduce((s, v) => s + v, 0);
  const prevWeekSum = prev7.reduce((s, v) => s + v, 0);
  const weeklyRampPct =
    prevWeekSum > 0 ? Number((((weekSum - prevWeekSum) / prevWeekSum) * 100).toFixed(1)) : 0;

  // 7 天單調度 Monotony = Mean / SD（>= 2.0 黃燈）
  const mean7 = weekSum / Math.max(1, last7.length);
  const var7 = last7.reduce((s, v) => s + (v - mean7) ** 2, 0) / Math.max(1, last7.length);
  const sd7 = Math.sqrt(var7);
  const monotony = sd7 > 0.01 ? Number((mean7 / sd7).toFixed(2)) : mean7 > 0 ? 3.0 : 0;

  const latest = series[series.length - 1];
  const monotonyAlert = monotony >= 2.0 && weekSum > 0;
  const lowBaselineSpike = chronic < lowChronicFloor && acute > Math.max(lowChronicFloor * 1.5, chronic * 1.6);
  const weeklyRampAlert = prevWeekSum > 0 && weeklyRampPct > weeklyRampCapPct;

  let status = 'green';
  if (weeklyRampAlert || lowBaselineSpike || latest.ratio > 1.5) {
    status = 'red';
  } else if (monotonyAlert || latest.ratio > 1.3) {
    status = 'amber';
  }

  return {
    acute: latest.acute,
    chronic: latest.chronic,
    ratio: latest.ratio,
    weekSum: Number(weekSum.toFixed(1)),
    prevWeekSum: Number(prevWeekSum.toFixed(1)),
    weeklyRampPct,
    monotony,
    monotonyAlert,
    lowBaselineSpike,
    weeklyRampAlert,
    status,
    series,
  };
}

/**
 * 分模組 sRPE 內部負荷：L_int = sum(RPE_k * Dur_k)
 * 扣除等待時間、課後 20–30 分鐘填報；新生 4–6 週校準期
 */
export function calcSessionSrpe(blocks = [], { weeksInProgram = 8 } = {}) {
  const list = Array.isArray(blocks) ? blocks : [];
  let totalLoad = 0;
  let totalMin = 0;

  for (const b of list) {
    const rpe = Math.max(0, Math.min(10, Number(b?.rpe) || 0));
    const dur = Math.max(0, Number(b?.durationMin) || 0);
    totalLoad += rpe * dur;
    totalMin += dur;
  }

  const noviceCalibration = Number(weeksInProgram) < 6;
  return {
    srpeLoad: Number(totalLoad.toFixed(1)),
    totalMin: Number(totalMin.toFixed(1)),
    noviceCalibration,
    note: noviceCalibration
      ? '新生前 4–6 週還在習慣怎麼打分數，請搭配現場觀察。'
      : null,
  };
}

/**
 * 跳部加權增強式觸地負荷 (PVL)
 * PVL_day = sum(Sets * Contacts * WF)，WF 範圍 0.80–4.00（1 趟全程三級跳 = 12 WU）
 * 上限：Pre-PHV <= 90、Circa-PHV <= 150、Post-PHV <= 220 WU；週增幅 > 25% 紅燈
 */
export function calcDailyPvl(
  items = [],
  { maturityStage = 'circa', capMultiplier = 1.0, prevWeekPvl = null, thisWeekPvl = null } = {}
) {
  const list = Array.isArray(items) ? items : [];
  let dailyPvl = 0;
  let totalContacts = 0;

  for (const it of list) {
    const sets = Math.max(0, Number(it?.sets) || 0);
    const contacts = Math.max(0, Number(it?.contacts) || 0);
    const rawWf = Number(it?.weightFactor ?? it?.wf);
    const wf = Number.isFinite(rawWf) ? Math.min(4.0, Math.max(0.8, rawWf)) : 1.0;
    dailyPvl += sets * contacts * wf;
    totalContacts += sets * contacts;
  }

  const baseCap = PVL_DAILY_CAPS[maturityStage] || PVL_DAILY_CAPS.circa;
  const effectiveCap = Math.round(baseCap * (Number(capMultiplier) > 0 ? Number(capMultiplier) : 1));
  const exceedsDailyCap = dailyPvl > effectiveCap;
  const weeklyRampPct =
    Number(prevWeekPvl) > 0 && Number.isFinite(Number(thisWeekPvl))
      ? Number((((Number(thisWeekPvl) - Number(prevWeekPvl)) / Number(prevWeekPvl)) * 100).toFixed(1))
      : null;
  const weeklyRampRed = weeklyRampPct != null && weeklyRampPct > 25;

  const status = exceedsDailyCap || weeklyRampRed ? 'red' : dailyPvl > effectiveCap * 0.85 ? 'amber' : 'green';
  return {
    dailyPvl: Number(dailyPvl.toFixed(1)),
    totalContacts,
    baseCap,
    effectiveCap,
    exceedsDailyCap,
    weeklyRampPct,
    weeklyRampRed,
    status,
    warning: exceedsDailyCap
      ? `單日 PVL (${dailyPvl.toFixed(0)} WU) 超過 ${maturityStage.toUpperCase()}-PHV 安全上限 (${effectiveCap} WU)。`
      : weeklyRampRed
      ? `本週 PVL 增幅 +${weeklyRampPct}% 超過 25% 紅線。`
      : null,
  };
}

/**
 * 短跑外部負荷：HSSD_90 與非線性強度加權負荷 (SEL)
 * SEL = 0.25*D60_79 + 0.60*D80_89 + 1.00*D90_94 + 1.50*D95+
 * 連 10–14 天 N95 = 0 亮去適應黃燈；週極速距增量 > +100m 或 48h 內連 2 堂極速課亮紅燈
 */
export function calcSprintExternalLoad({
  d60_79 = 0,
  d80_89 = 0,
  d90_94 = 0,
  d95Plus = 0,
  daysSinceLast95 = 0,
  prevWeekD95 = 0,
  thisWeekD95 = 0,
  maxVSessionsLast48h = 0,
} = {}) {
  const a = Math.max(0, Number(d60_79) || 0);
  const b = Math.max(0, Number(d80_89) || 0);
  const c = Math.max(0, Number(d90_94) || 0);
  const d = Math.max(0, Number(d95Plus) || 0);

  const sel = Number((0.25 * a + 0.6 * b + 1.0 * c + 1.5 * d).toFixed(1));
  const hssd90 = Number((c + d).toFixed(1));
  const weekD95Delta = Number(((Number(thisWeekD95) || d) - (Number(prevWeekD95) || 0)).toFixed(1));

  const detrainingAlert = Number(daysSinceLast95) >= 10 && d === 0;
  const spikeOver100m = Number(prevWeekD95) > 0 && weekD95Delta > 100;
  const doubleMaxV48h = Number(maxVSessionsLast48h) >= 2;

  const warnings = [];
  if (doubleMaxV48h) warnings.push('48 小時內排了 2 堂以上全速跑，腿後很容易拉傷！');
  if (spikeOver100m) warnings.push(`本週 ≥95% 全速跑距離多了 ${weekD95Delta}m（> +100m 紅線），請控制衝刺總量。`);
  if (detrainingAlert) warnings.push(`已連續 ${daysSinceLast95} 天沒有全速跑，先跑 1–2 趟不用全力的 Flying Run，再恢復全速。`);

  const status = doubleMaxV48h || spikeOver100m ? 'red' : detrainingAlert ? 'amber' : 'green';
  return {
    sel,
    hssd90,
    d95Plus: d,
    weekD95Delta,
    detrainingAlert,
    spikeOver100m,
    doubleMaxV48h,
    status,
    warnings,
  };
}

/**
 * 由訓練紀錄陣列彙算三軌獨立 EWMA (sRPE / PVL / SEL)
 */
function nextDateKey(key) {
  const d = new Date(`${key}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

/** 一天一個值、沒紀錄的日子補 0，再算 7/28 天。rows：[{ date, value }] */
export function calcDailyTrack(rows = [], { endDate = '', ...options } = {}) {
  const byDate = new Map();
  for (const { date, value } of rows) {
    const d = String(date || '').slice(0, 10);
    if (/^\d{4}-\d{2}-\d{2}$/.test(d)) byDate.set(d, (byDate.get(d) || 0) + (Number(value) || 0));
  }
  const days = [...byDate.keys()].sort();
  const values = [];
  const end = days.length && endDate > days[days.length - 1] ? endDate : days[days.length - 1];
  for (let d = days[0]; d && d <= end && values.length < 4000; d = nextDateKey(d)) values.push(byDate.get(d) || 0);
  return calcEwmaTrack(values, options);
}

export function computeThreeTrackEwma(trainingLogs = [], options = {}) {
  const logs = Array.isArray(trainingLogs) ? trainingLogs : [];
  const byDate = new Map();

  for (const log of logs) {
    const d = String(log.date || log.log_date || '').slice(0, 10);
    if (!d) continue;
    const prev = byDate.get(d) || { srpe: 0, pvl: 0, sel: 0, hssd90: 0 };
    const srpeVal =
      // 沒回報強度的課不計入主觀負荷；舊紀錄留下的推估負荷也不採用
      (log.cr10 === null ? 0 : Number(log.srpeLoad ?? log.srpe_load)) ||
      (Number(log.cr10) > 0 && Number(log.durationMin) > 0 ? Number(log.cr10) * Number(log.durationMin) : 0);
    prev.srpe += srpeVal;
    prev.pvl += Number(log.plyoPvl ?? log.plyo_pvl) || 0;
    prev.sel += Number(log.sprintSel ?? log.sprint_sel) || 0;
    prev.hssd90 += Number(log.sprintHssd90 ?? log.sprint_hssd_90) || 0;
    byDate.set(d, prev);
  }

  // v4.2 試驗版：補齊沒有紀錄的日子（以 0 計），讓「近 7 天」「上週總量」與 EWMA 都以日曆天計算，
  // 而不是「最近 7 筆紀錄」。原本休息日不存在，週增幅與比值會失真。
  const loggedDates = Array.from(byDate.keys()).sort();
  const dates = [];
  if (loggedDates.length) {
    const first = loggedDates[0];
    const lastLogged = loggedDates[loggedDates.length - 1];
    const end =
      /^\d{4}-\d{2}-\d{2}$/.test(String(options.endDate || '')) && options.endDate > lastLogged
        ? options.endDate
        : lastLogged;
    for (let d = first; d <= end && dates.length < 4000; d = nextDateKey(d)) dates.push(d);
  }
  const zero = { srpe: 0, pvl: 0, sel: 0, hssd90: 0 };
  const srpeVals = dates.map((d) => (byDate.get(d) || zero).srpe);
  const pvlVals = dates.map((d) => (byDate.get(d) || zero).pvl);
  const selVals = dates.map((d) => (byDate.get(d) || zero).sel);

  return {
    dates,
    loggedDaysCount: loggedDates.length,
    daysCount: dates.length,
    srpe: calcEwmaTrack(srpeVals, { weeklyRampCapPct: 25, lowChronicFloor: 80, ...options.srpe }),
    pvl: calcEwmaTrack(pvlVals, { weeklyRampCapPct: 25, lowChronicFloor: 30, ...options.pvl }),
    sel: calcEwmaTrack(selVals, { weeklyRampCapPct: 25, lowChronicFloor: 40, ...options.sel }),
    latestHssd90: dates.length > 0 ? (byDate.get(dates[dates.length - 1]) || zero).hssd90 : 0,
  };
}
