/** 早上的 HRV 和安靜心率 */
import { todayTaipei } from '../../utils/taipeiDate';
import { collectMorningReadings, evaluateHrvTrend, evaluateRhr } from '../core/hrvMonitor';

export function calcHrvSwc(
  hrvConfig = {},
  rhrBaseline = null,
  trainingLogs = [],
  options = { windowDays: 60 }
) {
  // v4.2 試驗版：改用 ln(rMSSD) 7 日平均對比個人範圍；基線不足一律「建立中」，不使用預設值
  const { windowDays = 60, swcFactor = 0.5, todayKey = todayTaipei() } = options || {};
  const readings = collectMorningReadings(hrvConfig?.wellnessHistory, trainingLogs);
  const hrv = evaluateHrvTrend(readings.hrv, {
    todayMs: hrvConfig?.todayRmssd,
    todayKey,
    windowDays,
    swcFactor,
  });
  const rhr = evaluateRhr(readings.rhr, {
    measuredBaseline: rhrBaseline,
    todayBpm: hrvConfig?.todayRhr,
    todayKey,
  });
  return { ...hrv, ...rhr };
}
