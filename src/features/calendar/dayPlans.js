import { DAYS_OF_WEEK } from '../../data/defaultWeeklyPlan';
import { getAthleteIdsForSheet } from '../../utils/weeklySheetsEngine';
import { dayTitle } from '../workouts/dayTitles';
import { sheetLabels } from '../weekly-board/sheetLabel';

/**
 * 月曆格子裡要寫的課表：每一天、每份課表一句話。只算有派給人的課表。
 * 回傳 Map(週一日期 → [{ label, titles: 七天的標題 }])，選了組別或選手就只留有關的。
 */
export function buildDayPlans({ sheets = [], assignments = [], athletes = [], groups = [], workouts = [], weekStarts = [], groupId = 'all', athleteIds = [] }) {
  const workoutMap = new Map(workouts.map((w) => [w.id, w]));
  const wanted = athletes.filter((a) => (athleteIds.length ? athleteIds.includes(String(a.id)) : groupId === 'all' || (a.groupId || 'distance') === groupId));
  const ids = new Set(wanted.map((a) => a.id));
  const out = new Map();
  for (const weekStart of weekStarts) {
    const own = sheets.filter((s) => s.weekStart === weekStart);
    const used = own.filter((s) => getAthleteIdsForSheet(assignments, s.id, weekStart).some((id) => ids.has(id)));
    if (!used.length) continue;
    const labels = sheetLabels(own, assignments, athletes, groups, weekStart);
    out.set(weekStart, used.map((s) => ({
      id: s.id,
      label: labels.get(s.id) || s.title,
      titles: DAYS_OF_WEEK.map((d) => dayTitle(s.payload?.days?.find((x) => x.dayKey === d.key), workoutMap)),
    })));
  }
  return out;
}
