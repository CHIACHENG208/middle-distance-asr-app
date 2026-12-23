/** 選手比賽頁的判斷：看哪一場、今天要做什麼、下一件事是什麼。純函式 */
import { dayBoard, meetDays } from '../meetDayModel';
import { parseHHMM } from '../raceDayModel';
import { buildPersonalDayTimeline } from '../personalRaceTimeline';

const isMine = (meet, id) => (meet.entries || []).some((e) => (e.athleteIds || []).includes(id))
  || (meet.assemblies || []).some((a) => (a.athleteIds || []).includes(id))
  || Object.values(meet.day_plan?.cells || {}).some((day) => day?.[id]);

/** 正在比的優先，再來是最近的下一場，都沒有才是上一場 */
export function pickMyMeet(list = [], athleteId, today) {
  const mine = list.filter((m) => (m.status || 'published') === 'published' && m.start_date && isMine(m, athleteId)).sort((a, b) => a.start_date.localeCompare(b.start_date));
  return mine.find((m) => (m.end_date || m.start_date) >= today) || mine[mine.length - 1] || null;
}

/** 選手端沒有全隊名單也要算得出同一車，所以從比賽資料裡把人湊出來 */
const peopleOf = (meet) => [...new Set([
  ...(meet.entries || []).flatMap((e) => e.athleteIds || []),
  ...(meet.assemblies || []).flatMap((a) => a.athleteIds || []),
  ...Object.values(meet.day_plan?.cells || {}).flatMap((d) => Object.keys(d || {})),
])].map((id) => ({ id, name: '' }));

/** 我在這一天的安排：上午、下午、哪一車。不在比賽期間回傳 null */
export function myDay(meet, date, athleteId, plans = []) {
  if (!meet || !meetDays(meet).includes(date)) return null;
  const people = peopleOf(meet);
  if (!people.some((p) => p.id === athleteId)) people.push({ id: athleteId, name: '' });
  return dayBoard(meet, date, people, plans).rows.find((r) => r.athlete.id === athleteId)?.day || null;
}

const LABEL = { warmup: '開始熱身', rewarmup: '動一動，保持熱度', recovery: '休息、補水', checkin: '檢錄', race: '比賽' };

/** 今天從集合到比完，依時間排好 */
export function todaySteps(entries = [], day = null) {
  const steps = buildPersonalDayTimeline(entries).nodes.map((n) => {
    const entry = entries.find((e) => e.id === n.entryId) || null;
    return { id: n.id, kind: n.type, minutes: n.minutes, time: n.time, label: `${LABEL[n.type] || n.title}${n.type === 'recovery' || !entry ? '' : `　${entry.eventName}${entry.round ? ` ${entry.round}` : ''}`}`, detail: n.detail || '', entry };
  });
  if (day?.trip) {
    const gather = parseHHMM(day.trip.gather);
    if (gather !== null) steps.unshift({ id: 'gather', kind: 'gather', minutes: gather, time: day.trip.gather, label: '集合', detail: [day.trip.place, day.trip.uniform && `穿${day.trip.uniform}`, day.trip.arrive && `約 ${day.trip.arrive} 到場`].filter(Boolean).join('，'), entry: null });
  }
  return steps.sort((a, b) => a.minutes - b.minutes);
}

const GRACE_MIN = 5; // 時間剛過幾分鐘內還是同一件事
/** 比完但還沒填成績 */
export const needsResult = (step, nowMin) => step.kind === 'race' && step.minutes < 9000 && nowMin > step.minutes + GRACE_MIN && !step.entry?.resultMark;

/** 下一件事：還沒做、時間還沒過的第一件。時間都過了就回 null */
export function nextStep(steps, nowMin, done = {}) {
  return steps.find((s) => !done[s.id] && !(s.kind === 'race' && s.entry?.resultMark) && s.minutes >= nowMin - GRACE_MIN) || null;
}

export function untilText(minutes, nowMin) {
  if (!Number.isFinite(minutes) || minutes >= 9000) return '時間還沒公布';
  const d = minutes - nowMin;
  if (d <= 0) return '就是現在';
  return d < 60 ? `還有 ${d} 分` : `還有 ${Math.floor(d / 60)} 小時${d % 60 ? ` ${d % 60} 分` : ''}`;
}
