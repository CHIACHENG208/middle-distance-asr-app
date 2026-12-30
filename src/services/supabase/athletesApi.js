/** 選手表（athletes）的讀寫；讀全隊時一起帶近期訓練紀錄 */
import { normalizeAthleteTelemetry } from '../../engine/metricsEngine';
import { appAthleteToDb, dbAthleteToApp } from './athleteMapping';
import { isSchemaMissingError, isUuid, supabase } from './core';
import { DEFAULT_TEAM_LOG_LOOKBACK_DAYS, getLookbackCutoffDate } from './lookback';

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
