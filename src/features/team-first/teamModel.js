import { computeWeeklyAnalytics, computeWeeklyCompliance } from '../../engine/analyticsEngine';
import { getAssignedSheetForAthleteWeek } from '../../utils/weeklySheetsEngine';
import { addDaysToDateKey } from '../../utils/taipeiDate';

export const groupOf = (a) => a.groupId || 'distance';

/** 最近一筆紀錄是哪一天；沒有回 null */
export const lastLogDate = (athlete) => (athlete.trainingLog || []).reduce((max, l) => {
  const d = String(l?.date || '').slice(0, 10);
  return d > max ? d : max;
}, '') || null;

/** 負荷增加太快：資料夠才判斷 */
export const isLoadRising = (pmc, thresholds) => !pmc.buildingPhase && !pmc.loadUnreadable && pmc.acwr > (thresholds?.acwr_warning ?? 1.3);

/** 監控：需要留意的在前，有紀錄的其次；14 天內沒有任何紀錄的另外放 */
export function splitByRecent(rows, today) {
  const from = addDaysToDateKey(today, -13);
  const withDate = rows.map((r) => ({ ...r, lastDate: lastLogDate(r.athlete) }));
  const active = withDate.filter((r) => r.attention || (r.lastDate && r.lastDate >= from));
  const quiet = withDate.filter((r) => !active.includes(r));
  active.sort((a, b) => Number(b.attention) - Number(a.attention) || (b.phys.pmc.weekLoad || 0) - (a.phys.pmc.weekLoad || 0));
  return { active, quiet };
}

/** 訓練分析：一週每個人的計畫與實際 */
export function weekRows(athletes, { weekStart, sheets, assignments, workouts }) {
  return athletes.map((athlete) => {
    const sheet = getAssignedSheetForAthleteWeek(sheets, assignments, athlete.id, weekStart);
    const result = computeWeeklyCompliance(sheet, athlete.trainingLog || [], athlete, workouts, weekStart);
    const hardDays = sheet?.payload ? computeWeeklyAnalytics(sheet.payload, athlete, workouts).highCnsDays || 0 : null;
    return { athlete, sheet, result, hardDays };
  });
}

/** 一組人的彙整；達成率取中位數，只算有課表也有紀錄的人 */
export function summarizeWeek(rows) {
  const planned = rows.filter((r) => r.result.hasPlan);
  const logged = rows.filter((r) => r.result.logCount > 0);
  const both = planned.filter((r) => r.result.logCount > 0 && r.result.compliancePct !== null).map((r) => r.result.compliancePct).sort((a, b) => a - b);
  const mid = both.length ? (both[Math.floor((both.length - 1) / 2)] + both[Math.ceil((both.length - 1) / 2)]) / 2 : null;
  return { total: rows.length, planned: planned.length, logged: logged.length, compared: both.length, median: mid === null ? null : Math.round(mid) };
}
