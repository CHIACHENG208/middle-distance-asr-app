// 選手自助資料（痛點紀錄、自建鞋款）的存取層。
// 資料表尚未建立（未執行 migration_v4_06）時，讀取回傳 missing: true，寫入丟出 PAIN_TABLE_MISSING，
// 讓畫面能明確告知「功能尚未啟用」，而不是默默丟資料。
import { supabase, isSchemaMissingError, isUuid } from './supabaseClient';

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
  if (!ready(athleteId)) throw new Error('尚未連線到雲端，無法新增鞋款');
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
  if (!ready(athleteId)) throw new Error('尚未連線到雲端，痛點紀錄未送出');
  const rows = entries.map((e) => painEntryToRow(athleteId, date, e));
  const { data, error } = await supabase.from('athlete_pain_logs').insert(rows).select(PAIN_COLUMNS);
  if (error) {
    if (isSchemaMissingError(error)) {
      const e = new Error('PAIN_TABLE_MISSING');
      e.code = 'PAIN_TABLE_MISSING';
      throw e;
    }
    throw error;
  }
  return (data || []).map(mapPainRow);
}

/** 撤回（軟刪除）一筆痛點；選手只能撤回，不能改內容（見 migration 的 trigger） */
export async function withdrawPainEntry(id) {
  const { error } = await supabase
    .from('athlete_pain_logs')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', id);
  if (error) throw error;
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
  const { data, error } = await supabase
    .from('athlete_pain_logs')
    .select(PAIN_COLUMNS)
    .eq('athlete_id', athleteId)
    .gte('log_date', fromDate)
    .is('deleted_at', null)
    .order('log_date', { ascending: true });
  if (error) {
    if (isSchemaMissingError(error)) return { rows: [], missing: true };
    throw error;
  }
  return { rows: (data || []).map(mapPainRow), missing: false };
}
