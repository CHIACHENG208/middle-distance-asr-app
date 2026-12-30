/** 雲端存取的總入口：只負責轉出，實作在 ./supabase/ 底下，一張表一個檔 */
export {
  sanitizeSupabaseUrl,
  isSupabaseConfigured,
  supabase,
  isSchemaMissingError,
  isUuid,
  maskDisplayName,
  savePrecutoverToken,
  getPrecutoverToken,
  clearPrecutoverToken,
  getAccessToken,
  callProtectedApi,
} from './supabase/core';

export {
  verifyCoachLogin,
  updateCoachPassword,
  fetchMyCoachProfileDetailed,
  fetchMyCoachProfile,
  fetchTeamBests,
  fetchAthleteConsents,
  fetchActiveConsentMap,
  insertAthleteConsent,
  revokeAthleteConsent,
} from './supabase/consentsApi';

export {
  fetchSyncAuditLogs,
  insertSyncAuditLog,
  syncJumpWorkoutsToSupabase,
  fetchWorkouts,
  upsertWorkout,
  deleteWorkoutDb,
  fetchAppConfig,
  updateAppConfig,
  dbWeeklySheetToApp,
  dbWeeklyAssignmentToApp,
  fetchWeeklySheetsAndAssignments,
  upsertWeeklyPlanSheetDb,
  deleteWeeklyPlanSheetDb,
  readSheetSeatsDb,
  syncSheetAssignmentsDb,
  assignAthletesDb,
  withTimeout,
} from './supabase/workoutsSheetsApi';

export { fetchLoginRoster } from './supabase/loginRosterApi';

export { dbLogToApp, appLogToDb } from './supabase/trainingLogMapping';

export { dbAthleteToApp, appAthleteToDb } from './supabase/athleteMapping';

export { fetchTrainingGroups, upsertTrainingGroup, deleteTrainingGroupDb } from './supabase/trainingGroupsApi';

export { DEFAULT_TEAM_LOG_LOOKBACK_DAYS, getLookbackCutoffDate } from './supabase/lookback';

export { fetchAthletes, upsertAthlete, deleteAthleteDb } from './supabase/athletesApi';

export {
  fetchAthleteFullTrainingLogs,
  fetchTrainingLogs,
  writeLogRow,
  addTrainingLog,
  upsertTrainingLogsBatch,
  deleteTrainingLogByRef,
  updateTrainingLogByRef,
} from './supabase/trainingLogsApi';

export { saveDailyRedFlagLog, fetchRecentDailyChecks } from './supabase/dailyChecksApi';
