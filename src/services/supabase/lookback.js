/** 訓練紀錄和每日問卷預設往回抓幾天 */
import { addDaysToDateKey, todayTaipei } from '../../utils/taipeiDate';

// 60 天：個人基線需要 28 個有回報的日子，只抓 30 天的話有休息日就永遠湊不滿
export const DEFAULT_TEAM_LOG_LOOKBACK_DAYS = 60;

export function getLookbackCutoffDate(days = DEFAULT_TEAM_LOG_LOOKBACK_DAYS) {
  const safeDays = Math.max(1, Number(days) || DEFAULT_TEAM_LOG_LOOKBACK_DAYS);
  return addDaysToDateKey(todayTaipei(), -safeDays);
}
