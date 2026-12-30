/**
 * 還沒修好的舊問題。只能刪，不能加：
 * 修好一筆就從這裡刪一筆，忘了刪測試會提醒。規則在 rules.js。
 */

/** 下層引用上層，「下層檔 -> 上層檔」，一對檔案算一筆。建立時 27 筆。
 * 第 1 段拆檔時等量搬了 4 筆：supabaseClient.js 1 筆搬到 supabase/dailyChecksApi.js，
 * storage.js 3 筆搬到 storage/appConfigNormalize.js（2 筆）和 storage/appState.js（1 筆）。
 */
export const KNOWN_LAYER_VIOLATIONS = [
  'src/data/defaultWeeklyPlan.js -> src/features/workouts/planBlocks.js',
  'src/engine/analyticsEngine.js -> src/features/calendar/leaveModel.js',
  'src/engine/analyticsEngine.js -> src/features/workouts/moves.js',
  'src/engine/analyticsEngine.js -> src/features/workouts/planBlocks.js',
  'src/engine/analyticsEngine.js -> src/features/workouts/planDistance.js',
  'src/engine/analyticsEngine.js -> src/features/workouts/workoutAdapter.js',
  'src/engine/analyticsEngine.js -> src/features/workouts/workoutModel.js',
  'src/engine/core/dailyAction.js -> src/features/checkin/reportedLog.js',
  'src/engine/core/fatigueModel.js -> src/features/workouts/workoutAdapter.js',
  'src/engine/core/periodization/periodContext.js -> src/features/checkin/sessionResult.js',
  'src/engine/core/periodization/periodSettings.js -> src/features/periodization/customPeriodBlocks.js',
  'src/engine/core/periodization/planReader.js -> src/features/workouts/planBlocks.js',
  'src/engine/core/periodization/planReader.js -> src/features/workouts/workoutAdapter.js',
  'src/engine/core/periodization/suggestions.js -> src/features/workouts/workoutAdapter.js',
  'src/engine/core/statusScoreInput.js -> src/features/checkin/sessionResult.js',
  'src/engine/core/statusScoreInput.js -> src/features/pain/painModel.js',
  'src/engine/core/tissueRules.js -> src/features/pain/painCatalog.js',
  'src/engine/core/tissueRules.js -> src/features/workouts/moves.js',
  'src/engine/metricsEngine.js -> src/features/checkin/dailyChecks.js',
  'src/services/combinedSessionService.js -> src/features/results/competitionRecordModel.js',
  'src/services/leaveService.js -> src/features/calendar/leaveModel.js',
  'src/services/supabase/dailyChecksApi.js -> src/features/checkin/dailyChecks.js',
  'src/utils/clipboardFormatter.js -> src/features/workouts/planBlocks.js',
  'src/utils/offlineQueue.js -> src/features/checkin/dailyChecks.js',
  'src/utils/storage/appConfigNormalize.js -> src/features/coach-home/homeSettings.js',
  'src/utils/storage/appConfigNormalize.js -> src/features/site-copy/copyModel.js',
  'src/utils/storage/appState.js -> src/features/workouts/builtinWorkouts.js',
];

/** 從 src/main.jsx 走不到的檔案。建立時 4 個；要不要刪檔由使用者決定。 */
export const KNOWN_UNREACHABLE = [
  'src/engine/twin/index.js',
  'src/engine/twin/masKalman.js',
  'src/features/race-day/raceDayService.js',
  'src/lib/supabaseClient.js',
];
