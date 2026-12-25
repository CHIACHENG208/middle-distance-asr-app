/**
 * 這筆紀錄算不算「選手回報過」。全系統只用這一個判斷（後端在 _lib/webPushHelper.mjs 有同一條規則）。
 * 手錶同步的不算；選手把感覺補進手錶紀錄之後（有吃力程度）就算。教練補登的不算。
 */
export function isReportedLog(log) {
  if (!log) return false;
  if (log.source === 'Manual') return true;
  return log.source !== '手動登錄' && log.cr10 !== null && log.cr10 !== undefined;
}

/** 那天練後回報了沒 */
export const hasPostReport = (athlete, day) => (athlete?.trainingLog || []).some((log) => log.date === day && isReportedLog(log));

/** 今天的練前問卷填了沒 */
export const hasPreCheck = (athlete, day) => athlete?.todayCheck?.date === day && athlete.todayCheck.timing === 'pre';

/**
 * 今天的回報狀態，和「回報追蹤」同一套：done 練後填了、pre 只填練前、missing 都沒填。
 * 練前或練後有填一種就算「已回報」；手錶自動同步的不算。
 */
export function reportStatusOf(athlete, day) {
  if (hasPostReport(athlete, day)) return 'done';
  return hasPreCheck(athlete, day) ? 'pre' : 'missing';
}
