/** 選手：資料庫列 ↔ App 的欄位對照，不連線 */
import { todayMorning } from '../../engine/core/morningReading';
import { normalizeAthleteTelemetry } from '../../engine/metricsEngine';
import { parseTimeToSec } from '../../engine/physiology';
import { addDaysToDateKey, todayTaipei } from '../../utils/taipeiDate';
import { isUuid } from './core';
import { dbLogToApp } from './trainingLogMapping';

function extractPbMark(personalBests, eventNames) {
  const list = Array.isArray(personalBests) ? personalBests : [];
  const found = list.find((item) => eventNames.includes(item.event));
  return found?.mark?.trim() || '-';
}

/**
 * 最近一次「有回報」的強度與痠痛。手錶紀錄沒有這兩項，不能拿它蓋掉選手的回答。
 * 痠痛超過 2 天就不代表現在的狀態，視為未回報。
 */
function latestSubjective(mappedLogs) {
  const lastWith = (key) => [...mappedLogs].reverse().find((l) => l[key] !== null && l[key] !== undefined);
  const rpeLog = lastWith('cr10');
  const domsLog = lastWith('doms');
  const domsFresh = domsLog && String(domsLog.date) >= addDaysToDateKey(todayTaipei(), -2);
  return {
    borg: rpeLog ? Math.min(20, Math.max(6, Math.round(6 + rpeLog.cr10 * 1.4))) : null,
    cr10: rpeLog?.cr10 ?? null,
    durationMin: rpeLog?.durationMin ?? null,
    avgHr: rpeLog?.avgHr ?? null,
    doms: domsFresh ? domsLog.doms : null,
  };
}

export function dbAthleteToApp(row, logs = []) {
  const tel = row.telemetry && typeof row.telemetry === 'object' ? row.telemetry : {};

  // 由獨立欄位與 telemetry.personalBests 組裝完整 PB 清單
  let personalBests = Array.isArray(tel.personalBests) ? tel.personalBests : [];
  if (personalBests.length === 0) {
    const built = [];
    if (row.pb_800m && row.pb_800m !== '-') built.push({ id: `pb-${row.id}-800`, event: '800m', mark: row.pb_800m });
    if (row.pb_1500m && row.pb_1500m !== '-') built.push({ id: `pb-${row.id}-1500`, event: '1500m', mark: row.pb_1500m });
    if (row.pb_3000m && row.pb_3000m !== '-') built.push({ id: `pb-${row.id}-3000`, event: '3000m', mark: row.pb_3000m });
    if (row.pb_2000msc && row.pb_2000msc !== '-') built.push({ id: `pb-${row.id}-2000sc`, event: '2000m障礙', mark: row.pb_2000msc });
    personalBests = built;
  }

  // 沒有目標也沒有 PB 就是空的；以前補 5:00／2:33，存檔時又寫回資料庫，永遠清不掉
  const parsed1500 =
    Number(row.target_1500_sec) > 0
      ? Number(row.target_1500_sec)
      : parseTimeToSec(row.pb_1500m) || null;
  const parsed800 =
    Number(row.target_800_sec) > 0
      ? Number(row.target_800_sec)
      : parseTimeToSec(row.pb_800m) || null;

  const mappedLogs = (Array.isArray(logs) ? logs : []).map(dbLogToApp);

  // 只有今天量的才算「今日」；舊值留在歷史裡算個人基線
  const morning = todayMorning({ hrv: tel.hrv || {}, sleep: tel.sleep || {}, logs: mappedLogs, today: todayTaipei() });
  const baseSubj = tel.subjective || {};

  return normalizeAthleteTelemetry({
    id: row.id,
    name: row.name,
    groupId: row.group_id || tel.groupId || 'distance',
    specialtyMetrics:
      row.specialty_metrics && Object.keys(row.specialty_metrics).length > 0
        ? row.specialty_metrics
        : tel.specialtyMetrics || {},
    grade: row.grade || '國二',
    classSeat: tel.classSeat || row.specialty_metrics?.classSeat || '',
    birthDate: tel.birthDate || row.specialty_metrics?.birthDate || '',
    sex: row.sex || 'male',
    age: Number(row.age) || 14,
    // A3：未量測就是 null，不再以 158／168 cm、46／54 kg、52 bpm 假值填入
    heightCm: Number(tel.heightCm) > 0 ? Number(tel.heightCm) : null,
    weightKg: Number(tel.weightKg) > 0 ? Number(tel.weightKg) : null,
    rhrBaseline: Number(tel.rhrBaseline) > 0 ? Number(tel.rhrBaseline) : null,
    hrMaxMeasured: Number(tel.hrMaxMeasured) > 100 ? Number(tel.hrMaxMeasured) : null,
    cpWatts: Number(tel.cpWatts) || 0,
    mainEvent: row.main_event || '1500m',
    profileOverride: tel.profileOverride || 'auto',
    masMethod: row.mas_method || '3000m',
    // S6：未測（NULL）就保留為 null，不再補 720 秒與 3.8／4.2 秒
    masValue: Number(row.mas_value) > 0 ? Number(row.mas_value) : null,
    mssMethod: row.mss_method || '30m_fly',
    mssValue: Number(row.mss_value) > 0 ? Number(row.mss_value) : null,
    mssStatus: row.mss_status || 'estimated',
    mssTimingSource: tel.mssTimingSource || (tel.handTimedAdjust ? 'HAND_RAW' : 'FAT'),
    handTimedAdjust: Boolean(tel.handTimedAdjust),
    target800Sec: parsed800,
    target1500Sec: parsed1500,
    vdotRef: Number(row.vdot_ref) || null,
    personalBests,
    notes: row.notes || '',
    intervalsAthleteId: row.intervals_athlete_id || '',
    intervalsApiKey: '',
    hasGarminKey: Boolean(row.has_garmin_key || tel.intervalsApiKey),
    wearableSyncEnabled: Boolean(row.wearable_sync_enabled),
    accountStatus: row.account_status || 'active',
    lastGarminSyncAt: tel.lastGarminSyncAt || null,
    hrv: morning.hrv,
    sleep: morning.sleep,
    aerobicTest: tel.aerobicTest,
    biomechanics: tel.biomechanics,
    subjective: {
      ...baseSubj,
      ...latestSubjective(mappedLogs),
    },
    hooper: tel.hooper && typeof tel.hooper === 'object' ? tel.hooper : {},
    hasPin: Boolean(row.has_pin),
    gear: tel.gear,
    injuryStatus: tel.injuryStatus,
    pmcInitial: tel.pmcInitial,
    environment: tel.environment,
    trainingLog: mappedLogs,
  });
}

function testValueField(column, value) {
  if (Number(value) > 0) return { [column]: Number(value) };
  return value === null ? { [column]: null } : {};
}

export function appAthleteToDb(athlete, { includeV21Columns = true } = {}) {
  const norm = normalizeAthleteTelemetry(athlete);
  const pb800 = extractPbMark(norm.personalBests, ['800m']);
  const pb1500 = extractPbMark(norm.personalBests, ['1500m']);
  const pb3000 = extractPbMark(norm.personalBests, ['3000m']);
  const pb2000sc = extractPbMark(norm.personalBests, ['2000m障礙', '2000mSC']);

  const dbRow = {
    name: norm.name,
    grade: norm.grade || '國二',
    sex: norm.sex || 'male',
    age: Number(norm.age) || 14,
    main_event: norm.mainEvent || '1500m',
    mas_method: norm.masMethod || '3000m',
    // 清空（null）要存得回去，不然舊的預設值永遠清不掉；沒帶這一欄（undefined）才保留原值
    ...testValueField('mas_value', norm.masValue),
    mss_method: norm.mssMethod || '30m_fly',
    ...testValueField('mss_value', norm.mssValue),
    mss_status: norm.mssStatus || 'estimated',
    pb_800m: pb800,
    pb_1500m: pb1500,
    pb_3000m: pb3000,
    pb_2000msc: pb2000sc,
    target_800_sec: Number(norm.target800Sec) || null,
    target_1500_sec: Number(norm.target1500Sec) || null,
    vdot_ref: Number(norm.vdotRef) || null,
    intervals_athlete_id: norm.intervalsAthleteId || null,
    notes: norm.notes || '',
    telemetry: {
      groupId: norm.groupId || 'distance',
      classSeat: norm.classSeat || '',
      birthDate: norm.birthDate || '',
      specialtyMetrics: norm.specialtyMetrics || {},
      heightCm: norm.heightCm,
      weightKg: norm.weightKg,
      // 沒量過的存成空的，不把計算用的估計值寫進資料庫
      rhrBaseline: norm.rhrBaselineMeasured ? norm.rhrBaseline : null,
      hrMaxMeasured: norm.hrMaxMeasured,
      cpWatts: norm.cpWatts,
      profileOverride: norm.profileOverride,
      mssTimingSource: norm.mssTimingSource || 'FAT',
      handTimedAdjust: false,
      personalBests: norm.personalBests,
      hrv: norm.hrv,
      sleep: norm.sleep,
      environment: norm.environment,
      aerobicTest: norm.aerobicTest,
      biomechanics: norm.biomechanics,
      subjective: norm.subjective,
      hooper: norm.hooper || {},
      gear: norm.gear,
      injuryStatus: norm.injuryStatus,
      pmcInitial: norm.pmcInitial,
      lastGarminSyncAt: norm.lastGarminSyncAt || null,
    },
    updated_at: new Date().toISOString(),
  };

  if (includeV21Columns) {
    dbRow.group_id = norm.groupId || 'distance';
    dbRow.specialty_metrics = norm.specialtyMetrics || {};
  }

  if (isUuid(norm.id)) {
    dbRow.id = norm.id;
  }
  return dbRow;
}
