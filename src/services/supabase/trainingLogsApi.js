/** 訓練紀錄表（training_logs）的讀寫 */
import { isSchemaMissingError, isUuid, supabase } from './core';
import { appLogToDb, dbLogToApp } from './trainingLogMapping';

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

/** 有編號就覆寫同一筆。以前只有 daily- 會覆寫，把感覺補進手錶紀錄時會撞編號，被當成送過而遺失 */
export function writeLogRow(client, row) {
  const table = client.from('training_logs');
  return (row.external_id ? table.upsert(row, { onConflict: 'external_id' }) : table.insert(row)).select().single();
}

export async function addTrainingLog(athleteId, logPayload) {
  if (!supabase || !isUuid(athleteId)) return null;
  const dbRow =
    logPayload.log_date !== undefined ? logPayload : appLogToDb(athleteId, logPayload, { includeV3Columns: true });
  const writeRow = (row) => writeLogRow(supabase, row);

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
