import { fmtPaceKm, fmtTime } from './physiology';
import {
  computeHooperIndex,
  computeHooperReadinessPenalty,
  computeSessionLoad,
  computeSrpeDistribution,
  detectHasWearableData,
} from './loadEngine';
import { computeThreeTrackEwma } from './core/ewmaLoad';
import { orchestrateReadiness } from './core/readinessOrchestrator';
import { todayTaipei } from '../utils/taipeiDate';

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
    heightCm: Number(athlete.heightCm) > 0 ? Number(athlete.heightCm) : 168,
    weightKg: Number(athlete.weightKg) > 0 ? Number(athlete.weightKg) : isEndurance ? 54 : 58,
    rhrBaseline: Number(athlete.rhrBaseline) > 0 ? Number(athlete.rhrBaseline) : defaultRhr,
    hrMaxMeasured: Number(athlete.hrMaxMeasured) > 0 ? Number(athlete.hrMaxMeasured) : null,
    cpWatts: Number(athlete.cpWatts) > 0 ? Number(athlete.cpWatts) : 0,
    sleep: {
      score: athlete.sleep?.score ?? null,
      hours: athlete.sleep?.hours ?? null,
    },
    environment: {
      tempC: athlete.environment?.tempC ?? 23.0,
      humidityPct: athlete.environment?.humidityPct ?? 68,
    },
    hrv: {
      mean60: Number(athlete.hrv?.mean60) > 0 ? Number(athlete.hrv.mean60) : 70,
      sd60: Number(athlete.hrv?.sd60) > 0 ? Number(athlete.hrv.sd60) : 10,
      todayRmssd: athlete.hrv?.todayRmssd ?? null,
      todayRhr: athlete.hrv?.todayRhr ?? null,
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
      borg: athlete.subjective?.borg ?? 6,
      cr10: athlete.subjective?.cr10 ?? 0,
      durationMin: athlete.subjective?.durationMin ?? 0,
      doms: athlete.subjective?.doms ?? 1,
      avgHr: athlete.subjective?.avgHr ?? 0,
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

  let ctl = Number.isFinite(initialCtl) ? initialCtl : 55;
  let atl = Number.isFinite(initialAtl) ? initialAtl : 55;

  const sorted = [...logs].sort((a, b) => String(a.date).localeCompare(String(b.date)));
  const history = [];
  let hrSessions = 0;
  let srpeSessions = 0;

  for (const entry of sorted) {
    const load = computeSessionLoad(entry, calcTrimp, { rhr, hrMax, sex, loadMode });
    if (load.loadSource === 'HR') hrSessions += 1;
    else if (load.effectiveLoad > 0) srpeSessions += 1;

    ctl = ctl + (load.effectiveLoad - ctl) * kCtl;
    atl = atl + (load.effectiveLoad - atl) * kAtl;
    const tsb = ctl - atl;
    const acwr = ctl > 0 ? atl / ctl : 0;

    // 若紀錄具備距離與平均心率，同步計算單次有氧效率 EF
    const distKm = Number(entry.distanceKm) || 0;
    const durMin = Number(entry.durationMin) || 0;
    const speedMpm = distKm > 0 && durMin > 0 ? (distKm * 1000) / durMin : 0;
    const sessionEf =
      speedMpm > 0 && Number(entry.avgHr) > 80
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
      ctl: Number(ctl.toFixed(1)),
      atl: Number(atl.toFixed(1)),
      tsb: Number(tsb.toFixed(1)),
      acwr: Number(acwr.toFixed(2)),
    });
  }

  const latest = history[history.length - 1] || {
    ctl: Number(ctl.toFixed(1)),
    atl: Number(atl.toFixed(1)),
    tsb: Number((ctl - atl).toFixed(1)),
    acwr: ctl > 0 ? Number((atl / ctl).toFixed(2)) : 0,
    trimp: 0,
    srpeLoad: 0,
    effectiveLoad: 0,
    loadSource: 'sRPE',
  };

  const prev7 = history.length >= 8 ? history[history.length - 8] : history[0];
  const weeklyCtlDelta = prev7 ? Number((latest.ctl - prev7.ctl).toFixed(1)) : 0;

  let acwrStatus = 'green';
  let acwrLabel = '安全推進區 (0.80–1.30)';
  if (latest.acwr > 1.5) {
    acwrStatus = 'red';
    acwrLabel = '高受傷風險 (>1.50)';
  } else if (latest.acwr > 1.3) {
    acwrStatus = 'amber';
    acwrLabel = '負荷警戒區 (1.30–1.50)';
  } else if (latest.acwr < 0.8 && latest.ctl > 10) {
    acwrStatus = 'amber';
    acwrLabel = '低負荷減量區 (<0.80)';
  }

  let tsbStatus = 'green';
  let tsbLabel = '理想訓練適應區';
  if (latest.tsb < -25) {
    tsbStatus = 'red';
    tsbLabel = '深度超負荷警示 (<-25)';
  } else if (latest.tsb < -12) {
    tsbStatus = 'amber';
    tsbLabel = '累積疲勞適應期';
  } else if (latest.tsb >= 5 && latest.tsb <= 20) {
    tsbStatus = 'green';
    tsbLabel = '賽前減量超補償區 (+5~+20)';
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
    latestSrpeLoad: latest.srpeLoad ?? 0,
    loadMode,
    primaryLoadSource,
    hrSessions,
    srpeSessions,
    weeklyCtlDelta,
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
    return { ef1: 0, ef2: 0, overallEf: 0, paHrPct: 0, status: 'amber', label: '數據不足' };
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
  rhrBaseline = 50,
  trainingLogs = [],
  options = { sdMultiplier: 1.0, minPctBand: 0.1, windowDays: 60 }
) {
  const { sdMultiplier = 1.0, minPctBand = 0.1, windowDays = 60 } = options || {};

  // 1. 自動萃取該選手個人歷史 HRV 紀錄（合併手錶每日 Wellness 紀錄與訓練日誌，依日期去重取最近 windowDays 筆有效值）
  const hrvByDate = new Map();
  for (const w of Array.isArray(hrvConfig?.wellnessHistory) ? hrvConfig.wellnessHistory : []) {
    const val = Number(w?.hrv_ms ?? w?.hrvMs);
    const dt = String(w?.date || w?.log_date || '');
    if (val > 0 && dt) hrvByDate.set(dt, val);
  }
  for (const l of Array.isArray(trainingLogs) ? trainingLogs : []) {
    const val = Number(l?.hrv_ms ?? l?.hrvMs);
    const dt = String(l?.log_date || l?.date || '');
    if (val > 0 && dt) hrvByDate.set(dt, val);
  }

  const validHrvLogs = Array.from(hrvByDate.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .slice(-windowDays);

  const values = validHrvLogs.map(([, v]) => v);
  const useAutoPersonal = values.length >= 7;

  // 個人平均與個人標準差
  const personalMean = useAutoPersonal
    ? values.reduce((sum, v) => sum + v, 0) / values.length
    : Number(hrvConfig?.mean60) || 70;

  const personalSd = useAutoPersonal
    ? Math.sqrt(values.reduce((sum, v) => sum + Math.pow(v - personalMean, 2), 0) / values.length)
    : Number(hrvConfig?.sd60) || 10;

  const explicitTodayRmssd = Number(hrvConfig?.todayRmssd);
  const hasMeasuredHrv = explicitTodayRmssd > 0 || values.length > 0;

  // 7 天滑動平均（平滑單日雜訊）
  const recent7 = values.slice(-7);
  const rolling7d =
    recent7.length > 0
      ? Number((recent7.reduce((s, v) => s + v, 0) / recent7.length).toFixed(1))
      : explicitTodayRmssd > 0
        ? explicitTodayRmssd
        : null;

  const todayRmssd =
    explicitTodayRmssd > 0
      ? explicitTodayRmssd
      : values[values.length - 1] ?? Number(personalMean.toFixed(1));

  // 2. 放寬區間：取「sdMultiplier × 個人SD」與「個人平均 × minPctBand (預設10%)」較大者
  const halfWidth = Math.max(sdMultiplier * personalSd, personalMean * minPctBand);
  const swcLow = Number(Math.max(10, personalMean - halfWidth).toFixed(1));
  const swcHigh = Number((personalMean + halfWidth).toFixed(1));

  // 異常高門檻也同步放寬至 1.5 倍半寬
  const highAnomaly = personalMean + halfWidth * 1.5;

  const lnRmssd = hasMeasuredHrv && todayRmssd > 0 ? Number(Math.log(todayRmssd).toFixed(2)) : 0;
  const explicitTodayRhr = Number(hrvConfig?.todayRhr);
  const hasMeasuredRhr = explicitTodayRhr > 0;
  const resolvedTodayRhr = hasMeasuredRhr ? explicitTodayRhr : rhrBaseline;
  const rhrDelta = Number((resolvedTodayRhr - rhrBaseline).toFixed(1));

  let hrvStatus = 'green';
  let hrvLabel = `正常區間（個人平均 ${personalMean.toFixed(1)} ms ± ${halfWidth.toFixed(1)}）`;
  if (!hasMeasuredHrv) {
    hrvStatus = 'green';
    hrvLabel = '尚無晨間實測紀錄（滿 7 筆自動轉個人平均）';
  } else if (todayRmssd < swcLow) {
    hrvStatus = 'red';
    hrvLabel = `低於個人下限 (${swcLow} ms)：交感負荷偏高`;
  } else if (todayRmssd > highAnomaly) {
    hrvStatus = 'amber';
    hrvLabel = '顯著高於個人平均（留意副交感代償）';
  } else if (todayRmssd > swcHigh) {
    hrvStatus = 'green';
    hrvLabel = '高於個人基準上限（恢復充沛）';
  }

  let rhrStatus = 'green';
  let rhrLabel = hasMeasuredRhr ? '平穩正常' : '尚無晨間量測';
  if (rhrDelta >= 5) {
    rhrStatus = 'red';
    rhrLabel = `較基準高 +${rhrDelta} bpm（疲勞累積或恢復不足提醒）`;
  } else if (rhrDelta >= 3) {
    rhrStatus = 'amber';
    rhrLabel = `略高於基準 (+${rhrDelta} bpm)`;
  }

  return {
    baselineSource: useAutoPersonal
      ? `個人近 ${values.length} 筆實測平均`
      : '預設基準（累積滿 7 筆自動轉個人平均）',
    sampleCount: values.length,
    useAutoPersonal,
    hasMeasuredHrv,
    hasMeasuredRhr,
    mean60: Number(personalMean.toFixed(1)),
    sd60: Number(personalSd.toFixed(1)),
    rolling7d,
    halfWidth: Number(halfWidth.toFixed(1)),
    swcLow,
    swcHigh,
    todayRmssd,
    lnRmssd,
    hrvStatus,
    hrvLabel,
    rhrBaseline,
    todayRhr: resolvedTodayRhr,
    rhrDelta,
    rhrStatus,
    rhrLabel,
  };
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

export function calcSubjectiveLoad({ borg = 13, cr10 = 5, durationMin = 50, doms = 2, avgHr = 150 }) {
  const srpeLoad = Math.round((Number(cr10) || 0) * (Number(durationMin) || 0));
  const borgEstHr = Math.round((Number(borg) || 6) * 10);
  const hrBorgMismatch = Number(borg) >= 16 && Number(avgHr) > 0 && borgEstHr - Number(avgHr) >= 20;

  let domsStatus = 'green';
  let domsLabel = '正常微痠適應 (1–2)';
  if (doms >= 4) {
    domsStatus = 'red';
    domsLabel = '高度痠痛警戒 (4–5)：避免衝刺與增強式跳躍';
  } else if (doms === 3) {
    domsStatus = 'amber';
    domsLabel = '中度痠痛 (3)：避免最大速度衝刺與跳躍，建議排酸恢復';
  }

  let srpeStatus = 'green';
  let srpeLabel = '日常／中等負荷';
  if (srpeLoad >= 600) {
    srpeStatus = 'amber';
    srpeLabel = '高訓練負荷 (≥600 AU)';
  }

  return {
    borg: Number(borg),
    borgEstHr,
    hrBorgMismatch,
    avgHr: Number(avgHr),
    cr10: Number(cr10),
    durationMin: Number(durationMin),
    srpeLoad,
    srpeStatus,
    srpeLabel,
    doms: Number(doms),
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
  if (hrv.hasMeasuredHrv !== false && Number(hrv.todayRmssd) > 0 && hrv.todayRmssd < hrv.swcLow) {
    const refHalf = Math.max(
      1,
      Number(hrv.halfWidth) ||
        (Number(hrv.swcHigh) > Number(hrv.swcLow) ? (hrv.swcHigh - hrv.swcLow) / 2 : 5)
    );
    const dropRatio = (hrv.swcLow - hrv.todayRmssd) / refHalf;
    const penalty = Math.min(25, Math.round(12 + dropRatio * 13));
    score -= penalty;
    factors.push({
      key: 'HRV',
      delta: -penalty,
      note: `HRV 低於個人下限 (${hrv.todayRmssd} < ${hrv.swcLow} ms)`,
    });
  } else if (hrv.hasMeasuredHrv === false && hooper?.hasData) {
    const hooperAdj = computeHooperReadinessPenalty(hooper);
    if (hooperAdj.penalty > 0) {
      score -= hooperAdj.penalty;
      factors.push({ key: 'Hooper', delta: -hooperAdj.penalty, note: hooperAdj.note });
    }
  }

  // 2. 靜息心率 RHR 飆升（最多扣 15 分）
  if (hrv.rhrDelta >= 5) {
    score -= 15;
    factors.push({ key: 'RHR', delta: -15, note: `晨間心率較基準 +${hrv.rhrDelta} bpm` });
  } else if (hrv.rhrDelta >= 3) {
    score -= 6;
    factors.push({ key: 'RHR', delta: -6, note: `晨間心率略升 +${hrv.rhrDelta} bpm` });
  }

  // 3. ACWR 急慢負荷比（最多扣 20 分）
  if (pmc.acwr > acwrDanger) {
    score -= 20;
    factors.push({ key: 'ACWR', delta: -20, note: `ACWR ${pmc.acwr} 超過危險值 ${acwrDanger}` });
  } else if (pmc.acwr > acwrWarn) {
    score -= 8;
    factors.push({ key: 'ACWR', delta: -8, note: `ACWR ${pmc.acwr} 處於警戒區` });
  }

  // 4. TSB 深度疲勞（最多扣 15 分）
  if (pmc.tsb < -25) {
    score -= 15;
    factors.push({ key: 'TSB', delta: -15, note: `TSB ${pmc.tsb} 深度超負荷` });
  } else if (pmc.tsb < -15) {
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
  let statusLabel = '狀態佳（可按標準或偏高強度執行）';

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
  if (pmc.acwr > acwrDanger) {
    alerts.push({
      level: itemLevel('red'),
      source: 'ACWR',
      message: `急慢負荷比達 ${pmc.acwr.toFixed(2)} (>${acwrDanger.toFixed(2)})：近期負荷增幅偏快。`,
    });
  } else if (pmc.acwr > acwrWarn) {
    alerts.push({
      level: 'amber',
      source: 'ACWR',
      message: `急慢負荷比為 ${pmc.acwr.toFixed(2)} (${acwrWarn.toFixed(2)}–${acwrDanger.toFixed(2)})：注意控制週跑量增幅於 10–15% 內。`,
    });
  }
  if (pmc.tsb < -25) {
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
      message: `晨間 HRV (${hrv.todayRmssd} ms) 低於個人下限 (${hrv.swcLow} ms)：留意自主神經恢復。`,
    });
  } else if (hrv.hasMeasuredHrv === false && hooper?.hasData && hooper.status !== 'green') {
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
      message: `晨間靜息心率 (${hrv.todayRhr} bpm) 較基準高 +${hrv.rhrDelta} bpm：留意睡眠、水分補充與全身疲勞恢復。`,
    });
  }
  if (subjective.hrBorgMismatch) {
    alerts.push({
      level: 'amber',
      source: 'Borg / HR',
      message: `自覺強度偏高 (Borg ${subjective.borg}) 但平均心率偏低 (${subjective.avgHr} bpm)：留意中樞疲勞徵兆。`,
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
    if (!raw) return 45;
    if (raw.includes(':')) {
      const parts = raw.split(':').map(Number);
      if (parts.length === 3) return Math.round(parts[0] * 60 + parts[1] + parts[2] / 60);
      if (parts.length === 2) return Math.round(parts[0] + parts[1] / 60);
    }
    const n = Number(raw);
    if (!Number.isFinite(n) || n <= 0) return 45;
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
    const avgHr = idxAvgHr >= 0 && Number(cols[idxAvgHr]) > 60 ? Math.round(Number(cols[idxAvgHr])) : 148;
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
      cr10: avgHr >= 170 ? 8 : avgHr >= 158 ? 6 : avgHr >= 145 ? 4 : 3,
      borg: Math.min(19, Math.max(10, Math.round(avgHr / 10))),
      doms: 2,
    });
  }

  return results;
}

export function computeFullAthleteAnalytics(rawAthlete, options = {}) {
  const athlete = normalizeAthleteTelemetry(rawAthlete);
  const thresholds = options?.thresholds || {};
  const loadMode = options?.loadMode === 'srpe' ? 'srpe' : 'auto';
  const hrMax = athlete.hrMaxMeasured || calcTanakaHrMax(athlete.age);
  const hrMaxSource = athlete.hrMaxMeasured ? '實測最大值' : 'Tanaka 公式推估';
  const karvonen = calcKarvonenZones(hrMax, athlete.rhrBaseline);

  const pmc = simulatePmc(
    athlete.trainingLog,
    athlete.pmcInitial.ctl,
    athlete.pmcInitial.atl,
    athlete.rhrBaseline,
    hrMax,
    athlete.sex,
    { loadMode }
  );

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

  const hrv = calcHrvSwc(athlete.hrv, athlete.rhrBaseline, athlete.trainingLog, {
    sdMultiplier: Number(thresholds.hrv_sd_multiplier) > 0 ? Number(thresholds.hrv_sd_multiplier) : 1.0,
    minPctBand: Number(thresholds.hrv_min_pct_band) > 0 ? Number(thresholds.hrv_min_pct_band) : 0.1,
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
  const hooper = computeHooperIndex(athlete.hooper, athlete.trainingLog, subjective.doms);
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

  const threeTrackEwma = computeThreeTrackEwma(athlete.trainingLog);
  const orchestratedReadiness = orchestrateReadiness({
    baseReadinessScore: baseReadinessEval.readinessScore,
    redflags: athlete.redflags || athlete.specialtyMetrics?.redflags || {},
    maturity:
      athlete.age && athlete.heightCm
        ? { ageYears: athlete.age, heightCm: athlete.heightCm, sex: athlete.sex }
        : null,
    cmjDropPct: athlete.specialtyMetrics?.cmjDropPct ?? null,
    rjtDropPct: athlete.specialtyMetrics?.rjtDropPct ?? null,
    rjtMdcExceeded: Boolean(athlete.specialtyMetrics?.rjtMdcExceeded),
    hooperInput: hooper?.hasData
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

  // BUG-P1-1：五大局部骨骼／生長板紅旗硬覆寫直接接通全站 readinessEval
  const readinessEval = orchestratedReadiness.isHardOverride
    ? {
        ...baseReadinessEval,
        isAlert: true,
        isHardOverride: true,
        overrideAction: orchestratedReadiness.overrideAction,
        verdictStatus: 'red',
        verdictLabel: '骨骼／生長板紅旗硬覆寫：強制暫停衝擊並轉介評估',
        suggestedReadiness: 'fatigued',
        hasRed: true,
        alerts: [
          ...(orchestratedReadiness.localRedFlags?.hardTriggers || []).map((msg) => ({
            level: 'red',
            source: '局部紅旗硬覆寫',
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

  return {
    athlete,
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
}
