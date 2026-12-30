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

/** 週課表的表裡有沒有存過東西（刪掉的也算） */
export async function hasAnyWeeklySheetRow() {
  if (!supabase) return false;
  const { data, error } = await supabase.from('weekly_plan_sheets').select('id').limit(1);
  if (error) throw error;
  return (data || []).length > 0;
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
