/** 比賽頁最上面要看的事：還有幾天、幾個人、每天多少人、哪些還沒處理。純函式，不存資料 */
import { upcomingRaces } from '../coach-home/upcomingRaces';
import { dayOf, md, rangeText, weekdayText } from '../coach-home/dateText';
import { clashAdvice, clashesOfBoard, clashText } from './clashModel';
import { timingOf } from './meetDayModel';
import { daysBetween } from './raceCountdown';

const some = (list, max = 3) => (list.length > max ? `${list.slice(0, max).join('、')}等 ${list.length} 場` : list.join('、'));
const entryName = (e) => `${e.eventName || '沒寫項目'}${e.round || ''}${e.date ? `（${md(e.date)}）` : ''}`;

/** 還有幾天。比到一半算 0 天，比完是負的 */
export function daysLeftOf(meet, today) {
  const start = dayOf(meet?.start_date);
  if (!start) return null;
  const end = dayOf(meet.end_date) || start;
  if (today > end) return -daysBetween(end, today);
  return today >= start ? 0 : daysBetween(today, start);
}

export function meetOverview(meet, boards = [], today) {
  const entries = meet?.entries || [];
  const racing = new Set(entries.flatMap((e) => e.athleteIds || []));
  const daysLeft = daysLeftOf(meet, today);
  const days = boards.map((b) => ({ date: b.date, label: `${md(b.date)} ${weekdayText(b.date)}`, away: b.away.length, total: b.rows.length, gather: b.trips[0]?.gather || '' }));
  // 比賽當天看今天幾點集合，還沒到就看第一天
  const next = days.find((d) => d.date >= today && d.gather) || null;
  return {
    daysLeft, during: daysLeft === 0 && dayOf(meet.start_date) < today, days, next,
    when: meet?.start_date ? `${rangeText(dayOf(meet.start_date), dayOf(meet.end_date), today)}（${weekdayText(dayOf(meet.start_date))}）` : '還沒填日期',
    people: racing.size, events: new Set(entries.map((e) => e.eventName).filter(Boolean)).size, races: entries.length,
  };
}

/**
 * 還要處理的事，處理完就自己消失。
 * 每一項：{ id, title, lines, tab, day, act }；tab 是要去哪一頁改
 */
export function meetProblems(meet, boards = [], today) {
  if (!meet) return [];
  const out = [];
  const entries = meet.entries || [];
  const minutes = timingOf(meet);
  for (const board of boards.filter((b) => b.date >= today)) {
    for (const { athlete, clashes } of clashesOfBoard(board, minutes)) {
      out.push({ id: `clash:${board.date}:${athlete.id}`, title: `${athlete.name}兩項時間撞到`, lines: clashes.flatMap((c) => [clashText(c), clashAdvice(c)]), tab: 'board', day: board.date, act: `看 ${md(board.date)}` });
    }
  }
  if (meet.status === 'draft') out.push({ id: 'draft', title: '還是草稿', lines: ['選手現在看不到這場比賽。'], tab: 'info', act: '去改' });
  if (!entries.length) out.push({ id: 'empty', title: '還沒有場次', lines: ['用 Excel 匯入大會賽程，或自己一場一場加。'], tab: 'entries', act: '去加' });
  const ahead = entries.filter((e) => !e.date || e.date >= today);
  const nobody = ahead.filter((e) => !(e.athleteIds || []).length);
  if (nobody.length) out.push({ id: 'nobody', title: `${nobody.length} 場還沒選人`, lines: [some(nobody.map(entryName))], tab: 'entries', act: '去選' });
  const noTime = ahead.filter((e) => (e.athleteIds || []).length && !(e.timeSlots || []).some((s) => s.time));
  if (noTime.length) out.push({ id: 'time', title: `${noTime.length} 場還沒填時間`, lines: [some(noTime.map(entryName)), '填了才算得出幾點集合。'], tab: 'entries', act: '去填' });
  const past = entries.filter((e) => e.date && e.date < today);
  const left = past.reduce((n, e) => n + (e.athleteIds || []).filter((id) => !e.results?.[id]).length, 0);
  if (left) out.push({ id: 'result', title: `還有 ${left} 筆成績沒記`, lines: ['點選手那一格就能填。沒出賽也記一下。'], tab: 'board', day: past.find((e) => (e.athleteIds || []).some((id) => !e.results?.[id])).date, act: '去記' });
  return out;
}

/** 行事曆的一場和比賽頁的一場是不是同一場（和 meetCalendarSync 同一個判斷） */
const sameMeet = (c, m) => c.raceMeetId === m.id || (!c.raceMeetId && dayOf(c.date) === dayOf(m.start_date) && Boolean(c.name && m.name) && (c.name.includes(m.name) || m.name.includes(c.name)));

const stateOf = (meet) => {
  if (!meet) return '還沒排名單';
  const people = new Set((meet.entries || []).flatMap((e) => e.athleteIds || [])).size;
  return [people ? `${people} 人出賽` : '還沒排名單', meet.status === 'draft' ? '草稿' : ''].filter(Boolean).join('，');
};

/** 所有比賽：行事曆上的和這裡建的合在一起。ahead 由近到遠，past 最近比完的在前 */
export function meetList(meets = [], competitions = [], today, groups = []) {
  const used = new Set();
  const ahead = upcomingRaces(competitions, today, groups).map((r) => {
    const comp = competitions.find((c) => (c.id || `${c.name}-${dayOf(c.date)}`) === r.id);
    const meet = meets.find((m) => !used.has(m.id) && sameMeet(comp, m)) || null;
    if (meet) used.add(meet.id);
    return { ...r, sort: dayOf(comp.date), meetId: meet?.id || '', state: stateOf(meet), draft: meet ? null : { name: comp.name, start_date: dayOf(comp.date), end_date: dayOf(comp.endDate) || dayOf(comp.date) } };
  });
  const past = [];
  for (const m of meets.filter((x) => !used.has(x.id))) {
    const daysLeft = daysLeftOf(m, today);
    const start = dayOf(m.start_date);
    const row = { id: m.id, meetId: m.id, name: m.name || '還沒取名', daysLeft, during: daysLeft === 0 && start < today, date: start ? `${rangeText(start, dayOf(m.end_date), today)}（${weekdayText(start)}）` : '還沒填日期', place: '', scope: '', state: stateOf(m), sort: start || '9999', draft: null };
    (m.status === 'archived' || (daysLeft !== null && daysLeft < 0) ? past : ahead).push(row);
  }
  return { ahead: ahead.sort((a, b) => a.sort.localeCompare(b.sort)), past: past.sort((a, b) => b.sort.localeCompare(a.sort)) };
}
