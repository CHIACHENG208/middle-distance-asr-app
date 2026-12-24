/**
 * 這筆紀錄算不算「選手回報過」。全系統只用這一個判斷（後端在 _lib/webPushHelper.mjs 有同一條規則）。
 * 手錶同步的不算；選手把感覺補進手錶紀錄之後（有吃力程度）就算。教練補登的不算。
 */
export function isReportedLog(log) {
  if (!log) return false;
  if (log.source === 'Manual') return true;
  return log.source !== '手動登錄' && log.cr10 !== null && log.cr10 !== undefined;
}
