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
  upsertWorkout,
  withTimeout,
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

export async function softDeleteWeeklySheetCloud(sheetId) {
  if (!supabase || !isUuid(sheetId)) return;
  const table = () => supabase.from('weekly_plan_sheets');
  const { data, error } = await withTimeout(
    table().update({ deleted_at: new Date().toISOString() }).eq('id', sheetId).select('id')
  );
  if (error && ['PGRST204', '42703'].includes(error.code)) {
    await deleteWeeklyPlanSheetDb(sheetId); // 舊資料庫還沒有 deleted_at 這一欄
    return;
  }
  if (error) throw error;
  if ((data || []).length > 0) return;
  // 改到 0 筆：雲端本來就沒有這份就算刪好了；還在的話是沒有權限（資料庫不會報錯）
  const left = await withTimeout(table().select('id').eq('id', sheetId));
  if (left.error) throw left.error;
  if ((left.data || []).length > 0) {
    throw Object.assign(new Error('這個帳號不能改週課表'), { code: '42501' });
  }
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
