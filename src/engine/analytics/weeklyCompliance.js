/** 計畫和實際做的差多少 */
import { mergeTrainingSessions } from '../core/sessionMerge';
import { excludeLeaveDaysFromSheet } from '../../features/calendar/leaveModel';
import { addDaysToDateKey, todayTaipei } from '../../utils/taipeiDate';
import { computeWeeklyAnalytics } from './weeklyAnalytics';

/**
 * 模組 C：計畫 vs 實測執行合規率 (Planned vs Actual Compliance)
 * 比對指定週次 (weekStart ~ +6 天) 指派課表之計畫跑量／負荷 AU 與 training_logs 實測加總
 * 門檻：<75% 執行不足、75–115% 達標、>115% 超量警示
 */
export function computeWeeklyCompliance(
  assignedSheet,
  trainingLogs = [],
  athlete = null,
  workouts = [],
  weekStart = null,
  options = {}
) {
  const effectiveSheet = options?.leaveDayKeys
    ? excludeLeaveDaysFromSheet(assignedSheet, options.leaveDayKeys)
    : assignedSheet;
  const startStr = weekStart || effectiveSheet?.weekStart || todayTaipei();
  // 以日期字串做日曆運算；舊寫法以本地午夜解析再用 UTC 格式化，在台北時區會少算週日
  const endStr = addDaysToDateKey(startStr, 6);

  const logs = mergeTrainingSessions(trainingLogs); // 同一堂課只算一次（U3）
  const weekLogs = logs.filter((l) => {
    const d = String(l?.date || '').slice(0, 10);
    return d >= startStr && d <= endStr;
  });

  const actualKm = Number(
    weekLogs.reduce((sum, l) => sum + (Number(l?.distanceKm) || 0), 0).toFixed(1)
  );
  const actualAu = Math.round(
    weekLogs.reduce((sum, l) => {
      if (Number(l?.srpeLoad) > 0) return sum + Number(l.srpeLoad);
      const dur = Number(l?.durationMin) || 0;
      const cr10 = Number(l?.cr10) || 0;
      if (dur > 0 && cr10 > 0) return sum + dur * cr10;
      if (Number(l?.effectiveLoad) > 0) return sum + Number(l.effectiveLoad) * 4;
      if (Number(l?.trimp) > 0) return sum + Number(l.trimp) * 4;
      return sum;
    }, 0)
  );

  const payload = effectiveSheet?.payload || (effectiveSheet?.days ? effectiveSheet : null);
  if (!payload || !athlete) {
    return {
      hasPlan: false,
      weekStart: startStr,
      weekEnd: endStr,
      plannedKm: 0,
      actualKm,
      plannedAu: 0,
      actualAu,
      primaryMetric: 'au',
      compliancePct: null,
      status: 'no_plan',
      label: '未排課表',
      logCount: weekLogs.length,
    };
  }

  const planned = computeWeeklyAnalytics(payload, athlete, workouts);
  const plannedKm = Number(planned.totalDistKm) || 0;
  const plannedAu = Math.round(Number(planned.totalLoadAu) || 0);
  const isDistance = (athlete.groupId || 'distance') === 'distance' && plannedKm > 0;
  const primaryMetric = isDistance ? 'km' : 'au';

  const denom = primaryMetric === 'km' ? plannedKm : plannedAu;
  const numer = primaryMetric === 'km' ? actualKm : actualAu;
  const compliancePct = denom > 0 ? Math.round((numer / denom) * 100) : null;

  let status = 'no_plan';
  let label = '還沒有資料';
  if (compliancePct !== null) {
    if (compliancePct < 75) {
      status = 'under';
      label = '執行不足 (<75%)';
    } else if (compliancePct > 115) {
      status = 'over';
      label = '超量警示 (>115%)';
    } else {
      status = 'on_target';
      label = '達標 (75–115%)';
    }
  }

  return {
    hasPlan: true,
    weekStart: startStr,
    weekEnd: endStr,
    plannedKm,
    actualKm,
    plannedAu,
    actualAu,
    primaryMetric,
    compliancePct,
    status,
    label,
    logCount: weekLogs.length,
  };
}
