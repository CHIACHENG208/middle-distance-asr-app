// 教練待辦（純函式）：從現有資料算出來，處理完就自己消失，不用打勾
import { addDaysToDateKey } from '../../utils/taipeiDate';
import { getAssignmentsForWeek, getWeekStartMonday } from '../../utils/weeklySheetsEngine';
import { waitingLeaves } from '../coach-home/leaveBoard';
import { seasonSchedule, weekdayOf } from '../race-day/raceCountdown';

// 起始值：比賽前幾天開始提醒名單、比完幾天內提醒補成績、星期幾之後下週課表算急（週四＝3）
export const TODO_RULES = { meetDays: 14, resultDays: 14, nextWeekFrom: 3 };

const md = (d) => `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}`;
const some = (names, max = 3) => (names.length > max ? `${names.slice(0, max).join('、')}等 ${names.length} 人` : names.join('、'));
const dayIndex = (today) => (new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7;

/** 和週課表的「開課進度」同一個算法，兩邊人數要一樣 */
function withoutPlan(athletes, assignments, week) {
  const got = getAssignmentsForWeek(assignments, week);
  return athletes.filter((a) => !got.has(a.id));
}
function byGroup(list, groups) {
  return groups.map((g) => ({ name: g.short_name || g.name, n: list.filter((a) => (a.groupId || 'distance') === g.id).length })).filter((g) => g.n).map((g) => `${g.name} ${g.n} 人`).join('、');
}

/**
 * 每一項：{ id, title, detail, urgent, act, to, week, leave }
 * tracking：回報追蹤 buildTrackingRows 的結果；consents：有同意書的 id（Set），讀不到傳 null
 * everyone：包含首頁沒顯示的組別。請假要教練同意，不管哪一組都要列出來
 */
export function buildTodos({ today, athletes = [], groups = [], assignments = [], tracking = [], leaves = [], competitions = [], meets = [], meetsReady = true, plansReady = true, consents = null, everyone = athletes }) {
  const out = [];
  const nameOf = new Map(everyone.map((a) => [String(a.id), a.name]));

  const waiting = tracking.filter((r) => r.waiting);
  if (waiting.length) {
    out.push({ id: 'reply', urgent: true, title: `${waiting.reduce((n, r) => n + r.waiting, 0)} 則選手的話還沒看`, detail: some(waiting.map((r) => r.athlete.name)), act: '去回', to: '/coach/tracking?view=week&only=waiting' });
  }

  for (const lv of waitingLeaves(leaves, today).filter((l) => nameOf.has(String(l.athleteId)))) {
    out.push({ id: `leave:${lv.id}`, urgent: lv.startDate <= addDaysToDateKey(today, 1), leave: lv, title: `${nameOf.get(String(lv.athleteId))}要請假`, detail: `${md(lv.startDate)}${lv.endDate !== lv.startDate ? ` 到 ${md(lv.endDate)}` : ''}${lv.endDate < today ? '，日期已經過了' : ''}${lv.reason ? `，${lv.reason}` : ''}` });
  }

  if (plansReady && athletes.length) {
    const week = getWeekStartMonday(today);
    const now = withoutPlan(athletes, assignments, week);
    if (now.length) out.push({ id: `week:${week}`, urgent: false, title: `這週還有 ${now.length} 人沒有課表`, detail: byGroup(now, groups), act: '去排', to: '/coach/weekly', week });
    const nextWeek = addDaysToDateKey(week, 7);
    const next = withoutPlan(athletes, assignments, nextWeek);
    if (next.length) {
      out.push({ id: `week:${nextWeek}`, urgent: dayIndex(today) >= TODO_RULES.nextWeekFrom, title: next.length === athletes.length ? `下週課表還沒排（${md(nextWeek)} 開始）` : `下週還有 ${next.length} 人沒有課表`, detail: byGroup(next, groups), act: '去排', to: '/coach/weekly', week: nextWeek });
    }
  }

  if (meetsReady) {
    for (const c of seasonSchedule(competitions, today).filter((x) => x.daysLeft >= 0 && x.daysLeft <= TODO_RULES.meetDays)) {
      const meet = meets.find((m) => m.id === c.raceMeetId) || meets.find((m) => m.start_date === c.dateIso);
      if (meet?.status === 'archived') continue;
      const empty = !(meet?.entries || []).some((e) => e.athleteIds?.length);
      const draft = meet?.status === 'draft';
      if (!empty && !draft) continue;
      out.push({ id: `meet:${c.id}`, urgent: c.daysLeft <= 7, title: `${c.name}${empty ? '還沒排出賽名單' : '的名單還是草稿'}`, detail: `${md(c.dateIso)}（${weekdayOf(c.dateIso)}），${c.daysLeft ? `還有 ${c.daysLeft} 天` : '就是今天'}${draft && !empty ? '。選手現在看不到' : ''}`, act: '去排', to: '/coach/raceday' });
    }
    const from = addDaysToDateKey(today, -TODO_RULES.resultDays);
    for (const m of meets.filter((x) => (x.status || 'published') === 'published')) {
      const left = (m.entries || []).filter((e) => e.date && e.date < today && e.date >= from).reduce((n, e) => n + (e.athleteIds || []).filter((id) => !e.results?.[id]).length, 0);
      if (left) out.push({ id: `result:${m.id}`, urgent: false, title: `${m.name}還有 ${left} 筆成績沒記`, detail: '沒出賽也記一下，之後才算得準', act: '去記', to: '/coach/raceday' });
    }
  }

  if (consents) {
    const none = athletes.filter((a) => !consents.has(a.id));
    if (none.length) out.push({ id: 'consent', urgent: false, title: `${none.length} 人還沒有家長同意書`, detail: '沒有的人不能填回報', act: '看名單', to: '/coach/tracking?only=noConsent' });
  }
  return out.sort((a, b) => Number(b.urgent) - Number(a.urgent));
}

/** 「這週先不提醒」：內容變了（例如多了一個人）就會再出現 */
export const hideKey = (t) => `${t.id}|${t.title}`;
export const visibleTodos = (list, hidden = {}, today) => list.filter((t) => !(hidden[hideKey(t)] > today));
export const hideUntil = (today) => addDaysToDateKey(getWeekStartMonday(today), 7);
