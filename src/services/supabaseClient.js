import { normalizeTrainingGroup } from '../data/defaultGroups';
import { normalizeAthleteTelemetry } from '../engine/metricsEngine';
import { parseTimeToSec } from '../engine/physiology';
import { mergeDailyCheck, toDbFields } from '../features/checkin/dailyChecks';
import { toNumberOrNull } from '../utils/nullableNumber';
import { addDaysToDateKey, todayTaipei } from '../utils/taipeiDate';
import {
  isSchemaMissingError,
  isSupabaseConfigured,
  isUuid,
  maskDisplayName,
  supabase,
} from './supabase/core';

export {
  sanitizeSupabaseUrl,
  isSupabaseConfigured,
  supabase,
  isSchemaMissingError,
  isUuid,
  maskDisplayName,
  savePrecutoverToken,
  getPrecutoverToken,
  clearPrecutoverToken,
  getAccessToken,
  callProtectedApi,
} from './supabase/core';

export {
  verifyCoachLogin,
  updateCoachPassword,
  fetchMyCoachProfileDetailed,
  fetchMyCoachProfile,
  fetchTeamBests,
  fetchAthleteConsents,
  fetchActiveConsentMap,
  insertAthleteConsent,
  revokeAthleteConsent,
} from './supabase/consentsApi';

export {
  fetchSyncAuditLogs,
  insertSyncAuditLog,
  syncJumpWorkoutsToSupabase,
  fetchWorkouts,
  upsertWorkout,
  deleteWorkoutDb,
  fetchAppConfig,
  updateAppConfig,
  dbWeeklySheetToApp,
  dbWeeklyAssignmentToApp,
  fetchWeeklySheetsAndAssignments,
  upsertWeeklyPlanSheetDb,
  deleteWeeklyPlanSheetDb,
  syncSheetAssignmentsDb,
} from './supabase/workoutsSheetsApi';

export async function fetchLoginRoster() {
  if (!supabase) return { roster: [], isMaskedRpc: false };
  const { data, error } = await supabase.rpc('get_login_roster');
  if (!error && Array.isArray(data)) {
    return {
      isMaskedRpc: true,
      roster: data.map((r) => ({
        id: r.id,
        name: r.masked_name || '選手',
        maskedName: r.masked_name || '選手',
        groupId: r.group_id || 'distance',
        hasPin: Boolean(r.has_pin),
        hasConsent: Boolean(r.has_consent),
      })),
    };
  }

  // Cutover Step 1 SQL 尚未執行前之安全脫敏降級（仍強制遮罩姓名且不拉取日誌／生理數據）
  if (error && isSchemaMissingError(error)) {
    const light = await fetchAthletes({ lightweightOnly: true }).catch(() => []);
    return {
      isMaskedRpc: false,
      roster: light.map((a) => ({
        id: a.id,
        name: maskDisplayName(a.name),
        maskedName: maskDisplayName(a.name),
        groupId: a.groupId || 'distance',
        grade: a.grade || '',
        hasPin: Boolean(a.hasPin),
        hasConsent: false,
      })),
    };
  }
  return { roster: [], isMaskedRpc: false };
}

// ==========================================
// 2. 資料表與前端模型雙向映射 (athletes / training_logs)
// ==========================================

function extractPbMark(personalBests, eventNames) {
  const list = Array.isArray(personalBests) ? personalBests : [];
  const found = list.find((item) => eventNames.includes(item.event));
  return found?.mark?.trim() || '-';
}

export function dbLogToApp(row) {
  return {
    id: row.id,
    externalId: row.external_id || null,
    date: row.log_date,
    source: row.source || 'Manual',
    activityType: row.activity_type || undefined,
    note: row.title || '一般訓練',
    distanceKm: row.distance_km !== null && row.distance_km !== undefined ? Number(row.distance_km) : undefined,
    durationMin: row.duration_min !== null && row.duration_min !== undefined ? Number(row.duration_min) : 0,
    avgHr: row.avg_hr !== null && row.avg_hr !== undefined ? Number(row.avg_hr) : 0,
    maxHr: row.max_hr !== null && row.max_hr !== undefined ? Number(row.max_hr) : undefined,
    cadenceSpm: row.cadence_spm !== null && row.cadence_spm !== undefined ? Number(row.cadence_spm) : undefined,
    powerW: row.power_w !== null && row.power_w !== undefined ? Number(row.power_w) : undefined,
    // 沒有回報就是 null；不再補 4 分強度與 1 分痠痛（U1）
    cr10: toNumberOrNull(row.cr10),
    doms: toNumberOrNull(row.doms),
    shoeName: row.shoe_name || undefined,
    hrvMs: row.hrv_ms !== null && row.hrv_ms !== undefined ? Number(row.hrv_ms) : undefined,
    rhrBpm: row.rhr_bpm !== null && row.rhr_bpm !== undefined ? Number(row.rhr_bpm) : undefined,
    sleepHours: row.sleep_hours !== null && row.sleep_hours !== undefined ? Number(row.sleep_hours) : undefined,
    trimp: row.trimp !== null && row.trimp !== undefined ? Number(row.trimp) : undefined,
    srpeLoad: row.srpe_load !== null && row.srpe_load !== undefined ? Number(row.srpe_load) : undefined,
    effectiveLoad: row.effective_load !== null && row.effective_load !== undefined ? Number(row.effective_load) : undefined,
    loadSource: row.load_source || undefined,
    hooperSleep: row.hooper_sleep !== null && row.hooper_sleep !== undefined ? Number(row.hooper_sleep) : undefined,
    hooperFatigue: row.hooper_fatigue !== null && row.hooper_fatigue !== undefined ? Number(row.hooper_fatigue) : undefined,
    hooperStress: row.hooper_stress !== null && row.hooper_stress !== undefined ? Number(row.hooper_stress) : undefined,
    plyoPvl: row.plyo_pvl !== null && row.plyo_pvl !== undefined ? Number(row.plyo_pvl) : undefined,
    sprintHssd90: row.sprint_hssd_90 !== null && row.sprint_hssd_90 !== undefined ? Number(row.sprint_hssd_90) : undefined,
    sprintSel: row.sprint_sel !== null && row.sprint_sel !== undefined ? Number(row.sprint_sel) : undefined,
    sessionResult: row.session_result || undefined,
  };
}

export function appLogToDb(athleteId, log, { includeV3Columns = true, includeSessionResult = true } = {}) {
  const payload = {
    athlete_id: athleteId,
    log_date: log.date || todayTaipei(),
    source: log.source || 'Manual',
    title: log.note || log.title || '一般訓練',
    distance_km: Number(log.distanceKm) > 0 ? Number(log.distanceKm) : null,
    duration_min: Number(log.durationMin) > 0 ? Number(log.durationMin) : null,
    avg_hr: Number(log.avgHr) > 0 ? Math.round(Number(log.avgHr)) : null,
    cr10: toNumberOrNull(log.cr10) !== null ? Math.max(0, Math.min(10, Math.round(Number(log.cr10)))) : null,
    doms: Number(log.doms) >= 1 ? Math.min(5, Math.round(Number(log.doms))) : null,
    shoe_name: log.shoeName || null,
    hrv_ms: Number(log.hrvMs) > 10 ? Math.round(Number(log.hrvMs)) : null,
    sleep_hours: Number(log.sleepHours) > 0 ? Number(log.sleepHours) : null,
    trimp: toNumberOrNull(log.trimp),
  };
  if (includeV3Columns) {
    if (log.activityType) payload.activity_type = log.activityType;
    if (Number(log.maxHr) > 60) payload.max_hr = Math.round(Number(log.maxHr));
    if (Number(log.cadenceSpm) > 40) payload.cadence_spm = Math.round(Number(log.cadenceSpm));
    if (Number(log.powerW) > 30) payload.power_w = Math.round(Number(log.powerW));
    if (Number(log.rhrBpm) > 25) payload.rhr_bpm = Math.round(Number(log.rhrBpm));
    if (toNumberOrNull(log.srpeLoad) !== null) payload.srpe_load = Number(log.srpeLoad);
    if (toNumberOrNull(log.effectiveLoad) !== null) payload.effective_load = Number(log.effectiveLoad);
    if (log.loadSource) payload.load_source = log.loadSource;
    if (Number(log.hooperSleep) >= 1) payload.hooper_sleep = Math.round(Number(log.hooperSleep));
    if (Number(log.hooperFatigue) >= 1) payload.hooper_fatigue = Math.round(Number(log.hooperFatigue));
    if (Number(log.hooperStress) >= 1) payload.hooper_stress = Math.round(Number(log.hooperStress));
    if (Number(log.plyoPvl) > 0) payload.plyo_pvl = Number(log.plyoPvl);
    if (Number(log.sprintHssd90) > 0) payload.sprint_hssd_90 = Number(log.sprintHssd90);
    if (Number(log.sprintSel) > 0) payload.sprint_sel = Number(log.sprintSel);
  }
  if (includeSessionResult && log.sessionResult) payload.session_result = log.sessionResult;
  if (log.externalId) payload.external_id = log.externalId;
  return payload;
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

  const parsed1500 =
    Number(row.target_1500_sec) > 0
      ? Number(row.target_1500_sec)
      : parseTimeToSec(row.pb_1500m) || 300;
  const parsed800 =
    Number(row.target_800_sec) > 0
      ? Number(row.target_800_sec)
      : parseTimeToSec(row.pb_800m) || Math.round(parsed1500 * 0.51);

  const mappedLogs = (Array.isArray(logs) ? logs : []).map(dbLogToApp);

  // 只有近 1 天內的新鮮量測才覆寫今日 HRV / 睡眠，避免把 5 天前的舊紀錄冒充成今天
  const latestLog = mappedLogs.length > 0 ? mappedLogs[mappedLogs.length - 1] : null;
  const freshCutoff = addDaysToDateKey(todayTaipei(), -1);
  const latestIsFresh = Boolean(latestLog?.date && String(latestLog.date).slice(0, 10) >= freshCutoff);
  const baseHrv = tel.hrv || {};
  const baseSleep = tel.sleep || {};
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
    hrv: {
      ...baseHrv,
      todayRmssd: (latestIsFresh ? latestLog?.hrvMs : null) ?? baseHrv.todayRmssd,
      todayRhr: (latestIsFresh ? latestLog?.rhrBpm : null) ?? baseHrv.todayRhr,
    },
    sleep: {
      ...baseSleep,
      hours: (latestIsFresh ? latestLog?.sleepHours : null) ?? baseSleep.hours,
    },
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
    // S6：未測時不送出欄位（更新時保留原值；新增時由資料庫決定，
    // 套用 migration_v4_07 後為 NULL）。這樣程式與 SQL 不論誰先上線都不會存檔失敗。
    ...(Number(norm.masValue) > 0 ? { mas_value: Number(norm.masValue) } : {}),
    mss_method: norm.mssMethod || '30m_fly',
    ...(Number(norm.mssValue) > 0 ? { mss_value: Number(norm.mssValue) } : {}),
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
      rhrBaseline: norm.rhrBaseline,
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

// ==========================================
// 3. Supabase CRUD 函式（含 v2.1 training_groups 與無痛向下相容重試）
// ==========================================

export async function fetchTrainingGroups() {
  if (!supabase) return { groups: null, schemaReady: false };
  const { data, error } = await supabase
    .from('training_groups')
    .select('*')
    .order('sort_order', { ascending: true });
  if (error) {
    if (isSchemaMissingError(error)) {
      return { groups: null, schemaReady: false };
    }
    throw error;
  }
  return {
    groups: (data || []).map((g, idx) => normalizeTrainingGroup(g, idx + 1)),
    schemaReady: true,
  };
}

export async function upsertTrainingGroup(group) {
  if (!supabase) return null;
  const norm = normalizeTrainingGroup(group);
  const { data, error } = await supabase
    .from('training_groups')
    .upsert(norm, { onConflict: 'id' })
    .select()
    .single();
  if (error) throw error;
  return normalizeTrainingGroup(data);
}

export async function deleteTrainingGroupDb(groupId) {
  if (!supabase) return;
  const { error } = await supabase.from('training_groups').delete().eq('id', groupId);
  if (error) throw error;
}

// 60 天：個人基線需要 28 個有回報的日子，只抓 30 天的話有休息日就永遠湊不滿
export const DEFAULT_TEAM_LOG_LOOKBACK_DAYS = 60;

export function getLookbackCutoffDate(days = DEFAULT_TEAM_LOG_LOOKBACK_DAYS) {
  const safeDays = Math.max(1, Number(days) || DEFAULT_TEAM_LOG_LOOKBACK_DAYS);
  return addDaysToDateKey(todayTaipei(), -safeDays);
}

/**
 * 撈取全隊選手與近 N 天訓練紀錄（P0-1：預設追溯 30 天並分頁避開 PostgREST 1,000 筆靜默截斷）
 * BUG-P1-4：當 lightweightOnly === true（未登入之 /login 頁）僅拉取登入選單所需輕量欄位，不載入訓練日誌與完整 telemetry。
 */
export async function fetchAthletes({
  logDays = DEFAULT_TEAM_LOG_LOOKBACK_DAYS,
  athleteIdOnly = null,
  lightweightOnly = false,
} = {}) {
  if (!supabase) return [];

  if (lightweightOnly) {
    let { data, error } = await supabase
      .from('athletes')
      .select('id, name, group_id, grade, sex, main_event, has_pin, telemetry')
      .is('deleted_at', null)
      .order('created_at', { ascending: true });
    if (error && isSchemaMissingError(error)) {
      ({ data, error } = await supabase
        .from('athletes')
        .select('id, name, grade, sex, main_event, telemetry')
        .order('created_at', { ascending: true }));
    }
    if (error) throw error;
    return (data || []).map((row) => {
      const tel = row.telemetry && typeof row.telemetry === 'object' ? row.telemetry : {};
      const sex = row.sex || 'male';
      return normalizeAthleteTelemetry({
        id: row.id,
        name: row.name,
        groupId: row.group_id || tel.groupId || 'distance',
        grade: row.grade || '國二',
        sex,
        age: 14,
        mainEvent: row.main_event || '1500m',
        classSeat: tel.classSeat || '',
        hasPin: Boolean(row.has_pin),
        masMethod: '3000m',
        masValue: null,
        mssMethod: '30m_fly',
        mssValue: null,
        mssStatus: 'estimated',
        target800Sec: null,
        target1500Sec: null,
        trainingLog: [],
      });
    });
  }

  const cutoffDate = getLookbackCutoffDate(logDays);

  const loadAthletesRows = async () => {
    let q = supabase.from('athletes').select('*').is('deleted_at', null).order('created_at', { ascending: true });
    let { data, error } = await q;
    if (error && isSchemaMissingError(error)) {
      ({ data, error } = await supabase.from('athletes').select('*').order('created_at', { ascending: true }));
    }
    if (error) throw error;
    return data || [];
  };

  const loadLogsPaged = async () => {
    const PAGE_SIZE = 900;
    const all = [];
    let useSoftFilter = true;
    for (let page = 0; page < 10; page += 1) {
      const from = page * PAGE_SIZE;
      const to = from + PAGE_SIZE - 1;
      let q = supabase
        .from('training_logs')
        .select('*')
        .gte('log_date', cutoffDate)
        .order('log_date', { ascending: true })
        .range(from, to);
      if (useSoftFilter) q = q.is('deleted_at', null);
      if (athleteIdOnly && isUuid(athleteIdOnly)) q = q.eq('athlete_id', athleteIdOnly);

      let { data, error } = await q;
      if (error && useSoftFilter && isSchemaMissingError(error)) {
        useSoftFilter = false;
        let retryQ = supabase
          .from('training_logs')
          .select('*')
          .gte('log_date', cutoffDate)
          .order('log_date', { ascending: true })
          .range(from, to);
        if (athleteIdOnly && isUuid(athleteIdOnly)) retryQ = retryQ.eq('athlete_id', athleteIdOnly);
        ({ data, error } = await retryQ);
      }
      if (error) break;
      const chunk = Array.isArray(data) ? data : [];
      all.push(...chunk);
      if (chunk.length < PAGE_SIZE) break;
    }
    return all;
  };

  const [athRows, logRows] = await Promise.all([loadAthletesRows(), loadLogsPaged()]);

  const logsByAth = new Map();
  for (const row of logRows) {
    const list = logsByAth.get(row.athlete_id) || [];
    list.push(row);
    logsByAth.set(row.athlete_id, list);
  }

  return athRows.map((row) => dbAthleteToApp(row, logsByAth.get(row.id) || []));
}

/**
 * 單一選手完整歷史紀錄延遲載入（供 /coach/monitor 與 /coach/analytics 檢視 >30 天長期曲線）
 */
export async function fetchAthleteFullTrainingLogs(athleteId) {
  if (!supabase || !isUuid(athleteId)) return [];
  let { data, error } = await supabase
    .from('training_logs')
    .select('*')
    .eq('athlete_id', athleteId)
    .is('deleted_at', null)
    .order('log_date', { ascending: true });
  if (error && isSchemaMissingError(error)) {
    ({ data, error } = await supabase
      .from('training_logs')
      .select('*')
      .eq('athlete_id', athleteId)
      .order('log_date', { ascending: true }));
  }
  if (error) throw error;
  return (data || []).map(dbLogToApp);
}

export async function upsertAthlete(athletePayload) {
  if (!supabase) throw new Error('尚未設定 Supabase 連線');
  const buildRow = (includeV21Columns) =>
    athletePayload.mas_method !== undefined
      ? { ...athletePayload, updated_at: new Date().toISOString() }
      : appAthleteToDb(athletePayload, { includeV21Columns });

  const execute = async (row) => {
    const query = row.id
      ? supabase.from('athletes').upsert(row, { onConflict: 'id' }).select().single()
      : supabase.from('athletes').insert(row).select().single();
    return query;
  };

  let { data, error } = await execute(buildRow(true));
  if (error && isSchemaMissingError(error)) {
    // 若尚未執行 v2.1 migration_v2.1.sql，自動降級移除 group_id / specialty_metrics 欄位並以 telemetry JSONB 無損保存
    const fallbackRow = buildRow(false);
    delete fallbackRow.group_id;
    delete fallbackRow.specialty_metrics;
    ({ data, error } = await execute(fallbackRow));
  }
  if (error) throw error;
  return dbAthleteToApp(data, []);
}

export async function deleteAthleteDb(athleteId) {
  if (!supabase || !isUuid(athleteId)) return;
  const { error } = await supabase.from('athletes').delete().eq('id', athleteId);
  if (error) throw error;
}

export async function fetchTrainingLogs(athleteId) {
  if (!supabase || !isUuid(athleteId)) return [];
  const { data, error } = await supabase
    .from('training_logs')
    .select('*')
    .eq('athlete_id', athleteId)
    .order('log_date', { ascending: true });
  if (error) throw error;
  return (data || []).map(dbLogToApp);
}

export async function addTrainingLog(athleteId, logPayload) {
  if (!supabase || !isUuid(athleteId)) return null;
  const dbRow =
    logPayload.log_date !== undefined ? logPayload : appLogToDb(athleteId, logPayload, { includeV3Columns: true });
  const writeRow = (row) =>
    row.external_id && String(row.external_id).startsWith('daily-')
      ? supabase.from('training_logs').upsert(row, { onConflict: 'external_id' }).select().single()
      : supabase.from('training_logs').insert(row).select().single();

  let { data, error } = await writeRow(dbRow);
  // 資料庫還沒有 session_result 欄位時，先存其餘內容，不讓整筆回報失敗
  if (error && isSchemaMissingError(error) && logPayload.log_date === undefined && dbRow.session_result) {
    const row = appLogToDb(athleteId, logPayload, { includeSessionResult: false });
    ({ data, error } = await writeRow(row));
  }
  if (error && isSchemaMissingError(error) && logPayload.log_date === undefined) {
    const fallbackRow = appLogToDb(athleteId, logPayload, { includeV3Columns: false, includeSessionResult: false });
    ({ data, error } = await writeRow(fallbackRow));
  }
  if (error) throw error;
  return dbLogToApp(data);
}

export async function upsertTrainingLogsBatch(athleteId, records = []) {
  if (!supabase || !isUuid(athleteId) || !Array.isArray(records) || records.length === 0) {
    return [];
  }

  // BUG-P1-6：補齊 activity_type / max_hr / cadence_spm / power_w / rhr_bpm 與三軌負荷欄位並保留舊表降級容錯
  const buildBatchRows = (includeV3Columns) =>
    records.map((r) =>
      r.log_date !== undefined
        ? {
            athlete_id: athleteId,
            external_id: r.external_id || r.externalId || null,
            log_date: r.log_date,
            source: r.source || 'Garmin',
            title: r.title || 'Garmin 訓練',
            distance_km: r.distance_km ?? null,
            duration_min: r.duration_min ?? null,
            avg_hr: r.avg_hr ?? null,
            trimp: r.trimp ?? null,
            hrv_ms: r.hrv_ms ?? null,
            sleep_hours: r.sleep_hours ?? null,
            ctl: r.ctl ?? null,
            atl: r.atl ?? null,
            tsb: r.tsb ?? null,
            acwr: r.acwr ?? null,
            ...(includeV3Columns
              ? {
                  activity_type: r.activity_type || r.activityType || 'Run',
                  max_hr: r.max_hr ?? r.maxHr ?? null,
                  cadence_spm: r.cadence_spm ?? r.cadenceSpm ?? null,
                  power_w: r.power_w ?? r.powerW ?? null,
                  rhr_bpm: r.rhr_bpm ?? r.rhrBpm ?? null,
                  srpe_load: r.srpe_load ?? r.srpeLoad ?? null,
                  effective_load: r.effective_load ?? r.effectiveLoad ?? null,
                  load_source: r.load_source || r.loadSource || null,
                  plyo_pvl: r.plyo_pvl ?? r.plyoPvl ?? null,
                  sprint_hssd_90: r.sprint_hssd_90 ?? r.sprintHssd90 ?? null,
                  sprint_sel: r.sprint_sel ?? r.sprintSel ?? null,
                }
              : {}),
          }
        : appLogToDb(athleteId, r, { includeV3Columns })
    );

  const executeBatch = async (includeV3Columns) => {
    const dbRows = buildBatchRows(includeV3Columns);
    const withExternal = dbRows.filter((r) => Boolean(r.external_id));
    const withoutExternal = dbRows.filter((r) => !r.external_id);
    const saved = [];

    if (withExternal.length > 0) {
      const { data, error } = await supabase
        .from('training_logs')
        .upsert(withExternal, { onConflict: 'external_id' })
        .select();
      if (error) throw error;
      if (Array.isArray(data)) saved.push(...data.map(dbLogToApp));
    }
    if (withoutExternal.length > 0) {
      const { data, error } = await supabase
        .from('training_logs')
        .insert(withoutExternal)
        .select();
      if (error) throw error;
      if (Array.isArray(data)) saved.push(...data.map(dbLogToApp));
    }
    return saved;
  };

  try {
    return await executeBatch(true);
  } catch (err) {
    if (isSchemaMissingError(err)) {
      return await executeBatch(false);
    }
    throw err;
  }
}

export async function deleteTrainingLogByRef(athleteId, { id, externalId } = {}) {
  if (!supabase || !isUuid(athleteId)) return;
  if (externalId) {
    const { error } = await supabase
      .from('training_logs')
      .delete()
      .eq('athlete_id', athleteId)
      .eq('external_id', externalId);
    if (error) throw error;
    return;
  }
  if (id && isUuid(id)) {
    const { error } = await supabase
      .from('training_logs')
      .delete()
      .eq('athlete_id', athleteId)
      .eq('id', id);
    if (error) throw error;
  }
}

export async function updateTrainingLogByRef(athleteId, { id, externalId } = {}, patch = {}) {
  if (!supabase || !isUuid(athleteId)) return;
  const dbPatch = {};
  if (patch.note !== undefined || patch.title !== undefined) {
    dbPatch.title = patch.note ?? patch.title;
  }
  if (patch.distanceKm !== undefined) {
    dbPatch.distance_km = Number(patch.distanceKm) >= 0 ? Number(patch.distanceKm) : null;
  }
  if (patch.durationMin !== undefined) {
    dbPatch.duration_min = Number(patch.durationMin) > 0 ? Number(patch.durationMin) : null;
  }
  if (patch.avgHr !== undefined) {
    dbPatch.avg_hr = Number(patch.avgHr) > 0 ? Math.round(Number(patch.avgHr)) : null;
  }
  if (Object.keys(dbPatch).length === 0) return;

  if (externalId) {
    const { error } = await supabase
      .from('training_logs')
      .update(dbPatch)
      .eq('athlete_id', athleteId)
      .eq('external_id', externalId);
    if (error) throw error;
    return;
  }
  if (id && isUuid(id)) {
    const { error } = await supabase
      .from('training_logs')
      .update(dbPatch)
      .eq('athlete_id', athleteId)
      .eq('id', id);
    if (error) throw error;
  }
}

/**
 * BUG-P0-3：寫入每日 30 秒 Hooper 與五大局部紅旗篩檢表 (daily_redflag_logs)
 * 若尚未執行 v3.0 migration，自動靜默降級不阻斷選手送出。
 */
export async function saveDailyRedFlagLog(
  athleteId,
  {
    logDate = todayTaipei(),
    hooperRaw = {},
    hooperTotal = null,
    redflags = {},
    triageLevel = 'green',
    overrideAction = null,
  } = {}
) {
  if (!supabase || !isUuid(athleteId)) return null;
  // 每天只有一列，練前與練後會各寫一次：先讀再合併，避免練後蓋掉練前的答案或警訊
  const { data: existing, error: readError } = await supabase
    .from('daily_redflag_logs')
    .select('hooper_raw, hooper_total, redflags, triage_level, override_action')
    .eq('athlete_id', athleteId)
    .eq('log_date', logDate)
    .is('deleted_at', null)
    .maybeSingle();
  if (readError) {
    if (isSchemaMissingError(readError)) return null;
    throw readError;
  }
  const incoming = toDbFields({
    hooperRaw,
    hooperTotal: toNumberOrNull(hooperTotal),
    redflags,
    triageLevel,
    overrideAction,
  });
  const row = { athlete_id: athleteId, log_date: logDate, ...mergeDailyCheck(existing, incoming) };
  const { data, error } = await supabase
    .from('daily_redflag_logs')
    .upsert(row, { onConflict: 'athlete_id,log_date' })
    .select()
    .single();
  if (error) {
    if (isSchemaMissingError(error)) return null;
    throw error;
  }
  return data;
}

/**
 * 讀取近 60 天的每日身體問卷（四題、疼痛題、身體警訊）；練前問卷的個人平常值需要 28 天以上。
 * 選手帳號不能改 athletes 列，警訊只寫在這張表；教練端一定要讀這裡才看得到。
 */
export async function fetchRecentDailyChecks(days = DEFAULT_TEAM_LOG_LOOKBACK_DAYS) {
  if (!supabase) return [];
  const from = addDaysToDateKey(todayTaipei(), -(days - 1));
  const PAGE = 900; // Supabase 單次最多 1000 列；49 人 × 60 天會超過，必須分頁
  const rows = [];
  for (let page = 0; ; page += 1) {
    const { data, error } = await supabase
      .from('daily_redflag_logs')
      .select('athlete_id, log_date, hooper_raw, redflags, triage_level')
      .gte('log_date', from)
      .is('deleted_at', null)
      .order('log_date', { ascending: false })
      .order('athlete_id', { ascending: true })
      .range(page * PAGE, (page + 1) * PAGE - 1);
    if (error) {
      if (isSchemaMissingError(error)) return [];
      throw error;
    }
    rows.push(...(data || []));
    if (!data || data.length < PAGE) return rows;
  }
}
