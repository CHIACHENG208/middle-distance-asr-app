// 選手自助資料（痛點紀錄、自建鞋款）的存取層。
// 資料表尚未建立（未執行 migration_v4_06）時，讀取回傳 missing: true，寫入丟出 PAIN_TABLE_MISSING，
// 讓畫面能明確告知「功能尚未啟用」，而不是默默丟資料。
import { supabase, isSchemaMissingError, isUuid } from './supabaseClient';
import { pendingPain } from '../utils/offlineQueue';

const GEAR_COLUMNS = 'id, athlete_id, kind, name, max_km, retired, created_by, created_at';
const PAIN_COLUMNS = 'id, athlete_id, log_date, site_code, site_label, side, pain_types, nrs, timing';

export function mapGearRow(r) {
  return {
    id: r.id,
    athleteId: r.athlete_id,
    kind: r.kind,
    name: r.name,
    maxKm: Number(r.max_km),
    retired: Boolean(r.retired),
    createdBy: r.created_by,
  };
}

export function mapPainRow(r) {
  return {
    id: r.id,
    athleteId: r.athlete_id,
    date: r.log_date,
    siteCode: r.site_code,
    siteLabel: r.site_label,
    side: r.side,
    painTypes: r.pain_types || [],
    nrs: Number(r.nrs),
    timing: r.timing,
  };
}

/** 痛點草稿 → 資料表欄位（純函式，可測試） */
export function painEntryToRow(athleteId, date, entry) {
  return {
    ...(isUuid(entry.id) ? { id: entry.id } : {}),
    athlete_id: athleteId,
    log_date: date,
    site_code: entry.siteCode,
    site_label: entry.siteLabel,
    side: entry.side,
    pain_types: entry.painTypes,
    nrs: entry.nrs,
    timing: entry.timing,
  };
}

function ready(athleteId) {
  return Boolean(supabase) && isUuid(athleteId);
}

/** 讀取選手自建鞋款。回傳 { rows, missing } */
export async function fetchAthleteGear(athleteId) {
  if (!ready(athleteId)) return { rows: [], missing: false };
  const { data, error } = await supabase
    .from('athlete_gear')
    .select(GEAR_COLUMNS)
    .eq('athlete_id', athleteId)
    .order('created_at', { ascending: true });
  if (error) {
    if (isSchemaMissingError(error)) return { rows: [], missing: true };
    throw error;
  }
  return { rows: (data || []).map(mapGearRow), missing: false };
}

/** 新增鞋款。同名由資料庫唯一索引擋下，錯誤會往上丟 */
export async function createAthleteGear(athleteId, { kind, name, maxKm }, createdBy = 'athlete') {
  if (!ready(athleteId)) throw new Error('現在沒網路，加不了鞋子');
  const { data, error } = await supabase
    .from('athlete_gear')
    .insert({
      athlete_id: athleteId,
      kind,
      name: String(name).trim(),
      max_km: Number(maxKm),
      created_by: createdBy,
    })
    .select(GEAR_COLUMNS)
    .single();
  if (error) {
    if (isSchemaMissingError(error)) {
      const e = new Error('PAIN_TABLE_MISSING');
      e.code = 'PAIN_TABLE_MISSING';
      throw e;
    }
    throw error;
  }
  return mapGearRow(data);
}

/** 寫入一天的痛點（一次多筆）。資料表缺失時丟出 PAIN_TABLE_MISSING，絕不靜默略過 */
export async function insertPainEntries(athleteId, date, entries = []) {
  if (entries.length === 0) return [];
  if (!ready(athleteId)) throw new Error('現在沒網路，痛點沒有送出');
  const rows = entries.map((e) => painEntryToRow(athleteId, date, e));
  const write = (list) => supabase.from('athlete_pain_logs').insert(list).select(PAIN_COLUMNS);
  let { data, error } = await write(rows);
  // 同一個編號已經在資料庫：上次其實有存到，只是沒收到回應。改成一筆一筆送，存過的跳過
  if (error?.code === '23505') {
    data = [];
    error = null;
    for (const row of rows) {
      const one = await write([row]);
      if (one.error && one.error.code !== '23505') {
        error = one.error;
        break;
      }
      data.push(...(one.data || []));
    }
  }
  if (error) {
    if (isSchemaMissingError(error)) {
      const e = new Error('PAIN_TABLE_MISSING');
      e.code = 'PAIN_TABLE_MISSING';
      throw e;
    }
    throw error;
  }
  const mapped = (data || []).map(mapPainRow);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('mdjh-pain-updated', { detail: { athleteId } }));
  }
  return mapped;
}

/** 教練／選手切換自建鞋款退役狀態 */
export async function toggleAthleteGearRetired(id, retired) {
  if (!supabase || !id) throw new Error('尚未連線到雲端');
  const { data, error } = await supabase
    .from('athlete_gear')
    .update({ retired: Boolean(retired) })
    .eq('id', id)
    .select(GEAR_COLUMNS)
    .single();
  if (error) throw error;
  return mapGearRow(data);
}

/** 教練刪除選手自建鞋款（RLS 僅允許教練，選手端改採退役） */
export async function deleteAthleteGear(id) {
  if (!supabase || !id) throw new Error('尚未連線到雲端');
  const { error } = await supabase.from('athlete_gear').delete().eq('id', id);
  if (error) throw error;
  return true;
}

/**
 * 選手自助更新今日生理快照（HRV / 靜息心率 / 睡眠時數），走 v4_09 SECURITY DEFINER RPC，
 * 不開放選手直接 UPDATE athletes 全表。若尚未執行 migration_v4_09 則安全略過回傳 { skipped: true }。
 */
export async function updateAthleteSelfWellnessRpc(athleteId, { hrvMs, rhrBpm, sleepHours } = {}) {
  if (!ready(athleteId)) return { ok: false, skipped: true };
  const pHrv = Number(hrvMs) > 10 ? Number(hrvMs) : null;
  const pRhr = Number(rhrBpm) > 30 ? Number(rhrBpm) : null;
  const pSleep = Number(sleepHours) > 0 ? Number(sleepHours) : null;
  if (pHrv == null && pRhr == null && pSleep == null) return { ok: false, skipped: true };

  const { data, error } = await supabase.rpc('athlete_update_self_wellness', {
    p_athlete_id: athleteId,
    p_hrv_ms: pHrv,
    p_rhr_bpm: pRhr,
    p_sleep_hours: pSleep,
  });
  if (error) {
    if (isSchemaMissingError(error)) return { ok: false, missing: true };
    throw error;
  }
  return { ok: Boolean(data), missing: false };
}

/** 撤回（軟刪除）一筆痛點；選手只能撤回，不能改內容（見 migration 的 trigger） */
export async function withdrawPainEntry(id) {
  const { error } = await supabase
    .from('athlete_pain_logs')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', id);
  if (error) throw error;
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('mdjh-pain-updated', { detail: {} }));
  }
}

/** 讀取一段日期的痛點（未撤回）。教練端由 RLS 自動限制在授權組別 */
export async function fetchPainLogsForDate(date) {
  if (!supabase) return { rows: [], missing: false };
  const { data, error } = await supabase
    .from('athlete_pain_logs')
    .select(`${PAIN_COLUMNS}, deleted_at`)
    .eq('log_date', date)
    .is('deleted_at', null);
  if (error) {
    if (isSchemaMissingError(error)) return { rows: [], missing: true };
    throw error;
  }
  return { rows: (data || []).map(mapPainRow), missing: false };
}

/** 讀取一位選手近幾天的痛點，供趨勢判斷 */
export async function fetchRecentPain(athleteId, fromDate) {
  if (!ready(athleteId)) return { rows: [], missing: false };
  // 還沒上傳的也要算進來，今天的建議才會跟著調整
  const waiting = pendingPain(athleteId).filter((r) => r.date >= fromDate);
  const { data, error } = await supabase
    .from('athlete_pain_logs')
    .select(PAIN_COLUMNS)
    .eq('athlete_id', athleteId)
    .gte('log_date', fromDate)
    .is('deleted_at', null)
    .order('log_date', { ascending: true });
  if (error) {
    if (isSchemaMissingError(error)) return { rows: [], missing: true };
    if (waiting.length) return { rows: waiting, missing: false };
    throw error;
  }
  const rows = (data || []).map(mapPainRow);
  return { rows: [...rows, ...waiting.filter((w) => !rows.some((r) => r.id === w.id))], missing: false };
}
