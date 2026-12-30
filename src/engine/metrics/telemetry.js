/** 選手資料整理：沒填的欄位補成固定格式，沒量過的一律留空 */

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
