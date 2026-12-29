/** 選手自己一週的回報：每天練前、練後填了沒。只讀手上有的資料，不另外存 */
import { isAthleteOnLeave } from '../calendar/leaveModel';
import { detectStopPracticeDays } from '../periodization/customPeriodBlocks';
import { addDaysToDateKey, getMondayDateKey } from '../../utils/taipeiDate';
import { BACKFILL_DAYS, DOW } from '../journal/journalDates';
import { hasPostReport } from './reportedLog';

/** 起始值：平常下午練到 5 點，過了 5 點打開回報頁就先給練後 */
export const POST_FROM_HOUR = 17;

/** 那天的練前問卷；練後才答的四題不算 */
export const preCheckOn = (athlete, date) =>
  [athlete?.todayCheck, ...(athlete?.preChecks || [])].find((c) => c?.date === date && c.timing === 'pre') || null;

/**
 * 一週七天。off：那天不用填的原因（假、停、休），沒有就是空字串；有填的照樣算有填。
 * owe：有課、已經過去、練後沒填
 */
export function weekReport({ athlete, sheet, leaves = [], teamEvents = [], at, today }) {
  const monday = getMondayDateKey(at);
  const stops = detectStopPracticeDays(monday, teamEvents, { groupId: athlete?.groupId || 'distance', athleteIds: [athlete?.id] }).daySet;
  return DOW.map((dow, i) => {
    const date = addDaysToDateKey(monday, i);
    const has = (sheet?.payload?.days?.[i]?.sessions || []).length > 0;
    const off = isAthleteOnLeave(leaves, athlete?.id, date) ? '假' : stops.has(i) ? '停' : sheet && !has ? '休' : '';
    const post = hasPostReport(athlete, date);
    return {
      date, dow, off, post,
      pre: Boolean(preCheckOn(athlete, date)),
      isToday: date === today,
      canOpen: date <= today && date >= addDaysToDateKey(today, -BACKFILL_DAYS),
      owe: has && !off && !post && date < today,
    };
  });
}

/** 打開回報頁先給哪一邊：練前填過、今天的課按過練完、或過了傍晚，就先給練後 */
export function firstPart({ athlete, date, today, trained = false, hour }) {
  if (date !== today) return 'post';
  return preCheckOn(athlete, today) || trained || hour >= POST_FROM_HOUR ? 'post' : 'pre';
}
