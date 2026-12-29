// 首頁的請假（純函式）：誰等你同意、今天誰不來、接下來誰要請假
import { LEAVE_TYPE_MAP, normalizeLeaveList } from '../calendar/leaveModel';
import { addDaysToDateKey, toTaipeiDateKey } from '../../utils/taipeiDate';

// 起始值：往後看幾天、日期已經過去但剛送來的假單留幾天
export const LEAVE_RULES = { soonDays: 14, lateDays: 14 };

/** 還沒回的假單。日期填到過去的也要列，不然教練永遠不知道有人送過 */
export function waitingLeaves(leaves, today) {
  const since = addDaysToDateKey(today, -LEAVE_RULES.lateDays);
  return leaves.filter((l) => l.status === 'pending' && (l.endDate >= today || (l.createdAt && toTaipeiDateKey(l.createdAt) >= since)));
}

/** people：首頁有顯示的人；everyone：全部的人。等同意的不管哪一組都列 */
export function buildLeaveBoard({ leaves = [], people = [], everyone = people, today }) {
  const byDate = normalizeLeaveList(leaves).sort((a, b) => a.startDate.localeCompare(b.startDate));
  const pick = (list, athletes) => {
    const of = new Map(athletes.map((a) => [String(a.id), a]));
    return list.filter((l) => of.has(l.athleteId)).map((l) => ({
      ...l, athlete: of.get(l.athleteId), label: LEAVE_TYPE_MAP[l.leaveType].short, past: l.endDate < today,
    }));
  };
  const ok = byDate.filter((l) => l.status === 'approved');
  const until = addDaysToDateKey(today, LEAVE_RULES.soonDays);
  const now = pick(ok.filter((l) => l.startDate <= today && today <= l.endDate), people);
  return {
    waiting: pick(waitingLeaves(byDate, today), everyone),
    now: now.filter((l, i) => now.findIndex((x) => x.athleteId === l.athleteId) === i), // 同一人重複登記只算一次
    soon: pick(ok.filter((l) => l.startDate > today && l.startDate <= until), people),
  };
}
