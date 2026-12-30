/** 課表和一週訓練的計算入口，只轉出；實作依主題放在 analytics/ */
export { estimateWorkoutVolumeAndLoad } from './analytics/workoutVolume';
export { evaluateTrainingBlock } from './analytics/trainingBlock';
export { computeWeeklyAnalytics } from './analytics/weeklyAnalytics';
export { PHASE_TID_TARGETS, generateNextWeekGuidance } from './analytics/weeklyGuidance';
export { computeWeeklyCompliance } from './analytics/weeklyCompliance';
