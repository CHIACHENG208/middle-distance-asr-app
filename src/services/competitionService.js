/**
 * 官方賽事成績庫雲端與本機雙軌持久化服務 (Module 7)
 * - 若 Supabase 已建立 competition_results 表則直接讀寫雲端表；
 * - 同時鏡像備援至本機快取與選手 specialtyMetrics.competitionResults，確保未重跑 SQL 前亦可 100% 跨裝置運作。
 */
import { isSchemaMissingError, isSupabaseConfigured, supabase } from './supabaseClient';

const LOCAL_COMP_RESULTS_KEY = 'md_track_competition_results_v1';

export function loadLocalCompetitionResults() {
  try {
    const raw = window.localStorage.getItem(LOCAL_COMP_RESULTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLocalCompetitionResults(list = []) {
  try {
    window.localStorage.setItem(LOCAL_COMP_RESULTS_KEY, JSON.stringify(list));
  } catch {
    // ignore storage quota errors
  }
}

export async function fetchCompetitionResults() {
  const local = loadLocalCompetitionResults();
  if (!isSupabaseConfigured || !supabase) {
    return local;
  }
  try {
    const { data, error } = await supabase
      .from('competition_results')
      .select('*')
      .is('deleted_at', null)
      .order('meet_date', { ascending: false })
      .limit(1000);
    if (error) {
      if (isSchemaMissingError(error)) return local;
      throw error;
    }
    if (Array.isArray(data)) {
      saveLocalCompetitionResults(data);
      return data;
    }
    return local;
  } catch {
    return local;
  }
}

export async function upsertCompetitionResultCloud(entry) {
  const row = {
    id: entry.id,
    athlete_id: entry.athleteId || entry.athlete_id,
    meet_name: entry.meetName || entry.meet_name || '正式賽會',
    meet_date: entry.meetDate || entry.meet_date,
    event: entry.event,
    mark_raw: entry.markRaw || entry.mark_raw,
    mark_value: entry.markValue ?? entry.mark_value ?? null,
    wind: entry.wind !== '' && entry.wind !== null && entry.wind !== undefined ? Number(entry.wind) : null,
    place: entry.place || '',
    round: entry.round || '決賽',
    notes: entry.notes || '',
    deleted_at: null,
  };

  const currentLocal = loadLocalCompetitionResults();
  const nextLocal = [row, ...currentLocal.filter((x) => x.id !== row.id)];
  saveLocalCompetitionResults(nextLocal);

  if (!isSupabaseConfigured || !supabase) {
    return { savedToTable: false, row };
  }

  try {
    const { error } = await supabase.from('competition_results').upsert(row, { onConflict: 'id' });
    if (error) {
      if (isSchemaMissingError(error)) return { savedToTable: false, row };
      throw error;
    }
    return { savedToTable: true, row };
  } catch {
    return { savedToTable: false, row };
  }
}

/**
 * 選手自己填成績。這張表只有教練能直接寫，選手走資料庫函式。
 * 回傳 { ok, id, keptCoach, missing }；missing＝資料庫還沒更新，只存在這支手機。
 */
export async function submitOwnResult(row) {
  const keepLocal = () => saveLocalCompetitionResults([row, ...loadLocalCompetitionResults().filter((x) => x.id !== row.id)]);
  if (!isSupabaseConfigured || !supabase) {
    keepLocal();
    return { ok: true, id: row.id };
  }
  const { data, error } = await supabase.rpc('athlete_submit_result', {
    p_athlete_id: row.athlete_id, p_meet_name: row.meet_name, p_meet_date: row.meet_date, p_event: row.event,
    p_round: row.round, p_mark_raw: row.mark_raw, p_mark_value: row.mark_value, p_wind: row.wind,
  });
  if (error) {
    const missing = isSchemaMissingError(error);
    if (missing) keepLocal();
    return { ok: false, missing, message: error.message };
  }
  const saved = Array.isArray(data) ? data[0] : data;
  return { ok: true, id: saved?.id || row.id, keptCoach: Boolean(saved?.kept_coach) };
}

export async function upsertCompetitionResultsBatchCloud(entries = []) {
  const rows = (Array.isArray(entries) ? entries : []).map((entry) => ({
    id: entry.id,
    athlete_id: entry.athleteId || entry.athlete_id,
    meet_name: entry.meetName || entry.meet_name || '正式賽會',
    meet_date: entry.meetDate || entry.meet_date,
    event: entry.event,
    mark_raw: entry.markRaw || entry.mark_raw,
    mark_value: entry.markValue ?? entry.mark_value ?? null,
    wind:
      entry.wind !== '' && entry.wind !== null && entry.wind !== undefined
        ? Number(entry.wind)
        : null,
    place: entry.place || '',
    round: entry.round || '決賽',
    notes: entry.notes || '',
    deleted_at: null,
  }));

  if (rows.length === 0) return { savedToTable: true, rows: [] };

  const currentLocal = loadLocalCompetitionResults();
  const incomingIds = new Set(rows.map((r) => r.id));
  const nextLocal = [...rows, ...currentLocal.filter((x) => !incomingIds.has(x.id))];
  saveLocalCompetitionResults(nextLocal);

  if (!isSupabaseConfigured || !supabase) {
    return { savedToTable: false, rows };
  }

  try {
    const { error } = await supabase
      .from('competition_results')
      .upsert(rows, { onConflict: 'id' });
    if (error) {
      if (isSchemaMissingError(error)) return { savedToTable: false, rows };
      throw error;
    }
    return { savedToTable: true, rows };
  } catch {
    return { savedToTable: false, rows };
  }
}

export async function softDeleteCompetitionResultCloud(resultId) {
  const deletedAt = new Date().toISOString();
  const currentLocal = loadLocalCompetitionResults().filter((x) => x.id !== resultId);
  saveLocalCompetitionResults(currentLocal);

  if (!isSupabaseConfigured || !supabase) return false;
  try {
    const { error } = await supabase
      .from('competition_results')
      .update({ deleted_at: deletedAt })
      .eq('id', resultId);
    if (error && isSchemaMissingError(error)) return false;
    return !error;
  } catch {
    return false;
  }
}
