import { createClient } from '@supabase/supabase-js';
import { getWorkoutGroupIds, normalizeTrainingGroup } from '../data/defaultGroups';
import { JUMP_WORKOUTS } from '../data/jumpWorkouts';
import { normalizeAthleteTelemetry } from '../engine/metricsEngine';
import { parseTimeToSec } from '../engine/physiology';
import { mergeDailyCheck, toDbFields } from '../features/checkin/dailyChecks';
import { toNumberOrNull } from '../utils/nullableNumber';
import { addDaysToDateKey, todayTaipei } from '../utils/taipeiDate';

/**
 * 自動清理 Supabase Project URL 尾端誤填的 /rest/v1/ 或斜線，防止雙重路徑 404
 */
export function sanitizeSupabaseUrl(rawUrl) {
  return String(rawUrl || '')
    .trim()
    .replace(/\/rest\/v1\/?$/i, '')
    .replace(/\/+$/, '');
}

const supabaseUrl = sanitizeSupabaseUrl(import.meta.env.VITE_SUPABASE_URL || '');
const supabaseKey = String(import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
    supabaseKey &&
    !supabaseUrl.includes('your-project-id') &&
    !supabaseKey.includes('your-supabase')
);

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseKey)
  : null;

/**
 * 判斷錯誤是否為 Supabase 尚未執行 schema.sql 建表或建立 RPC 函式
 */
export function isSchemaMissingError(err) {
  const code = String(err?.code || '');
  const msg = String(err?.message || '');
  return (
    code === 'PGRST205' ||
    code === 'PGRST204' ||
    code === 'PGRST202' ||
    code === '42P01' ||
    code === '42883' ||
    code === '42703' ||
    msg.includes('schema cache') ||
    msg.includes('Could not find the table') ||
    msg.includes('Could not find the function') ||
    msg.includes('Could not find the')
  );
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function isUuid(val) {
  return UUID_RE.test(String(val || ''));
}

// ==========================================
// 1. v4.0 零信任後端認證、Bearer API 呼叫、脫敏登入名單與家長同意書 CRUD
// ==========================================

export function maskDisplayName(rawName) {
  const s = String(rawName || '').trim();
  const chars = Array.from(s);
  if (chars.length >= 3) return `${chars[0]}○${chars[chars.length - 1]}`;
  if (chars.length === 2) return `${chars[0]}○`;
  return '選手';
}

const PRECUTOVER_TOKEN_KEY = 'mdjh_precutover_token';

export function savePrecutoverToken(token) {
  if (typeof window === 'undefined' || !token) return;
  try {
    window.sessionStorage.setItem(PRECUTOVER_TOKEN_KEY, String(token));
    window.localStorage.setItem(PRECUTOVER_TOKEN_KEY, String(token));
  } catch {
    // ignore storage errors
  }
}

export function getPrecutoverToken() {
  if (typeof window === 'undefined') return '';
  try {
    return (
      window.sessionStorage.getItem(PRECUTOVER_TOKEN_KEY) ||
      window.localStorage.getItem(PRECUTOVER_TOKEN_KEY) ||
      ''
    );
  } catch {
    return '';
  }
}

export function clearPrecutoverToken() {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(PRECUTOVER_TOKEN_KEY);
    window.localStorage.removeItem(PRECUTOVER_TOKEN_KEY);
  } catch {
    // ignore storage errors
  }
}

export async function getAccessToken({ forceRefresh = false } = {}) {
  if (supabase) {
    try {
      if (!forceRefresh) {
        const { data } = await supabase.auth.getSession();
        const sess = data?.session;
        const expMs = Number(sess?.expires_at || 0) * 1000;
        const stillFresh = Boolean(sess?.access_token) && (!expMs || expMs - Date.now() > 90_000);
        if (stillFresh) {
          return sess.access_token;
        }
      }
      const { data: refreshed } = await supabase.auth.refreshSession();
      if (refreshed?.session?.access_token) {
        clearPrecutoverToken();
        return refreshed.session.access_token;
      }
    } catch {
      // 刷新失敗時退回檢查本機暫存憑證
    }
  }
  return getPrecutoverToken();
}

export async function callProtectedApi(path, body = {}) {
  const sendWithToken = async (token) => {
    const headers = { 'Content-Type': 'application/json' };
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
    const res = await fetch(path, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    return { res, data };
  };

  let token = await getAccessToken();
  let { res, data } = await sendWithToken(token);

  // 若回傳 401（例如 JWT 剛過期），強制刷新一次 Supabase Token 後自動重試
  if (res.status === 401 && supabase) {
    const freshToken = await getAccessToken({ forceRefresh: true });
    if (freshToken && freshToken !== token) {
      token = freshToken;
      ({ res, data } = await sendWithToken(token));
    }
  }

  if (res.status === 401) {
    return {
      ok: false,
      status: 401,
      data: {
        ...data,
        error:
          '登入憑證已過期，請先點右上角「登出」再重新登入一次，即可正常連線手錶與推播功能',
      },
    };
  }
  return { ok: res.ok, status: res.status, data };
}

function isLocalDevHost() {
  return Boolean(
    import.meta.env.DEV &&
      typeof window !== 'undefined' &&
      ['localhost', '127.0.0.1'].includes(window.location?.hostname)
  );
}

function isFunctionsEndpointUnavailable(res, data) {
  if (!res) return true;
  if (res.status === 404) return true;
  if (res.status === 503 && data?.code === 'V4_CUTOVER_PENDING') return true;
  const ct = String(res.headers?.get?.('content-type') || '');
  if (!ct.includes('application/json')) return true;
  return false;
}

export async function verifyCoachLogin(username, password) {
  const u = String(username || '').trim();
  const p = String(password || '');
  if (!u || !p) return { ok: false, error: '請輸入帳號與密碼' };

  const tryLegacyOrLocalDev = async () => {
    if (supabase) {
      const { data: rpcOk, error } = await supabase.rpc('verify_coach_login', {
        p_user: u,
        p_pass: p,
      });
      if (!error) {
        return {
          ok: Boolean(rpcOk),
          source: 'legacy_rpc_pre_cutover',
          cutoverPending: true,
          error: rpcOk ? null : '帳號或密碼錯誤',
        };
      }
    }
    // 僅限本機開發預覽 (localhost / 127.0.0.1 且 import.meta.env.DEV)，正式建置會完全移除此分支
    if (import.meta.env.DEV && isLocalDevHost() && u.toLowerCase() === 'mdjh' && p === 'mdjh') {
      return {
        ok: true,
        source: 'local_dev_preview',
        cutoverPending: true,
      };
    }
    return null;
  };

  try {
    const res = await fetch('/api/auth-coach', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'login', username: u, password: p }),
    });
    const isJson = String(res.headers?.get?.('content-type') || '').includes('application/json');
    const data = isJson ? await res.json().catch(() => ({})) : {};

    if (res.ok && isJson && data?.access_token && data?.refresh_token) {
      if (supabase) {
        await supabase.auth.setSession({
          access_token: data.access_token,
          refresh_token: data.refresh_token,
        });
      }
      return {
        ok: true,
        source: 'v4_jwt',
        profile: data.profile || null,
      };
    }

    if (res.ok && isJson && data?.precutover_token) {
      savePrecutoverToken(data.precutover_token);
      return {
        ok: true,
        source: 'v4_precutover_hmac',
        cutoverPending: Boolean(data.cutoverPending),
        profile: data.profile || null,
      };
    }

    // 當本機 Vite 預覽未啟動 Netlify Functions (404 / 回傳 HTML) 或尚未完成 Cutover (503) 時，改走既有雲端 RPC
    if (isFunctionsEndpointUnavailable(res, data)) {
      const fallback = await tryLegacyOrLocalDev();
      if (fallback) return fallback;
    }

    return {
      ok: false,
      status: res.status,
      error: data?.error || '帳號或密碼錯誤',
    };
  } catch {
    if (import.meta.env.DEV && isLocalDevHost()) {
      const fallback = await tryLegacyOrLocalDev();
      if (fallback) return fallback;
    }
    return {
      ok: false,
      source: 'network_unavailable',
      error: '無法連線後端認證服務，請確認網路連線',
    };
  }
}

export async function updateCoachPassword(oldPass, newPass) {
  const res = await callProtectedApi('/api/auth-coach', {
    action: 'change_password',
    currentPassword: String(oldPass || ''),
    newPassword: String(newPass || ''),
  });

  if (res.ok && res.data?.ok) return true;

  if (
    (res.status === 404 || (res.status === 503 && res.data?.code === 'V4_CUTOVER_PENDING')) &&
    supabase
  ) {
    const { data, error } = await supabase.rpc('update_coach_password', {
      p_old_pass: String(oldPass || ''),
      p_new_pass: String(newPass || ''),
    });
    if (error) throw error;
    return Boolean(data);
  }

  throw new Error(res.data?.error || '更新密碼失敗');
}

export async function fetchMyCoachProfileDetailed() {
  if (!supabase) return { profile: null, error: new Error('Supabase not configured') };
  try {
    const { data, error } = await supabase.rpc('get_my_coach_profile');
    if (error) return { profile: null, error };
    const profile = Array.isArray(data) ? data[0] || null : data || null;
    return { profile, error: null };
  } catch (err) {
    return { profile: null, error: err };
  }
}

export async function fetchMyCoachProfile() {
  const { profile } = await fetchMyCoachProfileDetailed();
  return profile;
}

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

/** v5.8 讀取全隊去識別化 PB 排行榜（未設定雲端或未執行遷移時回傳 null，讓畫面改用本機清單） */
export async function fetchTeamBests() {
  if (!isSupabaseConfigured || !supabase) return null;
  const { data, error } = await supabase.rpc('get_team_bests');
  if (error) {
    if (isSchemaMissingError(error)) return null;
    throw error;
  }
  if (!Array.isArray(data)) return [];
  return data.map((r) => ({
    athleteKey: r.athlete_key,
    maskedName: r.masked_name || '選手',
    groupId: r.group_id || '',
    sex: r.sex || '',
    grade: r.grade || '',
    event: r.event || '',
    mark: r.mark || '',
    markDate: r.mark_date || '',
    isMe: Boolean(r.is_me),
  }));
}

export async function fetchAthleteConsents(athleteId) {
  if (!supabase || !isUuid(athleteId)) return [];
  const { data, error } = await supabase
    .from('consent_logs')
    .select('*')
    .eq('athlete_id', athleteId)
    .order('consented_at', { ascending: false });
  if (error) {
    if (isSchemaMissingError(error)) return [];
    throw error;
  }
  return data || [];
}

export async function fetchActiveConsentMap() {
  if (!supabase) return { schemaReady: false, map: {} };
  const { data, error } = await supabase
    .from('consent_logs')
    .select('id, athlete_id, policy_version, allow_wearable_sync, post_graduation_action')
    .is('revoked_at', null)
    .order('consented_at', { ascending: true });
  if (error) {
    if (isSchemaMissingError(error)) return { schemaReady: false, map: {} };
    return { schemaReady: true, map: {} };
  }
  const map = {};
  for (const row of data || []) {
    map[row.athlete_id] = row;
  }
  return { schemaReady: true, map };
}

export async function insertAthleteConsent(payload) {
  if (!supabase) throw new Error('尚未連線 Supabase');
  const { data, error } = await supabase
    .from('consent_logs')
    .insert(payload)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function revokeAthleteConsent(consentId) {
  if (!supabase || !isUuid(consentId)) return;
  const { error } = await supabase
    .from('consent_logs')
    .update({ revoked_at: new Date().toISOString() })
    .eq('id', consentId);
  if (error) throw error;
}

// ==========================================
// 2. 資料表與前端模型雙向映射 (athletes / training_logs / workouts)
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

  // 若最新 log 具備 HRV / sleep / DOMS，覆蓋為最新狀態
  const latestLog = mappedLogs.length > 0 ? mappedLogs[mappedLogs.length - 1] : null;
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
      todayRmssd: latestLog?.hrvMs ?? baseHrv.todayRmssd,
    },
    sleep: {
      ...baseSleep,
      hours: latestLog?.sleepHours ?? baseSleep.hours,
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

export async function fetchSyncAuditLogs(athleteId = null, limit = 10) {
  if (!supabase) return [];
  let query = supabase
    .from('sync_audit_logs')
    .select('*')
    .order('synced_at', { ascending: false })
    .limit(limit);
  if (athleteId && isUuid(athleteId)) {
    query = query.eq('athlete_id', athleteId);
  }
  const { data, error } = await query;
  if (error) {
    if (isSchemaMissingError(error)) return [];
    throw error;
  }
  return data || [];
}

export async function insertSyncAuditLog(entry) {
  if (!supabase || !isUuid(entry?.athlete_id)) return null;
  const { data, error } = await supabase
    .from('sync_audit_logs')
    .insert(entry)
    .select()
    .maybeSingle();
  if (error) {
    if (isSchemaMissingError(error)) return null;
    throw error;
  }
  return data;
}

export async function syncJumpWorkoutsToSupabase() {
  if (!supabase) throw new Error('尚未設定 Supabase 連線');
  const rowsWithGroups = JUMP_WORKOUTS.map((w) => ({
    id: w.id,
    code: w.code,
    name: w.name,
    goal: w.goal,
    phases: w.phases,
    is_extended: Boolean(w.isExtended),
    group_ids: w.group_ids,
    payload: {
      ...w,
      groupIds: w.group_ids,
    },
    updated_at: new Date().toISOString(),
  }));

  // 只補缺少的課表；雲端已有的（可能是教練改過的）不覆蓋
  let { error } = await supabase.from('workouts').upsert(rowsWithGroups, { onConflict: 'id', ignoreDuplicates: true });
  if (error && isSchemaMissingError(error)) {
    const fallbackRows = rowsWithGroups.map(({ group_ids: _ignored, ...rest }) => rest);
    ({ error } = await supabase.from('workouts').upsert(fallbackRows, { onConflict: 'id', ignoreDuplicates: true }));
  }
  if (error) throw error;
  return rowsWithGroups.length;
}

export async function fetchWorkouts() {
  if (!supabase) return [];
  let { data, error } = await supabase
    .from('workouts')
    .select('*')
    .is('deleted_at', null)
    .order('code', { ascending: true });
  if (error && isSchemaMissingError(error)) {
    ({ data, error } = await supabase
      .from('workouts')
      .select('*')
      .order('code', { ascending: true }));
  }
  if (error) throw error;
  return (data || []).map((row) => {
    const merged = {
      ...(row.payload || {}),
      id: row.id,
      code: row.code,
      name: row.name,
      goal: row.goal,
      phases: Array.isArray(row.phases) ? row.phases : row.payload?.phases || [],
      isExtended: Boolean(row.is_extended),
    };
    const gIds = Array.isArray(row.group_ids) && row.group_ids.length > 0
      ? row.group_ids
      : getWorkoutGroupIds(merged);
    return { ...merged, groupIds: gIds };
  });
}

export async function upsertWorkout(workout) {
  if (!supabase) return;
  const gIds = getWorkoutGroupIds(workout);
  const basePayload = {
    id: workout.id,
    code: workout.code,
    name: workout.name,
    goal: workout.goal,
    phases: workout.phases || [],
    is_extended: Boolean(workout.isExtended),
    payload: { ...workout, groupIds: gIds },
    updated_at: new Date().toISOString(),
  };

  let { error } = await supabase
    .from('workouts')
    .upsert({ ...basePayload, group_ids: gIds }, { onConflict: 'id' });
  if (error && isSchemaMissingError(error)) {
    ({ error } = await supabase
      .from('workouts')
      .upsert(basePayload, { onConflict: 'id' }));
  }
  if (error) throw error;
}

export async function deleteWorkoutDb(workoutId) {
  if (!supabase) return;
  const { error } = await supabase.from('workouts').delete().eq('id', workoutId);
  if (error) throw error;
}

export async function fetchAppConfig() {
  if (!supabase) return {};
  const { data, error } = await supabase.from('app_config').select('key, value');
  if (error) throw error;
  return Object.fromEntries((data || []).map((row) => [row.key, row.value]));
}

export async function updateAppConfig(key, value) {
  if (!supabase) return;
  const { error } = await supabase
    .from('app_config')
    .upsert({ key, value, updated_at: new Date().toISOString() }, { onConflict: 'key' });
  if (error) throw error;
}

// ==========================================
// 4. v3.0 任意多選對象週課表 CRUD (weekly_plan_sheets / weekly_plan_assignments)
// ==========================================

export function dbWeeklySheetToApp(row) {
  return {
    id: row.id,
    weekStart: String(row.week_start || '').slice(0, 10),
    title: row.title || '週訓練課表',
    groupId: row.group_id || null,
    targetPhase: row.target_phase || 'SPP',
    phaseNote: row.phase_note || '',
    payload: row.payload || null,
    createdAt: row.created_at || null,
    updatedAt: row.updated_at || null,
  };
}

export function dbWeeklyAssignmentToApp(row) {
  return {
    athleteId: row.athlete_id,
    weekStart: String(row.week_start || '').slice(0, 10),
    sheetId: row.sheet_id,
    assignedAt: row.assigned_at || null,
  };
}

export async function fetchWeeklySheetsAndAssignments() {
  if (!supabase) return { sheets: null, assignments: null, schemaReady: false };
  let sheetsRes = await supabase
    .from('weekly_plan_sheets')
    .select('*')
    .is('deleted_at', null)
    .order('week_start', { ascending: false })
    .order('created_at', { ascending: true });
  if (sheetsRes.error && isSchemaMissingError(sheetsRes.error)) {
    sheetsRes = await supabase
      .from('weekly_plan_sheets')
      .select('*')
      .order('week_start', { ascending: false })
      .order('created_at', { ascending: true });
  }
  const assignsRes = await supabase.from('weekly_plan_assignments').select('*');

  if (sheetsRes.error || assignsRes.error) {
    const err = sheetsRes.error || assignsRes.error;
    if (isSchemaMissingError(err)) {
      return { sheets: null, assignments: null, schemaReady: false };
    }
    throw err;
  }

  return {
    sheets: (sheetsRes.data || []).map(dbWeeklySheetToApp),
    assignments: (assignsRes.data || []).map(dbWeeklyAssignmentToApp),
    schemaReady: true,
  };
}

export async function upsertWeeklyPlanSheetDb(sheet) {
  if (!supabase || !sheet) return null;
  const row = {
    week_start: sheet.weekStart,
    title: sheet.title,
    group_id: sheet.groupId || null,
    target_phase: sheet.targetPhase || 'SPP',
    phase_note: sheet.phaseNote || '',
    payload: sheet.payload,
    updated_at: new Date().toISOString(),
  };
  if (isUuid(sheet.id)) {
    row.id = sheet.id;
  }
  const { data, error } = await supabase
    .from('weekly_plan_sheets')
    .upsert(row, { onConflict: 'id' })
    .select()
    .single();
  if (error) {
    if (isSchemaMissingError(error)) return null;
    throw error;
  }
  return dbWeeklySheetToApp(data);
}

export async function deleteWeeklyPlanSheetDb(sheetId) {
  if (!supabase || !isUuid(sheetId)) return;
  const { error } = await supabase.from('weekly_plan_sheets').delete().eq('id', sheetId);
  if (error && !isSchemaMissingError(error)) throw error;
}

export async function syncSheetAssignmentsDb(weekStart, sheetId, athleteIds = []) {
  if (!supabase || !isUuid(sheetId)) return;
  const validIds = (athleteIds || []).filter((id) => isUuid(id));

  // 1. 先刪除原本指派至此 sheetId 但已取消勾選的關聯
  const { data: existingForSheet, error: selErr } = await supabase
    .from('weekly_plan_assignments')
    .select('athlete_id')
    .eq('week_start', weekStart)
    .eq('sheet_id', sheetId);
  if (selErr) {
    if (isSchemaMissingError(selErr)) return;
    throw selErr;
  }
  const keepSet = new Set(validIds);
  const toDelete = (existingForSheet || [])
    .map((r) => r.athlete_id)
    .filter((id) => !keepSet.has(id));

  if (toDelete.length > 0) {
    const { error: delErr } = await supabase
      .from('weekly_plan_assignments')
      .delete()
      .eq('week_start', weekStart)
      .eq('sheet_id', sheetId)
      .in('athlete_id', toDelete);
    if (delErr && !isSchemaMissingError(delErr)) throw delErr;
  }

  // 2. 以複合主鍵 (athlete_id, week_start) Upsert 新勾選對象（覆蓋他表自動生效）
  if (validIds.length > 0) {
    const now = new Date().toISOString();
    const rows = validIds.map((athleteId) => ({
      athlete_id: athleteId,
      week_start: weekStart,
      sheet_id: sheetId,
      assigned_at: now,
    }));
    const { error: upErr } = await supabase
      .from('weekly_plan_assignments')
      .upsert(rows, { onConflict: 'athlete_id,week_start' });
    if (upErr && !isSchemaMissingError(upErr)) throw upErr;
  }
}
