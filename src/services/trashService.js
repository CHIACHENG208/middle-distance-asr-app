/**
 * 軟刪除與垃圾桶雲端同步服務 (v3.0)
 * 優先更新 Supabase deleted_at；若尚未執行 v3.0 SQL 遷移則無痛降級為本機備份＋重新 Upsert 還原
 */
import {
  addTrainingLog,
  deleteAthleteDb,
  deleteTrainingLogByRef,
  deleteWeeklyPlanSheetDb,
  deleteWorkoutDb,
  isSchemaMissingError,
  isUuid,
  supabase,
  upsertAthlete,
  upsertWeeklyPlanSheetDb,
  upsertWorkout,
} from './supabaseClient';

async function trySoftMark(table, eqCol, eqVal, deletedAtValue) {
  if (!supabase || !eqVal) return { supported: false };
  const { error } = await supabase
    .from(table)
    .update({ deleted_at: deletedAtValue })
    .eq(eqCol, eqVal);
  if (!error) return { supported: true };
  if (isSchemaMissingError(error)) return { supported: false };
  throw error;
}

export async function softDeleteAthleteCloud(athleteId) {
  if (!supabase || !isUuid(athleteId)) return;
  const res = await trySoftMark('athletes', 'id', athleteId, new Date().toISOString());
  if (!res.supported) {
    await deleteAthleteDb(athleteId);
  }
}

export async function restoreAthleteCloud(athletePayload) {
  if (!supabase || !athletePayload) return athletePayload;
  if (isUuid(athletePayload.id)) {
    const res = await trySoftMark('athletes', 'id', athletePayload.id, null);
    if (res.supported) return athletePayload;
  }
  return upsertAthlete(athletePayload);
}

export async function permanentDeleteAthleteCloud(athleteId) {
  await deleteAthleteDb(athleteId);
}

export async function softDeleteWorkoutCloud(workoutId) {
  if (!supabase || !workoutId) return;
  const res = await trySoftMark('workouts', 'id', workoutId, new Date().toISOString());
  if (!res.supported) {
    await deleteWorkoutDb(workoutId);
  }
}

export async function restoreWorkoutCloud(workoutPayload) {
  if (!supabase || !workoutPayload) return;
  const res = await trySoftMark('workouts', 'id', workoutPayload.id, null);
  if (!res.supported) {
    await upsertWorkout(workoutPayload);
  }
}

export async function permanentDeleteWorkoutCloud(workoutId) {
  await deleteWorkoutDb(workoutId);
}

/** 標記刪除或還原一份週課表，回傳有沒有真的改到。權限不足時資料庫不會報錯，只會改到 0 筆 */
async function markWeeklySheet(sheetId, deletedAt) {
  const { data, error } = await supabase
    .from('weekly_plan_sheets')
    .update({ deleted_at: deletedAt })
    .eq('id', sheetId)
    .select('id');
  if (error) {
    if (isSchemaMissingError(error)) return { supported: false, changed: false };
    throw error;
  }
  return { supported: true, changed: (data || []).length > 0 };
}

export async function softDeleteWeeklySheetCloud(sheetId) {
  if (!supabase || !isUuid(sheetId)) return;
  const res = await markWeeklySheet(sheetId, new Date().toISOString());
  if (!res.supported) {
    await deleteWeeklyPlanSheetDb(sheetId);
    return;
  }
  if (res.changed) return;
  // 沒改到：雲端本來就沒有這份就算刪好了；還在的話是沒有權限
  const { data, error } = await supabase.from('weekly_plan_sheets').select('id').eq('id', sheetId);
  if (error) throw error;
  if ((data || []).length > 0) {
    throw Object.assign(new Error('這個帳號不能改週課表'), { code: '42501' });
  }
}

export async function restoreWeeklySheetCloud(sheetPayload) {
  if (!supabase || !sheetPayload) return;
  if (isUuid(sheetPayload.id)) {
    const res = await markWeeklySheet(sheetPayload.id, null);
    if (res.changed) return;
  }
  await upsertWeeklyPlanSheetDb(sheetPayload);
}

export async function permanentDeleteWeeklySheetCloud(sheetId) {
  await deleteWeeklyPlanSheetDb(sheetId);
}

export async function softDeleteTrainingLogCloud(athleteId, logRef = {}) {
  if (!supabase || !isUuid(athleteId)) return;
  const now = new Date().toISOString();
  let query = supabase.from('training_logs').update({ deleted_at: now }).eq('athlete_id', athleteId);
  if (logRef.externalId) {
    query = query.eq('external_id', logRef.externalId);
  } else if (logRef.id && isUuid(logRef.id)) {
    query = query.eq('id', logRef.id);
  } else {
    return;
  }
  const { error } = await query;
  if (error) {
    if (isSchemaMissingError(error)) {
      await deleteTrainingLogByRef(athleteId, logRef);
      return;
    }
    throw error;
  }
}

export async function restoreTrainingLogCloud(athleteId, logPayload) {
  if (!supabase || !isUuid(athleteId) || !logPayload) return;
  let query = supabase.from('training_logs').update({ deleted_at: null }).eq('athlete_id', athleteId);
  if (logPayload.externalId) {
    query = query.eq('external_id', logPayload.externalId);
  } else if (logPayload.id && isUuid(logPayload.id)) {
    query = query.eq('id', logPayload.id);
  } else {
    await addTrainingLog(athleteId, logPayload);
    return;
  }
  const { error } = await query;
  if (error && isSchemaMissingError(error)) {
    await addTrainingLog(athleteId, logPayload);
  }
}

export async function permanentDeleteTrainingLogCloud(athleteId, logRef = {}) {
  await deleteTrainingLogByRef(athleteId, logRef);
}
