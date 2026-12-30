import { getWorkoutGroupIds } from '../../data/defaultGroups';
import { JUMP_WORKOUTS } from '../../data/jumpWorkouts';
import { isSchemaMissingError, isUuid, supabase } from './core';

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

  let { error } = await supabase
    .from('workouts')
    .upsert(rowsWithGroups, { onConflict: 'id', ignoreDuplicates: true });
  if (error && isSchemaMissingError(error)) {
    const fallbackRows = rowsWithGroups.map(({ group_ids: _ignored, ...rest }) => rest);
    ({ error } = await supabase
      .from('workouts')
      .upsert(fallbackRows, { onConflict: 'id', ignoreDuplicates: true }));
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
    const gIds =
      Array.isArray(row.group_ids) && row.group_ids.length > 0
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
    ({ error } = await supabase.from('workouts').upsert(basePayload, { onConflict: 'id' }));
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

/**
 * 週課表的寫入要等雲端回答才改畫面，所以不能無限等。15 秒是起始值。
 * 時間到算沒存到；教練再按一次會寫到同一份，不會多出來。
 */
const WEEKLY_WRITE_TIMEOUT_MS = 15000;
export function withTimeout(query) {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), WEEKLY_WRITE_TIMEOUT_MS);
  return Promise.resolve(query.abortSignal(stop.signal)).finally(() => clearTimeout(timer));
}

/** 資料庫真的沒有這張表。暫時忙線（PGRST002）的訊息也會提到 schema cache，不能算 */
const isTableMissing = (err) => ['PGRST205', '42P01'].includes(String(err?.code || ''));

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
    if (isTableMissing(sheetsRes.error) || isTableMissing(assignsRes.error)) {
      return { sheets: null, assignments: null, schemaReady: false };
    }
    throw sheetsRes.error || assignsRes.error;
  }

  return {
    sheets: (sheetsRes.data || []).map(dbWeeklySheetToApp),
    assignments: (assignsRes.data || []).map(dbWeeklyAssignmentToApp),
    schemaReady: true,
  };
}

/** 存一份週課表。在垃圾桶裡的會一起拿出來，不然會顯示已發布、選手卻看不到 */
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
  const save = (body) =>
    withTimeout(supabase.from('weekly_plan_sheets').upsert(body, { onConflict: 'id' }).select().single());
  let { data, error } = await save({ ...row, deleted_at: null });
  // 舊資料庫還沒有 deleted_at 這一欄
  if (error && ['PGRST204', '42703'].includes(error.code)) ({ data, error } = await save(row));
  if (error) throw error;
  return dbWeeklySheetToApp(data);
}

export async function deleteWeeklyPlanSheetDb(sheetId) {
  if (!supabase || !isUuid(sheetId)) return;
  const { error } = await supabase.from('weekly_plan_sheets').delete().eq('id', sheetId);
  if (error && !isSchemaMissingError(error)) throw error;
}

/** 這份課表現在有哪些人。只讀，可以和存課表同時送；讀失敗放在 error，不丟出來 */
export async function readSheetSeatsDb(weekStart, sheetId) {
  if (!supabase || !isUuid(sheetId)) return { data: [], error: null };
  return withTimeout(
    supabase.from('weekly_plan_assignments').select('athlete_id').eq('week_start', weekStart).eq('sheet_id', sheetId)
  ).then((r) => r, (error) => ({ data: null, error }));
}

/** 讓這份課表的名單剛好是這些人。課表要先存好才能叫這支。seats 是先讀好的 readSheetSeatsDb */
export async function syncSheetAssignmentsDb(weekStart, sheetId, athleteIds = [], seats = null) {
  if (!supabase || !isUuid(sheetId)) return;
  const { data: existing, error } = await (seats || readSheetSeatsDb(weekStart, sheetId));
  if (error) throw error;
  const keepSet = new Set(athleteIds || []);
  const toDelete = (existing || []).map((r) => r.athlete_id).filter((id) => !keepSet.has(id));

  const removeOthers = async () => {
    if (toDelete.length === 0) return;
    const { error: delErr } = await withTimeout(
      supabase
        .from('weekly_plan_assignments')
        .delete()
        .eq('week_start', weekStart)
        .eq('sheet_id', sheetId)
        .in('athlete_id', toDelete)
    );
    if (delErr) throw delErr;
  };
  // 移出和排入的是不同的人，可以同時送。兩件都有結果才往下，失敗時改回原狀才不會和還在路上的撞在一起
  const done = await Promise.allSettled([removeOthers(), assignAthletesDb(weekStart, sheetId, athleteIds)]);
  const failed = done.find((r) => r.status === 'rejected');
  if (failed) throw failed.reason;
}

/** 把這些人放到這份課表，名單上其他人不動。一個人一週只有一份，會從原本那份移過來 */
export async function assignAthletesDb(weekStart, sheetId, athleteIds = []) {
  const validIds = (athleteIds || []).filter((id) => isUuid(id));
  if (!supabase || !isUuid(sheetId) || validIds.length === 0) return;
  const now = new Date().toISOString();
  const rows = validIds.map((athleteId) => ({
    athlete_id: athleteId,
    week_start: weekStart,
    sheet_id: sheetId,
    assigned_at: now,
  }));
  const { error } = await withTimeout(
    supabase.from('weekly_plan_assignments').upsert(rows, { onConflict: 'athlete_id,week_start' })
  );
  if (error) throw error;
}
