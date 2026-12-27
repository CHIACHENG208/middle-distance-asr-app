// 「這週的課」（純函式）：一份課表一列、一天一格。只讀課表，不改
import { DAYS_OF_WEEK } from '../../data/defaultWeeklyPlan';
import { groupIdsFor, profileFromAthletes } from '../../engine/core/periodization/periodContext';
import { readWeek } from '../../engine/core/periodization/planReader';
import { isKey } from '../../engine/core/periodization/weekPlanner';
import { addDaysToDateKey } from '../../utils/taipeiDate';
import { getAthleteIdsForSheet, getAssignmentsForWeek } from '../../utils/weeklySheetsEngine';
import { detectStopPracticeDays } from '../periodization/customPeriodBlocks';
import { sheetLabels } from '../weekly-board/sheetLabel';
import { sessionTitle } from '../workouts/dayTitles';
import { dayOf } from './dateText';
import { groupIdOf } from './homeSettings';

export const MAX_ROWS = 6; // 起始值：再多就點進週課表看

const covers = (item, iso) => {
  const from = dayOf(item?.startDate || item?.start || item?.date);
  return Boolean(from) && from <= iso && iso <= (dayOf(item?.endDate || item?.end) || from);
};
const mostOf = (list) => {
  const count = new Map();
  for (const x of list) count.set(x, (count.get(x) || 0) + 1);
  return [...count].sort((a, b) => b[1] - a[1])[0]?.[0];
};

export function buildWeekGlance({ weekStart, today, sheets = [], assignments = [], athletes = [], groups = [], workouts = [], competitions = [], examWeeks = [], teamEvents = [] }) {
  const workoutMap = new Map(workouts.map((w) => [w.id, w]));
  const byId = new Map(athletes.map((a) => [a.id, a]));
  const shortNames = groups.map((g) => ({ ...g, name: g.short_name || g.name }));
  const order = new Map(groups.map((g, i) => [g.id, i]));
  const own = sheets.filter((s) => s.weekStart === weekStart);
  const labels = sheetLabels(own, assignments, athletes, shortNames, weekStart);

  const days = DAYS_OF_WEEK.map((d, i) => {
    const iso = addDaysToDateKey(weekStart, i);
    return { iso, short: d.short, isToday: iso === today, meet: competitions.find((c) => covers(c, iso)) || null, exam: examWeeks.find((x) => covers(x, iso)) || null };
  });

  const rows = own
    .map((sheet) => {
      const members = getAthleteIdsForSheet(assignments, sheet.id, weekStart).map((id) => byId.get(id)).filter(Boolean);
      if (!members.length) return null;
      const groupId = mostOf(members.map(groupIdOf));
      const { profile } = profileFromAthletes(members);
      const groupIds = profile ? groupIdsFor(profile) : [groupId];
      const stops = detectStopPracticeDays(weekStart, teamEvents, { groupId }).daySet;
      const cells = DAYS_OF_WEEK.map((d, i) => {
        const day = sheet.payload?.days?.find((x) => x.dayKey === d.key);
        const sessions = day?.sessions || [];
        return {
          iso: days[i].iso,
          stop: stops.has(i),
          hard: sessions.length > 0 && readWeek({ days: [{ sessions }] }, workoutMap, { groupIds }).contents.flat().some(isKey),
          sessions: sessions.map((s) => ({ id: s.id, when: sessions.length > 1 ? s.periodLabel || s.startTime || '' : '', names: sessionTitle(s, workoutMap).split('＋') })),
        };
      });
      return { id: sheet.id, label: labels.get(sheet.id) || sheet.title, groupId, count: members.length, cells };
    })
    .filter(Boolean)
    .sort((a, b) => (order.get(a.groupId) ?? 99) - (order.get(b.groupId) ?? 99) || b.count - a.count);

  const got = getAssignmentsForWeek(assignments, weekStart);
  const none = athletes.filter((a) => !got.has(a.id));
  const without = groups.map((g) => ({ id: g.id, name: g.short_name || g.name, count: none.filter((a) => groupIdOf(a) === g.id).length })).filter((g) => g.count);
  return { days, rows: rows.slice(0, MAX_ROWS), more: Math.max(0, rows.length - MAX_ROWS), without, withoutCount: none.length };
}
