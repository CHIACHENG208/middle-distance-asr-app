import { fmtPaceKm, fmtTime } from './physiology';
import {
  computeHooperIndex,
  computeHooperReadinessPenalty,
  computeSessionLoad,
  computeSrpeDistribution,
  detectHasWearableData,
} from './loadEngine';
import { calcDailyTrack, computeThreeTrackEwma } from './core/ewmaLoad';
import { unifyLoadRatio } from './core/loadUnification';
import { decideDailyAction, hasRecentReport, noReportText } from './core/dailyAction';
import { mergeTrainingSessions, summarizeRpeCoverage } from './core/sessionMerge';
import { orchestrateReadiness } from './core/readinessOrchestrator';
import { recoveryInputs, staleAnswers } from '../features/checkin/dailyChecks';
import { toNumberOrNull } from '../utils/nullableNumber';
import { addDaysToDateKey, todayTaipei } from '../utils/taipeiDate';

import { collectMorningReadings, evaluateHrvTrend, evaluateRhr } from './core/hrvMonitor';

export { detectHasWearableData, computeHooperIndex, computeSrpeDistribution };

/**
 * 補齊選手檔案之 28 項進階生理監測、睡眠、裝備與個人最佳紀錄預設值（向下相容 localStorage）
 */
export function normalizeAthleteTelemetry(athlete) {
  const isEndurance = athlete.mainEvent === '1500m' || athlete.mainEvent === '5000m';
  const defaultAge = 14;
  const defaultRhr = isEndurance ? 52 : 54;

  return {
    ...athlete,
    groupId: athlete.groupId || athlete.group_id || 'distance',
    specialtyMetrics:
      athlete.specialtyMetrics && typeof athlete.specialtyMetrics === 'object'
        ? athlete.specialtyMetrics
        : athlete.specialty_metrics && typeof athlete.specialty_metrics === 'object'
          ? athlete.specialty_metrics
          : {},
    grade: athlete.grade || '國二',
    mssStatus: athlete.mssStatus || 'measured',
    vdotRef: Number(athlete.vdotRef) > 0 ? Number(athlete.vdotRef) : null,
    personalBests: Array.isArray(athlete.personalBests) ? athlete.personalBests : [],
    sex: athlete.sex || 'male',
    age: Number(athlete.age) > 0 ? Number(athlete.age) : defaultAge,
    // 沒量過就是 null：體重百分比的負重、跳高助跑標記、成熟度都不能用猜的身高體重
    heightCm: Number(athlete.heightCm) > 0 ? Number(athlete.heightCm) : null,
    heightMeasured: Number(athlete.heightCm) > 0,
    weightKg: Number(athlete.weightKg) > 0 ? Number(athlete.weightKg) : null,
    rhrBaseline: Number(athlete.rhrBaseline) > 0 ? Number(athlete.rhrBaseline) : defaultRhr,
    // A3：標示安靜心率是否為實測；未實測時 rhrBaseline 只是 TRIMP／心率區間的估計值，不用於晨間判讀
    // 同一份資料會被整理不只一次：第一次補上的估計值，第二次不能被當成量過的
    rhrBaselineMeasured: Number(athlete.rhrBaseline) > 0 && !(athlete.rhrBaselineMeasured === false && [52, 54].includes(Number(athlete.rhrBaseline))),
    hrMaxMeasured: Number(athlete.hrMaxMeasured) > 0 ? Number(athlete.hrMaxMeasured) : null,
    cpWatts: Number(athlete.cpWatts) > 0 ? Number(athlete.cpWatts) : 0,
    sleep: {
      score: athlete.sleep?.score ?? null,
      hours: athlete.sleep?.hours ?? null,
      measuredOn: athlete.sleep?.measuredOn || '',
    },
    environment: {
      tempC: athlete.environment?.tempC ?? 23.0,
      humidityPct: athlete.environment?.humidityPct ?? 68,
    },
    hrv: {
      mean60: Number(athlete.hrv?.mean60) > 0 ? Number(athlete.hrv.mean60) : null,
      sd60: Number(athlete.hrv?.sd60) > 0 ? Number(athlete.hrv.sd60) : null,
      todayRmssd: athlete.hrv?.todayRmssd ?? null,
      todayRhr: athlete.hrv?.todayRhr ?? null,
      measuredOn: athlete.hrv?.measuredOn || '',
      wellnessHistory: Array.isArray(athlete.hrv?.wellnessHistory)
        ? athlete.hrv.wellnessHistory
        : [],
    },
    aerobicTest: {
      half1PaceSec: athlete.aerobicTest?.half1PaceSec ?? 0,
      half1Hr: athlete.aerobicTest?.half1Hr ?? 0,
      half2PaceSec: athlete.aerobicTest?.half2PaceSec ?? 0,
      half2Hr: athlete.aerobicTest?.half2Hr ?? 0,
      gapActualPaceSec: athlete.aerobicTest?.gapActualPaceSec ?? 0,
      gapGradePct: athlete.aerobicTest?.gapGradePct ?? 0,
    },
    biomechanics: {
      paceSecPerKm: athlete.biomechanics?.paceSecPerKm ?? 0,
      cadenceSpm: athlete.biomechanics?.cadenceSpm ?? 0,
      gctMs: athlete.biomechanics?.gctMs ?? 0,
      gctBalanceLeftPct: athlete.biomechanics?.gctBalanceLeftPct ?? 50.0,
      voCm: athlete.biomechanics?.voCm ?? 0,
      powerW: athlete.biomechanics?.powerW ?? 0,
      strydLssOverride: athlete.biomechanics?.strydLssOverride ?? null,
    },
    subjective: {
      // 沒回報就是 null，不以「最輕鬆／不痠」代填（U1）
      borg: athlete.subjective?.borg ?? null,
      cr10: athlete.subjective?.cr10 ?? null,
      durationMin: athlete.subjective?.durationMin ?? null,
      doms: athlete.subjective?.doms ?? null,
      avgHr: athlete.subjective?.avgHr ?? null,
    },
    hooper: athlete.hooper && typeof athlete.hooper === 'object' ? athlete.hooper : {},
    hasPin: Boolean(athlete.hasPin ?? athlete.has_pin ?? false),
    gear: Array.isArray(athlete.gear) ? athlete.gear : [],
    injuryStatus: Array.isArray(athlete.injuryStatus)
      ? athlete.injuryStatus
      : [
          { part: '阿基里斯腱', level: 'normal', note: '' },
          { part: '膕繩肌 (腿後)', level: 'normal', note: '' },
          { part: '脛骨內側 / 小腿', level: 'normal', note: '' },
          { part: '足底筋膜 / 踝關節', level: 'normal', note: '' },
        ],
    pmcInitial: {
      ctl: Number.isFinite(Number(athlete.pmcInitial?.ctl)) ? Number(athlete.pmcInitial.ctl) : 0,
      atl: Number.isFinite(Number(athlete.pmcInitial?.atl)) ? Number(athlete.pmcInitial.atl) : 0,
    },
    intervalsAthleteId: athlete.intervalsAthleteId || '',
    intervalsApiKey: athlete.intervalsApiKey || '',
    lastGarminSyncAt: athlete.lastGarminSyncAt || null,
    trainingLog: Array.isArray(athlete.trainingLog) ? athlete.trainingLog : [],
  };
}

// ==========================================
// 1. 體能與疲勞模型 (PMC): TRIMP, CTL, ATL, TSB, ACWR
// ==========================================

/**
 * Banister TRIMP（男女分式版本）
 * Male:   t * dHR * 0.64 * exp(1.92 * dHR)
 * Female: t * dHR * 0.86 * exp(1.67 * dHR)
 */
export function calcTrimp(durationMin, avgHr, rhr, hrMax, sex = 'male') {
  const dur = Number(durationMin);
  if (!Number.isFinite(dur) || dur <= 0 || !Number.isFinite(avgHr) || hrMax <= rhr) {
    return 0;
  }
  const deltaHr = Math.max(0, Math.min(1, (avgHr - rhr) / (hrMax - rhr)));
  const a = sex === 'female' ? 0.86 : 0.64;
  const b = sex === 'female' ? 1.67 : 1.92;
  return dur * deltaHr * a * Math.exp(b * deltaHr);
}

const CROSS_SPORT = /^(Ride|VirtualRide|Swim|Walk|Hike)$/i;
const CROSS_SPORT_CAP = 180;

/**
 * 精確指數衰減 PMC 模擬器（CTL tau=42d, ATL tau=7d）
 */
export function simulatePmc(
  logs,
  initialCtl = 55,
  initialAtl = 55,
  rhr = 48,
  hrMax = 193,
  sex = 'male',
  options = {}
) {
  const loadMode = options?.loadMode === 'srpe' ? 'srpe' : 'auto';
  const kCtl = 1 - Math.exp(-1 / 42);
  const kAtl = 1 - Math.exp(-1 / 7);

  // v4.2 試驗版（A3）：起點預設 0，不再用 55 的任意起點；並改為「逐日」衰減，
  // 沒有紀錄的休息日也會正確衰減（原本只在有紀錄的日子更新）。
  const seeded = Number(initialCtl) > 0;
  let ctl = Number.isFinite(Number(initialCtl)) ? Number(initialCtl) : 0;
  let atl = Number.isFinite(Number(initialAtl)) ? Number(initialAtl) : 0;

  const sorted = [...(Array.isArray(logs) ? logs : [])]
    .filter((e) => /^\d{4}-\d{2}-\d{2}/.test(String(e?.date || '')))
    .sort((a, b) => String(a.date).localeCompare(String(b.date)));
  let hrSessions = 0;
  let srpeSessions = 0;

  const loadsByEntry = sorted.map((entry) => {
    const load = computeSessionLoad(entry, calcTrimp, { rhr, hrMax, sex, loadMode });
    // 騎車、游泳、走路對跑步的負擔不同，一次最多算 180，免得一趟長途單車蓋過整週跑步（起始值）
    const crossOver = CROSS_SPORT.test(String(entry?.activityType || '')) && load.loadSource === 'HR' && Number(load.effectiveLoad) > CROSS_SPORT_CAP;
    const cappedEffective = crossOver ? CROSS_SPORT_CAP : load.effectiveLoad;
    if (load.loadSource === 'HR') hrSessions += 1;
    else if (cappedEffective > 0) srpeSessions += 1;
    return { ...load, effectiveLoad: cappedEffective };
  });
  const dailyLoad = new Map();
  sorted.forEach((entry, i) => {
    const key = String(entry.date).slice(0, 10);
    dailyLoad.set(key, (dailyLoad.get(key) || 0) + (Number(loadsByEntry[i].effectiveLoad) || 0));
  });

  const firstKey = sorted.length ? String(sorted[0].date).slice(0, 10) : null;
  const lastLogKey = sorted.length ? String(sorted[sorted.length - 1].date).slice(0, 10) : null;
  const requestedEnd = /^\d{4}-\d{2}-\d{2}$/.test(String(options?.endDate || '')) ? options.endDate : null;
  const endKey = requestedEnd && lastLogKey && requestedEnd > lastLogKey ? requestedEnd : lastLogKey;

  const dayState = new Map();
  const dayList = [];
  if (firstKey && endKey) {
    for (let key = firstKey; key <= endKey; key = addDaysToDateKey(key, 1)) {
      const load = dailyLoad.get(key) || 0;
      ctl = ctl + (load - ctl) * kCtl;
      atl = atl + (load - atl) * kAtl;
      dayState.set(key, { ctl, atl });
      dayList.push(key);
      if (dayList.length > 4000) break; // 安全上限
    }
  }
  const daysOfData = dayList.length;
  const buildingPhase = !seeded && daysOfData < 28;

  const history = [];
  sorted.forEach((entry, i) => {
    const load = loadsByEntry[i];
    const st = dayState.get(String(entry.date).slice(0, 10)) || { ctl, atl };
    const tsb = st.ctl - st.atl;
    const acwr = st.ctl > 0 ? st.atl / st.ctl : 0;

    // 只有連續跑步才計算有氧效率 EF；排除重訓／自行車與穿插走路休息把步頻拉垮 (<152 spm) 的間歇紀錄
    const distKm = Number(entry.distanceKm) || 0;
    const durMin = Number(entry.durationMin) || 0;
    const speedMpm = distKm > 0 && durMin > 0 ? (distKm * 1000) / durMin : 0;
    const isNonRun = /^(WeightTraining|Ride|VirtualRide|Swim|Walk)$/i.test(String(entry.activityType || ''));
    const cadOk = !(Number(entry.cadenceSpm) > 0) || Number(entry.cadenceSpm) >= 152;
    const sessionEf =
      !isNonRun && cadOk && speedMpm > 0 && Number(entry.avgHr) > 80
        ? Number((speedMpm / Number(entry.avgHr)).toFixed(2))
        : null;

    history.push({
      ...entry,
      distanceKm: distKm > 0 ? Number(distKm.toFixed(2)) : null,
      sessionEf,
      trimp: load.trimp,
      srpeLoad: load.srpeLoad,
      normalizedSrpe: load.normalizedSrpe,
      effectiveLoad: load.effectiveLoad,
      loadSource: load.loadSource,
      ctl: Number(st.ctl.toFixed(1)),
      atl: Number(st.atl.toFixed(1)),
      tsb: Number(tsb.toFixed(1)),
      acwr: Number(acwr.toFixed(2)),
    });
  });

  const lastEntry = history[history.length - 1];
  const lastRpeEntry = [...history].reverse().find((h) => h.srpeLoad !== null);
  const latest = {
    ctl: Number(ctl.toFixed(1)),
    atl: Number(atl.toFixed(1)),
    tsb: Number((ctl - atl).toFixed(1)),
    acwr: ctl > 0 ? Number((atl / ctl).toFixed(2)) : 0,
    trimp: lastEntry?.trimp ?? 0,
    srpeLoad: lastRpeEntry?.srpeLoad ?? null,
    effectiveLoad: lastEntry?.effectiveLoad ?? 0,
    loadSource: lastEntry?.loadSource ?? 'sRPE',
  };

  const weekAgoKey = endKey ? addDaysToDateKey(endKey, -7) : null;
  const weekAgo = weekAgoKey ? dayState.get(weekAgoKey) : null;
  const weeklyCtlDelta = weekAgo ? Number((latest.ctl - weekAgo.ctl).toFixed(1)) : 0;

  let acwrStatus = 'green';
  let acwrLabel = '負荷變化平穩 (0.80–1.30)';
  if (latest.acwr > 1.5) {
    acwrStatus = 'red';
    acwrLabel = '近期負荷大幅增加 (>1.50)';
  } else if (latest.acwr > 1.3) {
    acwrStatus = 'amber';
    acwrLabel = '近期負荷增加 (1.30–1.50)';
  } else if (latest.acwr < 0.8 && latest.ctl > 10) {
    acwrStatus = 'amber';
    acwrLabel = '近期負荷偏低 (<0.80)';
  }
  if (buildingPhase) {
    acwrStatus = 'pending';
    acwrLabel = `建立期（已累積 ${daysOfData}/28 天），負荷變化暫不判讀`;
  }

  let tsbStatus = 'green';
  let tsbLabel = '體能和疲勞差不多，可以正常練';
  if (latest.tsb < -25) {
    tsbStatus = 'red';
    tsbLabel = '太累了 (<-25)';
  } else if (latest.tsb < -12) {
    tsbStatus = 'amber';
    tsbLabel = '比較累，注意恢復';
  } else if (latest.tsb >= 5 && latest.tsb <= 20) {
    tsbStatus = 'green';
    tsbLabel = '疲勞退了，適合比賽';
  }
  if (buildingPhase) {
    tsbStatus = 'pending';
    tsbLabel = '紀錄還不夠，先不判斷';
  }

  const primaryLoadSource =
    loadMode === 'srpe' ? 'sRPE' : hrSessions > 0 ? 'HR' : 'sRPE';

  return {
    history,
    ctl: latest.ctl,
    atl: latest.atl,
    tsb: latest.tsb,
    acwr: latest.acwr,
    latestTrimp: latest.trimp,
    latestEffectiveLoad: latest.effectiveLoad ?? latest.trimp,
    latestSrpeLoad: latest.srpeLoad ?? null,
    loadMode,
    primaryLoadSource,
    hrSessions,
    srpeSessions,
    weeklyCtlDelta,
    daysOfData,
    buildingPhase,
    acwrStatus,
    acwrLabel,
    tsbStatus,
    tsbLabel,
  };
}

// ==========================================
// 2. 有氧耐力與心血管效率: EF, Pa:Hr %, GAP, HRmax, HRR
// ==========================================

export function calcTanakaHrMax(age) {
  const a = Number(age);
  if (!Number.isFinite(a) || a <= 0) return 193;
  return Math.round(208 - 0.7 * a);
}

export function calcKarvonenZones(hrMax, rhr) {
  const hrr = Math.max(1, hrMax - rhr);
  const bpm = (pct) => Math.round(rhr + hrr * pct);
  return {
    hrMax,
    rhr,
    hrr,
    zones: [
      { id: 'Z1', name: '主動恢復 (Z1)', pctText: '< 59% HRR', low: rhr, high: bpm(0.59) },
      { id: 'Z2', name: '有氧耐力 (Z2)', pctText: '59–74% HRR', low: bpm(0.59), high: bpm(0.74) },
      { id: 'Z3', name: '節奏配速 (Z3)', pctText: '74–84% HRR', low: bpm(0.74), high: bpm(0.84) },
      { id: 'Z4', name: '乳酸閾值 (Z4)', pctText: '84–88% HRR', low: bpm(0.84), high: bpm(0.88) },
      { id: 'Z5', name: '無氧最大攝氧 (Z5)', pctText: '88–100% HRR', low: bpm(0.88), high: hrMax },
    ],
  };
}

export function calcEfAndDecoupling(half1PaceSec, half1Hr, half2PaceSec, half2Hr) {
  if (!(half1PaceSec > 0) || !(half1Hr > 0) || !(half2PaceSec > 0) || !(half2Hr > 0)) {
    return { ef1: 0, ef2: 0, overallEf: 0, paHrPct: 0, status: 'pending', label: '數據不足' };
  }
  const v1Mpm = 60000 / half1PaceSec;
  const v2Mpm = 60000 / half2PaceSec;
  const ef1 = v1Mpm / half1Hr;
  const ef2 = v2Mpm / half2Hr;
  const overallEf = (ef1 + ef2) / 2;
  const paHrPct = ((ef1 - ef2) / ef1) * 100;

  let status = 'green';
  let label = '有氧穩定 (<3.5%)';
  if (paHrPct > 5.0) {
    status = 'red';
    label = '後段解耦偏高 (>5.0%)';
  } else if (paHrPct >= 3.5) {
    status = 'amber';
    label = '臨界範圍 (3.5–5.0%)';
  }

  return {
    ef1: Number(ef1.toFixed(3)),
    ef2: Number(ef2.toFixed(3)),
    overallEf: Number(overallEf.toFixed(2)),
    paHrPct: Number(paHrPct.toFixed(2)),
    status,
    label,
  };
}

/**
 * Minetti et al. (2002) 五次多項式代謝耗能與 GAP 換算
 */
export function minettiEnergyCost(gradeDecimal) {
  const g = Math.max(-0.45, Math.min(0.45, gradeDecimal));
  return (
    155.4 * Math.pow(g, 5) -
    30.4 * Math.pow(g, 4) -
    43.3 * Math.pow(g, 3) +
    46.3 * Math.pow(g, 2) +
    19.5 * g +
    3.6
  );
}

export function calcMinettiGap(actualPaceSecPerKm, gradePct) {
  const clampedGrade = Math.max(-45, Math.min(45, Number(gradePct) || 0));
  if (!(actualPaceSecPerKm > 0)) {
    return {
      gradePct: clampedGrade,
      costJ: 3.6,
      costFactor: 1,
      gapSecPerKm: 0,
      gapFormatted: '--',
      actualFormatted: '--',
    };
  }
  const costJ = minettiEnergyCost(clampedGrade / 100);
  const costFactor = costJ / 3.6;
  const gapSecPerKm = actualPaceSecPerKm / costFactor;

  return {
    gradePct: clampedGrade,
    costJ: Number(costJ.toFixed(3)),
    costFactor: Number(costFactor.toFixed(3)),
    gapSecPerKm: Number(gapSecPerKm.toFixed(1)),
    gapFormatted: fmtPaceKm(1000 / gapSecPerKm),
    actualFormatted: fmtPaceKm(1000 / actualPaceSecPerKm),
  };
}

/**
 * Magnus-Tetens 露點溫度計算與台灣濕熱環境有氧配速修正
 */
export function calcDewPointAndHeatAdjust(tempC = 24, humidityPct = 70, basePaceSecPerKm = 240) {
  const T = Number(tempC) || 0;
  const RH = Math.max(5, Math.min(100, Number(humidityPct) || 50));
  const a = 17.27;
  const b = 237.7;
  const alpha = (a * T) / (b + T) + Math.log(RH / 100);
  const dewPointC = Number(((b * alpha) / (a - alpha)).toFixed(1));

  // 轉換為華氏溫濕指數 (Temp °F + DewPoint °F) 作為耐力配速折減實務基準
  const tempF = T * 1.8 + 32;
  const dewF = dewPointC * 1.8 + 32;
  const heatSum = tempF + dewF;

  let slowdownPct = 0;
  let status = 'green';
  let label = '無明顯熱壓力損耗';

  if (heatSum <= 105 && dewPointC < 16) {
    slowdownPct = 0;
    status = 'green';
    label = '涼爽理想條件（不需折減）';
  } else if (heatSum <= 120 || dewPointC < 18.5) {
    slowdownPct = 0.8;
    status = 'green';
    label = '輕微溫熱（有氧／閾值約降速 0.5–1%）';
  } else if (heatSum <= 135 || dewPointC < 21.5) {
    slowdownPct = 2.0;
    status = 'amber';
    label = '中度濕熱（閾值／長間歇建議降速 1.5–2.5%）';
  } else if (heatSum <= 150 || dewPointC < 24.5) {
    slowdownPct = 3.8;
    status = 'amber';
    label = '高度濕熱（長距離與閾值建議降速 3–4.5% 並強化補水）';
  } else {
    slowdownPct = 6.0;
    status = 'red';
    label = '極端濕熱警戒（建議降速 5–7% 或改室內／清晨執行）';
  }

  const adjustedSec = basePaceSecPerKm * (1 + slowdownPct / 100);

  return {
    tempC: T,
    humidityPct: RH,
    dewPointC,
    slowdownPct,
    status,
    label,
    basePaceFormatted: basePaceSecPerKm > 0 ? fmtPaceKm(1000 / basePaceSecPerKm) : '--',
    adjustedPaceFormatted: basePaceSecPerKm > 0 ? fmtPaceKm(1000 / adjustedSec) : '--',
    adjusted400Split: basePaceSecPerKm > 0 ? fmtTime((adjustedSec * 400) / 1000) : '--',
  };
}

// ==========================================
// 3. 自律神經與晨間恢復: HRV (rMSSD), 個人化寬容常模通道, RHR
// ==========================================

export function calcHrvSwc(
  hrvConfig = {},
  rhrBaseline = null,
  trainingLogs = [],
  options = { windowDays: 60 }
) {
  // v4.2 試驗版：改用 ln(rMSSD) 7 日平均對比個人範圍；基線不足一律「建立中」，不使用預設值
  const { windowDays = 60, swcFactor = 0.5, todayKey = todayTaipei() } = options || {};
  const readings = collectMorningReadings(hrvConfig?.wellnessHistory, trainingLogs);
  const hrv = evaluateHrvTrend(readings.hrv, {
    todayMs: hrvConfig?.todayRmssd,
    todayKey,
    windowDays,
    swcFactor,
  });
  const rhr = evaluateRhr(readings.rhr, {
    measuredBaseline: rhrBaseline,
    todayBpm: hrvConfig?.todayRhr,
    todayKey,
  });
  return { ...hrv, ...rhr };
}

// ==========================================
// 4. 生物力學與跑步動態: Cadence, Stride, GCT, GCT Bal, VO, VR%, LSS (Morin), Power
// ==========================================

export function calcBiomechanics(bio, weightKg = 62, heightCm = 176, cpWatts = 340) {
  const paceSec = Number(bio.paceSecPerKm);
  const cadenceSpm = Number(bio.cadenceSpm);
  const gctMs = Number(bio.gctMs);
  const voCm = Number(bio.voCm);
  const leftPct = Math.max(40, Math.min(60, Number(bio.gctBalanceLeftPct) || 50));
  const rightPct = Number((100 - leftPct).toFixed(1));
  const powerW = Number(bio.powerW) || 0;

  const speedMs = paceSec > 0 ? 1000 / paceSec : 0;
  const stepFreq = cadenceSpm > 0 ? cadenceSpm / 60 : 0;
  const strideM = stepFreq > 0 ? speedMs / stepFreq : 0;
  const vrPct = strideM > 0 ? (voCm / (strideM * 100)) * 100 : 0;

  // Morin et al. (2005) 正弦波下肢彈簧剛度模型
  const tc = gctMs / 1000;
  const tStep = stepFreq > 0 ? 1 / stepFreq : 0;
  const tf = tStep - tc;
  const g = 9.81;
  const legLengthM = 0.53 * (heightCm / 100);

  let fMaxN = null;
  let kLegKnM = null;
  let kVertKnM = null;

  const underRoot = legLengthM * legLengthM - Math.pow((speedMs * tc) / 2, 2);
  if (tf > 0.005 && tc > 0.05 && underRoot > 0 && weightKg > 20) {
    fMaxN = weightKg * g * (Math.PI / 2) * (tf / tc + 1);
    const dyC = (fMaxN * tc * tc) / (weightKg * Math.PI * Math.PI) - (g * tc * tc) / 8;
    const dL = legLengthM - Math.sqrt(underRoot) + dyC;
    if (dL > 0 && dyC > 0) {
      kLegKnM = Number(((fMaxN / dL) / 1000).toFixed(2));
      kVertKnM = Number(((fMaxN / dyC) / 1000).toFixed(1));
      fMaxN = Math.round(fMaxN);
    }
  }

  const vrStatus = vrPct <= 0 ? 'green' : vrPct < 6.5 ? 'green' : vrPct <= 8.0 ? 'amber' : 'red';
  const vrLabel =
    vrPct <= 0
      ? '待量測'
      : vrPct < 6.5
        ? '高效率 (<6.5%)'
        : vrPct <= 8.0
          ? '良好 (6.5–8.0%)'
          : '偏高 (>8.5%)';

  const balDiff = Math.abs(leftPct - 50);
  const gctBalStatus = balDiff <= 0.5 ? 'green' : balDiff <= 1.2 ? 'amber' : 'red';
  const gctBalLabel = balDiff <= 0.5 ? '左右對稱' : balDiff <= 1.2 ? '輕微不對稱' : '明顯偏移注意';

  const gctStatus = gctMs <= 0 ? 'green' : gctMs <= 205 ? 'green' : gctMs <= 240 ? 'amber' : 'red';
  const cadenceStatus =
    cadenceSpm <= 0 ? 'green' : cadenceSpm >= 175 ? 'green' : cadenceSpm >= 168 ? 'amber' : 'red';

  const wPerKg = weightKg > 0 && powerW > 0 ? Number((powerW / weightKg).toFixed(2)) : 0;
  const pctCp = cpWatts > 0 && powerW > 0 ? Number(((powerW / cpWatts) * 100).toFixed(1)) : null;

  return {
    speedMs: Number(speedMs.toFixed(2)),
    paceFormatted: paceSec > 0 ? fmtPaceKm(speedMs) : '--',
    cadenceSpm,
    cadenceStatus,
    strideM: Number(strideM.toFixed(2)),
    gctMs,
    gctStatus,
    gctBalanceLeftPct: Number(leftPct.toFixed(1)),
    gctBalanceRightPct: rightPct,
    gctBalStatus,
    gctBalLabel,
    voCm,
    vrPct: Number(vrPct.toFixed(2)),
    vrStatus,
    vrLabel,
    tfMs: tf > 0 ? Math.round(tf * 1000) : 0,
    fMaxN,
    kLegKnM,
    kVertKnM,
    effectiveLss: bio.strydLssOverride ? Number(bio.strydLssOverride) : kLegKnM,
    lssSource: bio.strydLssOverride ? '感測器讀值' : 'Morin (2005) 模型',
    powerW,
    wPerKg,
    cpWatts,
    pctCp,
  };
}

// ==========================================
// 5. 自覺強度與主觀負荷: Borg 6-20, CR-10, sRPE Load, DOMS
// ==========================================

export function calcSubjectiveLoad({ borg = null, cr10 = null, durationMin = null, doms = null, avgHr = null } = {}) {
  const rpe = toNumberOrNull(cr10);
  const minutes = toNumberOrNull(durationMin);
  const srpeLoad = rpe !== null && minutes !== null ? Math.round(rpe * minutes) : null;
  const borgEstHr = Math.round((Number(borg) || 6) * 10);
  const hrBorgMismatch = Number(borg) >= 16 && Number(avgHr) > 0 && borgEstHr - Number(avgHr) >= 20;

  let domsStatus = 'green';
  let domsLabel = '正常微痠適應 (1–2)';
  if (toNumberOrNull(doms) === null) {
    domsStatus = 'pending';
    domsLabel = '未回報';
  } else if (doms >= 4) {
    domsStatus = 'red';
    domsLabel = '高度痠痛警戒 (4–5)：避免衝刺與增強式跳躍';
  } else if (doms === 3) {
    domsStatus = 'amber';
    domsLabel = '中度痠痛 (3)：避免最大速度衝刺與跳躍，建議輕鬆跑恢復';
  }

  let srpeStatus = 'green';
  let srpeLabel = '日常／中等負荷';
  if (srpeLoad === null) {
    srpeStatus = 'pending';
    srpeLabel = '未回報強度';
  } else if (srpeLoad >= 600) {
    srpeStatus = 'amber';
    srpeLabel = '高訓練負荷 (≥600 AU)';
  }

  return {
    borg: toNumberOrNull(borg),
    borgEstHr: toNumberOrNull(borg) === null ? null : borgEstHr,
    hrBorgMismatch,
    avgHr: toNumberOrNull(avgHr),
    cr10: rpe,
    durationMin: minutes,
    srpeLoad,
    srpeStatus,
    srpeLabel,
    doms: toNumberOrNull(doms),
    domsStatus,
    domsLabel,
  };
}

// ==========================================
// 6. VDOT 跑力與五大配速區間 (Daniels & Gilbert)
// ==========================================

export function calcVdot(distM, timeSec) {
  if (!(distM > 0) || !(timeSec > 0)) return 0;
  const tMin = timeSec / 60;
  const vMpm = distM / tMin;
  const vo2 = -4.6 + 0.182258 * vMpm + 0.000104 * vMpm * vMpm;
  const pct =
    0.8 +
    0.1894393 * Math.exp(-0.012778 * tMin) +
    0.2989558 * Math.exp(-0.1932605 * tMin);
  return vo2 / pct;
}

export function speedFromVo2Ms(vo2) {
  const a = 0.000104;
  const b = 0.182258;
  const c = -(4.6 + vo2);
  const disc = b * b - 4 * a * c;
  if (disc < 0) return 0;
  const vMpm = (-b + Math.sqrt(disc)) / (2 * a);
  return vMpm / 60;
}

export function calcVdotZones(vdot) {
  if (!(vdot > 0)) return null;
  const range = (lowFrac, highFrac) => {
    const vLo = speedFromVo2Ms(vdot * lowFrac);
    const vHi = speedFromVo2Ms(vdot * highFrac);
    return {
      fastKm: fmtPaceKm(vHi),
      slowKm: fmtPaceKm(vLo),
      paceText: `${fmtPaceKm(vHi).replace('/km', '')}–${fmtPaceKm(vLo)}`,
      split400: `${fmtTime(400 / vHi)}–${fmtTime(400 / vLo)}`,
      split200: `${fmtTime(200 / vHi)}–${fmtTime(200 / vLo)}`,
    };
  };

  const tZone = range(0.83, 0.88);
  return {
    vdot: Number(vdot.toFixed(1)),
    E: { label: 'E 輕鬆跑 (59–74%)', ...range(0.59, 0.74) },
    M: { label: 'M 馬拉松 (75–84%)', ...range(0.75, 0.84) },
    T: { label: 'T 乳酸閾值 (83–88%)', ...tZone },
    I: { label: 'I 最大攝氧 (95–100%)', ...range(0.95, 1.0) },
    R: { label: 'R 速度反覆 (105–110%)', ...range(1.05, 1.1) },
    tPaceText: tZone.paceText,
  };
}

// ==========================================
// 7. 0–100 訓練準備度綜合評分與 60 分警示門檻
// ==========================================

/** 負荷變化能不能判讀：要過建立期，而且近 28 天至少七成課次有回報強度 */
function isLoadReadable(pmc) {
  return !pmc.buildingPhase && !pmc.loadUnreadable;
}

export function computeReadinessScore(
  { pmc = {}, hrv = {}, hooper = null, subjective = {}, sleepHours = 7.5, injuryStatus = [] },
  thresholds = { readinessAlert: 60, acwrDanger: 1.5, acwrWarning: 1.3 }
) {
  const acwrWarn =
    Number(thresholds.acwrWarning ?? thresholds.acwr_warning) > 0
      ? Number(thresholds.acwrWarning ?? thresholds.acwr_warning)
      : 1.3;
  const acwrDanger =
    Number(thresholds.acwrDanger ?? thresholds.acwr_danger) > acwrWarn
      ? Number(thresholds.acwrDanger ?? thresholds.acwr_danger)
      : 1.5;

  let score = 100;
  const factors = [];

  // 1. 個人化 HRV 偏差（有手錶）；若無手錶實測 HRV 則改由 Hooper Index 權重平滑補足
  const hrvUsable = hrv.hrvStatus && hrv.hrvStatus !== 'pending' && Number(hrv.rolling7d) > 0;
  if (hrvUsable && hrv.rolling7d < hrv.swcLow) {
    const refHalf = Math.max(1, Number(hrv.halfWidth) || 5);
    const dropRatio = (hrv.swcLow - hrv.rolling7d) / refHalf;
    const penalty = Math.min(25, Math.round(12 + dropRatio * 13));
    score -= penalty;
    factors.push({
      key: 'HRV',
      delta: -penalty,
      note: `HRV 7 日平均低於個人範圍 (${hrv.rolling7d} < ${hrv.swcLow} ms)`,
    });
  } else if (!hrvUsable && hooper?.hasData) {
    const hooperAdj = computeHooperReadinessPenalty(hooper);
    if (hooperAdj.penalty > 0) {
      score -= hooperAdj.penalty;
      factors.push({ key: 'Hooper', delta: -hooperAdj.penalty, note: hooperAdj.note });
    }
  }

  // 2. 靜息心率 RHR 飆升（最多扣 15 分）
  if (hrv.rhrDelta >= 5) {
    score -= 15;
    factors.push({ key: 'RHR', delta: -15, note: `早上心率比平常高 ${hrv.rhrDelta} bpm` });
  } else if (hrv.rhrDelta >= 3) {
    score -= 6;
    factors.push({ key: 'RHR', delta: -6, note: `晨間心率略升 +${hrv.rhrDelta} bpm` });
  }

  // 3. ACWR 急慢負荷比（最多扣 20 分）
  if (isLoadReadable(pmc) && pmc.acwr > acwrDanger) {
    score -= 20;
    factors.push({ key: 'ACWR', delta: -20, note: `近期負荷變化 ${pmc.acwr} 超過 ${acwrDanger}（大幅增加）` });
  } else if (isLoadReadable(pmc) && pmc.acwr > acwrWarn) {
    score -= 8;
    factors.push({ key: 'ACWR', delta: -8, note: `近期負荷變化 ${pmc.acwr}（增加中）` });
  }

  // 4. TSB 深度疲勞（最多扣 15 分）
  if (isLoadReadable(pmc) && pmc.tsb < -25) {
    score -= 15;
    factors.push({ key: 'TSB', delta: -15, note: `TSB ${pmc.tsb} 太累了` });
  } else if (isLoadReadable(pmc) && pmc.tsb < -15) {
    score -= 6;
    factors.push({ key: 'TSB', delta: -6, note: `TSB ${pmc.tsb} 累積疲勞` });
  }

  // 5. DOMS 肌肉痠痛（最多扣 20 分）
  if (subjective.doms >= 4) {
    score -= 20;
    factors.push({ key: 'DOMS', delta: -20, note: `DOMS 痠痛達 ${subjective.doms}/5` });
  } else if (subjective.doms === 3) {
    score -= 10;
    factors.push({ key: 'DOMS', delta: -10, note: 'DOMS 中度痠痛 (3/5)' });
  }

  // 6. 睡眠不足（低於 6.5 小時才扣分，最多扣 10 分）
  if (Number(sleepHours) > 0 && Number(sleepHours) < 6.5) {
    const penalty = Number(sleepHours) < 5.5 ? 10 : 5;
    score -= penalty;
    factors.push({ key: 'Sleep', delta: -penalty, note: `昨晚睡眠 ${sleepHours} 小時偏短` });
  }

  // 7. 傷病疼痛限制（回報疼痛扣 20 分）
  const painParts = Array.isArray(injuryStatus)
    ? injuryStatus.filter((i) => i?.level === 'pain')
    : [];
  if (painParts.length > 0) {
    score -= 20;
    factors.push({
      key: 'Injury',
      delta: -20,
      note: `${painParts.map((p) => p.part).join('、')}回報疼痛限制`,
    });
  }

  score = Math.max(0, Math.min(100, Math.round(score)));
  const alertLine = Number(thresholds.readinessAlert ?? thresholds.readiness_alert ?? 60);
  const isAlert = score < alertLine; // 嚴格低於警示門檻（預設 60 分）才觸發紅燈警示

  let level = 'good';
  let suggestedReadiness = 'good';
  let statusLabel = '狀態佳（照課表練）';

  if (isAlert) {
    level = 'alert';
    suggestedReadiness = 'fatigued';
    statusLabel = `準備度警戒（低於 ${alertLine} 分）：建議降量或轉為恢復課表`;
  } else if (score < 80) {
    level = 'normal';
    suggestedReadiness = 'normal';
    statusLabel = '狀態平穩（正常執行標準課表）';
  }

  return {
    score,
    alertLine,
    isAlert,
    level,
    suggestedReadiness,
    statusLabel,
    factors,
  };
}

export function evaluateReadinessSignals({
  pmc,
  hrv,
  hooper = null,
  subjective,
  sleep,
  injuryStatus = [],
  thresholds = {},
}) {
  const acwrWarn =
    Number(thresholds.acwrWarning ?? thresholds.acwr_warning) > 0
      ? Number(thresholds.acwrWarning ?? thresholds.acwr_warning)
      : 1.3;
  const acwrDanger =
    Number(thresholds.acwrDanger ?? thresholds.acwr_danger) > acwrWarn
      ? Number(thresholds.acwrDanger ?? thresholds.acwr_danger)
      : 1.5;

  const readiness = computeReadinessScore(
    {
      pmc,
      hrv,
      hooper,
      subjective,
      sleepHours: sleep?.hours ?? null,
      injuryStatus,
    },
    thresholds
  );

  // 彙整觀察項目；唯當綜合準備度嚴格低於 alertLine（預設 60 分）時才轉為紅燈警示，避免過度誤報
  const itemLevel = (rawLevel) => {
    if (readiness.isAlert) return rawLevel;
    return rawLevel === 'red' ? 'amber' : 'amber';
  };

  const alerts = [];

  if (subjective.doms >= 3) {
    alerts.push({
      level: itemLevel(subjective.doms >= 4 ? 'red' : 'amber'),
      source: 'DOMS',
      message: `DOMS 痠痛指數 ${subjective.doms}/5：留意高衝擊衝刺與增強式跳躍負荷。`,
    });
  }
  if (isLoadReadable(pmc) && pmc.acwr > acwrDanger) {
    alerts.push({
      level: itemLevel('red'),
      source: 'ACWR',
      message: `近期負荷變化 ${pmc.acwr.toFixed(2)} (>${acwrDanger.toFixed(2)})：近期負荷增幅偏快，建議檢視本週量。`,
    });
  } else if (isLoadReadable(pmc) && pmc.acwr > acwrWarn) {
    alerts.push({
      level: 'amber',
      source: 'ACWR',
      message: `近期負荷變化為 ${pmc.acwr.toFixed(2)} (${acwrWarn.toFixed(2)}–${acwrDanger.toFixed(2)})：注意控制週跑量增幅於 10–15% 內。`,
    });
  }
  if (isLoadReadable(pmc) && pmc.tsb < -25) {
    alerts.push({
      level: itemLevel('red'),
      source: 'TSB',
      message: `疲勞平衡 TSB 為 ${pmc.tsb} AU (<-25)：累積疲勞較深。`,
    });
  }
  if (hrv.hrvStatus === 'red') {
    alerts.push({
      level: itemLevel('red'),
      source: 'HRV / SWC',
      message: `晨間 HRV 7 日平均 (${hrv.rolling7d} ms) 明顯低於個人範圍 (${hrv.swcLow} ms)：留意恢復。`,
    });
  } else if (hrv.hrvStatus === 'pending' && hooper?.hasData && hooper.status !== 'green') {
    alerts.push({
      level: itemLevel(hooper.status === 'red' ? 'red' : 'amber'),
      source: 'Hooper 恢復',
      message: `晨間微問卷 Hooper 指數 ${hooper.total}/20（睡眠 ${hooper.sleep}、疲勞 ${hooper.fatigue}、壓力 ${hooper.stress}）：${hooper.label}。`,
    });
  }
  if (hrv.rhrStatus === 'red') {
    alerts.push({
      level: itemLevel('red'),
      source: 'RHR',
      message: `晨間靜息心率 (${hrv.todayRhr} bpm) 比平常高 ${hrv.rhrDelta} bpm：留意睡眠、水分補充與全身疲勞恢復。`,
    });
  }
  if (subjective.hrBorgMismatch) {
    alerts.push({
      level: 'amber',
      source: 'Borg / HR',
      message: `自覺強度偏高 (Borg ${subjective.borg}) 但平均心率偏低 (${subjective.avgHr} bpm)：留意是不是太累了。`,
    });
  }

  const painParts = injuryStatus.filter((i) => i.level === 'pain');
  if (painParts.length > 0) {
    alerts.push({
      level: itemLevel('red'),
      source: '傷病監控',
      message: `${painParts.map((p) => p.part).join('、')}回報疼痛限制，請調整高衝擊課表。`,
    });
  }

  const verdictStatus = readiness.isAlert ? 'red' : readiness.score < 80 ? 'normal' : 'green';

  return {
    readinessScore: readiness.score,
    alertLine: readiness.alertLine,
    isAlert: readiness.isAlert,
    level: readiness.level,
    verdictLabel: readiness.statusLabel,
    verdictStatus,
    suggestedReadiness: readiness.suggestedReadiness,
    hasRed: readiness.isAlert,
    hasAmber: !readiness.isAlert && (readiness.score < 80 || alerts.length > 0),
    factors: readiness.factors,
    alerts,
  };
}

/**
 * 解析外部匯出 CSV 訓練紀錄（相容 Garmin / Strava / Intervals.icu 常見欄位）
 */
export function parseExternalCsvActivities(csvText) {
  const lines = String(csvText || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return [];

  const splitRow = (row) => {
    const out = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < row.length; i++) {
      const ch = row[i];
      if (ch === '"') {
        inQuotes = !inQuotes;
      } else if (ch === ',' && !inQuotes) {
        out.push(cur.trim());
        cur = '';
      } else {
        cur += ch;
      }
    }
    out.push(cur.trim());
    return out;
  };

  const headers = splitRow(lines[0]).map((h) => h.toLowerCase());
  const findCol = (keywords) =>
    headers.findIndex((h) => keywords.some((kw) => h.includes(kw)));

  const idxDate = findCol(['date', '日期', 'start_date']);
  const idxTitle = findCol(['title', 'name', '標題', '名稱', '課表', 'description']);
  const idxDist = findCol(['distance', '距離']);
  const idxDur = findCol(['moving_time', 'elapsed_time', 'duration', 'time', '時間']);
  const idxAvgHr = findCol(['average_heartrate', 'avg hr', '平均心率', 'avg_hr', 'hr']);
  const idxMaxHr = findCol(['max_heartrate', 'max hr', '最大心率', 'max_hr']);
  const idxCad = findCol(['cadence', '步頻']);
  const idxGct = findCol(['ground contact', 'stance_time', 'gct', '觸地']);
  const idxVo = findCol(['vertical oscillation', 'vo', '垂直振幅']);
  const idxPwr = findCol(['power', 'watts', '功率']);

  const parseDurationMin = (raw) => {
    if (!raw) return null;
    if (raw.includes(':')) {
      const parts = raw.split(':').map(Number);
      if (parts.length === 3) return Math.round(parts[0] * 60 + parts[1] + parts[2] / 60);
      if (parts.length === 2) return Math.round(parts[0] + parts[1] / 60);
    }
    const n = Number(raw);
    if (!Number.isFinite(n) || n <= 0) return null;
    // 若大於 300 視為秒數（Strava / Intervals 匯出常為秒）
    return n > 300 ? Math.round(n / 60) : Math.round(n);
  };

  const results = [];
  for (let r = 1; r < lines.length; r++) {
    const cols = splitRow(lines[r]);
    if (cols.length < 2) continue;

    const rawDate = idxDate >= 0 ? cols[idxDate] : '';
    const dateMatch = rawDate.match(/\d{4}[-/]\d{1,2}[-/]\d{1,2}/);
    const date = dateMatch
      ? dateMatch[0].replace(/\//g, '-').replace(/-(\d)(?=-|$)/g, '-0$1')
      : todayTaipei();

    let distVal = idxDist >= 0 ? Number(cols[idxDist]) : 0;
    if (distVal > 400) distVal = distVal / 1000; // 公尺轉公里

    const durationMin = parseDurationMin(idxDur >= 0 ? cols[idxDur] : '');
    const avgHr = idxAvgHr >= 0 && Number(cols[idxAvgHr]) > 60 ? Math.round(Number(cols[idxAvgHr])) : null;
    const maxHr = idxMaxHr >= 0 && Number(cols[idxMaxHr]) > 80 ? Math.round(Number(cols[idxMaxHr])) : null;
    const cadenceSpm = idxCad >= 0 && Number(cols[idxCad]) > 50
      ? Number(cols[idxCad]) < 110
        ? Math.round(Number(cols[idxCad]) * 2) // 單腳步頻轉雙腳
        : Math.round(Number(cols[idxCad]))
      : null;

    results.push({
      id: `csv-${Date.now()}-${r}`,
      date,
      source: 'CSV 匯入',
      note: (idxTitle >= 0 && cols[idxTitle]) || '匯入跑步紀錄',
      distanceKm: distVal > 0 ? Number(distVal.toFixed(2)) : undefined,
      durationMin,
      avgHr,
      maxHr,
      cadenceSpm,
      gctMs: idxGct >= 0 && Number(cols[idxGct]) > 100 ? Math.round(Number(cols[idxGct])) : null,
      voCm: idxVo >= 0 && Number(cols[idxVo]) > 2 ? Number(Number(cols[idxVo]).toFixed(1)) : null,
      powerW: idxPwr >= 0 && Number(cols[idxPwr]) > 50 ? Math.round(Number(cols[idxPwr])) : null,
      // 檔案裡沒有自覺強度與痠痛，留空；不用心率或預設值代填（U1）
      cr10: null,
      doms: null,
    });
  }

  return results;
}

export function computeFullAthleteAnalytics(rawAthlete, options = {}) {
  const athlete = normalizeAthleteTelemetry(rawAthlete);
  const thresholds = options?.thresholds || {};
  // A4：內部負荷以 sRPE 為主軌；只有明確指定 'auto' 才混入心率 TRIMP
  const loadMode = options?.loadMode === 'auto' ? 'auto' : 'srpe';
  const endDate = options?.endDate || todayTaipei();
  const hrMax = athlete.hrMaxMeasured || calcTanakaHrMax(athlete.age);
  const hrMaxSource = athlete.hrMaxMeasured ? '實測最大值' : 'Tanaka 公式推估';
  const karvonen = calcKarvonenZones(hrMax, athlete.rhrBaseline);

  // U3：同一堂課的手錶紀錄與回報先合併，再計算負荷；athlete.trainingLog 仍保留原始紀錄
  const sessions = mergeTrainingSessions(athlete.trainingLog);
  const rpeCoverage = summarizeRpeCoverage(sessions, {
    fromKey: addDaysToDateKey(endDate, -27),
    toKey: endDate,
  });

  const rawPmc = simulatePmc(
    sessions,
    athlete.pmcInitial.ctl,
    athlete.pmcInitial.atl,
    athlete.rhrBaseline,
    hrMax,
    athlete.sex,
    { loadMode, endDate }
  );
  // A2：「近期負荷變化」統一採 EWMA 7/28 天。自動模式用同一套公式，只是每堂課的負荷可以來自心率
  const threeTrackEwma = computeThreeTrackEwma(sessions, { endDate });
  const useHr = loadMode === 'auto' && rawPmc.hrSessions > 0;
  const recentLoads = rawPmc.history.filter((h) => Number(h.durationMin) > 0 && String(h.date).slice(0, 10) >= addDaysToDateKey(endDate, -27) && String(h.date).slice(0, 10) <= endDate);
  const readable = recentLoads.filter((h) => Number(h.effectiveLoad) > 0).length;
  const pmc = unifyLoadRatio(rawPmc, threeTrackEwma, thresholds, rpeCoverage, useHr ? {
    autoTrack: calcDailyTrack(rawPmc.history.map((h) => ({ date: h.date, value: h.effectiveLoad })), { endDate, weeklyRampCapPct: 25, lowChronicFloor: 20 }),
    autoCoverage: { sessions: recentLoads.length, withRpe: readable, ratio: recentLoads.length ? readable / recentLoads.length : null },
  } : {});

  const ef = calcEfAndDecoupling(
    athlete.aerobicTest.half1PaceSec,
    athlete.aerobicTest.half1Hr,
    athlete.aerobicTest.half2PaceSec,
    athlete.aerobicTest.half2Hr
  );

  const gap = calcMinettiGap(
    athlete.aerobicTest.gapActualPaceSec,
    athlete.aerobicTest.gapGradePct
  );

  const heat = calcDewPointAndHeatAdjust(
    athlete.environment.tempC,
    athlete.environment.humidityPct,
    athlete.aerobicTest.half1PaceSec
  );

  const hrv = calcHrvSwc(athlete.hrv, athlete.rhrBaselineMeasured ? athlete.rhrBaseline : null, athlete.trainingLog, {
    // 後台「SD 倍數」滑桿沿用：預設 1.0 對應 0.5 × ln 標準差（Plews 建議的最小有意義變化）
    swcFactor: 0.5 * (Number(thresholds.hrv_sd_multiplier) > 0 ? Number(thresholds.hrv_sd_multiplier) : 1.0),
    windowDays: Number(thresholds.hrv_window_days) >= 7 ? Number(thresholds.hrv_window_days) : 60,
  });
  const biomechanics = calcBiomechanics(
    athlete.biomechanics,
    athlete.weightKg,
    athlete.heightCm,
    athlete.cpWatts
  );
  const subjective = calcSubjectiveLoad(athlete.subjective);
  const hasWearableData = detectHasWearableData(athlete);
  const answers = recoveryInputs(athlete, endDate);
  let hooper = computeHooperIndex(answers.direct, answers.logs);
  // 之後還有回報、四題卻隔太久沒答：趨勢留著，不拿來講今天
  if (hooper.latestDate && staleAnswers(hooper.latestDate, answers.logs, endDate)) hooper = { ...computeHooperIndex({}, []), history: hooper.history };
  const srpeDistribution = computeSrpeDistribution(pmc.history);

  const vdot800Val = calcVdot(800, athlete.target800Sec);
  const vdot1500Val = calcVdot(1500, athlete.target1500Sec);
  const primaryVdotDist = athlete.mainEvent === '1500m' ? 1500 : 800;
  const primaryVdotTime =
    athlete.mainEvent === '1500m' ? athlete.target1500Sec : athlete.target800Sec;
  const vdotPrimary = calcVdotZones(calcVdot(primaryVdotDist, primaryVdotTime));
  const vdot1500 = calcVdotZones(vdot1500Val);
  const vdot800 = calcVdotZones(vdot800Val);

  const baseReadinessEval = evaluateReadinessSignals({
    pmc,
    hrv,
    hooper,
    subjective,
    sleep: athlete.sleep,
    injuryStatus: athlete.injuryStatus,
    thresholds,
  });

  const orchestratedReadiness = orchestrateReadiness({
    baseReadinessScore: baseReadinessEval.readinessScore,
    redflags: athlete.redflags || athlete.specialtyMetrics?.redflags || {},
    maturity:
      athlete.age && athlete.heightMeasured
        ? { ageYears: athlete.age, heightCm: athlete.heightCm, sex: athlete.sex }
        : null,
    cmjDropPct: athlete.specialtyMetrics?.cmjDropPct ?? null,
    rjtDropPct: athlete.specialtyMetrics?.rjtDropPct ?? null,
    rjtMdcExceeded: Boolean(athlete.specialtyMetrics?.rjtMdcExceeded),
    hooperInput: hooper?.complete
      ? {
          sleepNeg: hooper.sleep,
          fatigue: hooper.fatigue,
          doms: hooper.doms,
          stress: hooper.stress,
          scaleMax: 5,
        }
      : null,
    threeTrackEwma,
  });

  // 沒有近期回報也沒有可判讀的 HRV 時，舊分數會停在 100；改標示為沒有依據，畫面顯示「—」
  const hasEvidence =
    hasRecentReport(athlete.trainingLog, endDate) || Boolean(hrv.hrvStatus && hrv.hrvStatus !== 'pending');
  if (!hasEvidence && !baseReadinessEval.isAlert) {
    baseReadinessEval.verdictLabel = noReportText(athlete, endDate);
    baseReadinessEval.verdictStatus = 'normal';
  }
  baseReadinessEval.hasEvidence = hasEvidence;
  baseReadinessEval.scoreText = hasEvidence ? String(baseReadinessEval.readinessScore) : '—';

  // BUG-P1-1：五大局部骨骼／生長板紅旗硬覆寫直接接通全站 readinessEval
  const readinessEval = orchestratedReadiness.isHardOverride
    ? {
        ...baseReadinessEval,
        isAlert: true,
        isHardOverride: true,
        overrideAction: orchestratedReadiness.overrideAction,
        verdictStatus: 'red',
        verdictLabel: '骨頭或生長板有警訊：暫停跑跳，請專業人員評估',
        suggestedReadiness: 'fatigued',
        hasRed: true,
        alerts: [
          ...(orchestratedReadiness.localRedFlags?.hardTriggers || []).map((msg) => ({
            level: 'red',
            source: '疼痛警示',
            message: msg,
          })),
          ...(orchestratedReadiness.localRedFlags?.medicalDisclaimer
            ? [
                {
                  level: 'red',
                  source: '安全轉介警語',
                  message: orchestratedReadiness.localRedFlags.medicalDisclaimer,
                },
              ]
            : []),
          ...baseReadinessEval.alerts,
        ],
      }
    : {
        ...baseReadinessEval,
        isHardOverride: false,
        overrideAction: orchestratedReadiness.overrideAction,
      };

  const result = {
    athlete,
    sessions,
    hasWearableData,
    hooper,
    srpeDistribution,
    hrMax,
    hrMaxSource,
    karvonen,
    pmc,
    threeTrackEwma,
    orchestratedReadiness,
    ef,
    gap,
    heat,
    hrv,
    biomechanics,
    subjective,
    vdot: {
      primary: vdotPrimary,
      vdot800,
      vdot1500,
      gapBetween800And1500: Number((vdot800Val - vdot1500Val).toFixed(1)),
    },
    readinessEval,
  };
  // E1／B3：收斂成每天一個行動建議，並附資料可信度
  result.dailyAction = decideDailyAction(result, { todayKey: endDate });
  return result;
}
