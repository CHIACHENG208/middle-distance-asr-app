/**
 * 舊版單張週課表（weeklyPlan）和存下來的歷史週（weeklyHistory）在雲端設定裡的位置。
 * v6.28 起存在 weekly_plan_legacy；以前和整包週課表一起放在 weekly_plan_state，那份留著不刪、不再更新。
 */
export const LEGACY_WEEKLY_KEY = 'weekly_plan_legacy';

/** 先讀新的，沒有才讀舊的；兩樣分開判斷 */
export function readLegacyWeekly(cloudConfig) {
  const now = cloudConfig?.[LEGACY_WEEKLY_KEY];
  const old = cloudConfig?.weekly_plan_state;
  return {
    weeklyPlan: now?.weeklyPlan || old?.weeklyPlan || null,
    weeklyHistory: [now?.weeklyHistory, old?.weeklyHistory].find(Array.isArray) || null,
  };
}
