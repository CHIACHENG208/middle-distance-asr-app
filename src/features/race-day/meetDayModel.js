/** 多日比賽：每人每半天在做什麼、幾點集合、公假怎麼寫。純函式，不存資料。 */
import { EVENT_MINUTES } from './clashModel';
import { addDaysToDateKey } from '../../utils/taipeiDate';
import { formatHHMM, parseHHMM, resolveEffectiveTimes, shiftHHMM } from './raceDayModel';

export const HALVES = ['am', 'pm'];
export const HALF_LABEL = { am: '上午', pm: '下午' };
export const HALF_KINDS = [
  { id: 'race', label: '比賽', tone: 'bg-track-tint text-track border-track/35' },
  { id: 'watch', label: '隨隊', tone: 'bg-track-tint/50 text-ink border-track/20' },
  { id: 'travel', label: '移動', tone: 'bg-subtle text-ink border-line' },
  { id: 'class', label: '上課', tone: 'bg-paper text-muted border-line' },
  { id: 'school_train', label: '在校練', tone: 'bg-turf-tint text-turf border-turf/35' },
  { id: 'rest', label: '休息', tone: 'bg-sand-tint text-sand border-sand/35' },
];
export const halfKindMeta = (kind) => HALF_KINDS.find((k) => k.id === kind) || HALF_KINDS[3];
/** 人不在學校的狀態，要寫公假 */
const AWAY = new Set(['race', 'watch', 'travel']);

/** 起始值，每場比賽都能改。檢錄時間不放這裡，沿用「賽程」裡各項目的設定，免得同一件事有兩個地方 */
export const DEFAULT_TIMING = { warmupMin: 50, arriveMin: 20, travelMin: 40, boardMin: 10, tripGapMin: 90, ...EVENT_MINUTES, place: '' };
const NOON = 12 * 60;
/** 集合比這個時間早，整個上午就不會進教室（起始值） */
const CLASS_START = 8 * 60;
const ISO = /^\d{4}-\d{2}-\d{2}$/;

export const timingOf = (meet) => ({ ...DEFAULT_TIMING, ...(meet?.day_plan?.timing || {}) });

/** 比賽期間每一天；場次日期落在期間外也會單獨列出。最多 10 天 */
export function meetDays(meet) {
  const start = ISO.test(meet?.start_date || '') ? meet.start_date : '';
  const end = ISO.test(meet?.end_date || '') ? meet.end_date : start;
  const days = new Set((meet?.entries || []).map((e) => e.date).filter((d) => ISO.test(d || '')));
  if (start) {
    const [from, to] = start <= end ? [start, end] : [end, start];
    for (let d = from, n = 0; d <= to && n < 10; d = addDaysToDateKey(d, 1), n += 1) days.add(d);
  }
  return [...days].sort().slice(0, 10);
}

/** 從檢錄時間往回推：熱身 → 到場 → 出發 → 集合 */
export function backPlan(checkinTime, timing = {}) {
  const checkin = parseHHMM(checkinTime);
  if (checkin === null) return null;
  const t = { ...DEFAULT_TIMING, ...timing };
  const min = (k) => Math.max(0, Number(t[k]) || 0); // 填 0 就是 0，例如在自己學校比
  const warmup = checkin - min('warmupMin');
  const arrive = warmup - min('arriveMin');
  const depart = arrive - min('travelMin');
  const gather = depart - min('boardMin');
  if (gather < 0) return null;
  return Object.fromEntries(Object.entries({ gather, depart, arrive, warmup, checkin }).map(([k, v]) => [k, formatHHMM(v)]));
}

/** 這位選手當天的場次。教練替他改過的起賽、檢錄時間優先 */
function racesOf(meet, date, athleteId, plans = []) {
  return (meet?.entries || [])
    .filter((e) => e.date === date && (e.athleteIds || []).includes(athleteId))
    .map((entry) => {
      const plan = plans.find((p) => p.entry_id === entry.id && p.athlete_id === athleteId) || null;
      const times = resolveEffectiveTimes(entry, plan, meet.default_checkin_mins);
      // 同一項分好幾組、還不知道在哪一組時，每個時間都可能是他
      const slots = plan?.custom_race_time ? [plan.custom_race_time] : (entry.timeSlots || []).map((s) => s.time);
      return { entry, ...times, mins: slots.map(parseHHMM).filter((m) => m !== null), result: entry.results?.[athleteId] || '' };
    })
    // 時間還沒公布的排最後，才不會擋掉已經有時間的項目
    .sort((a, b) => (a.raceTime || '99').localeCompare(b.raceTime || '99'));
}
const inHalf = (race, half) => !race.mins.length || race.mins.some((m) => (m < NOON) === (half === 'am'));
const raceText = (r) => `${r.entry.eventName} ${r.raceTime || '時間未定'}`;

/** Excel 通知單上寫好的集合梯次。日期可能是 2027-03-02，也可能只有 03/02 */
function assemblyOf(meet, date, athleteId) {
  const md = date.slice(5).replace('-', '/');
  return (meet?.assemblies || []).find(
    (a) => (a.athleteIds || []).includes(athleteId) && (a.date === date || a.date === md) && parseHHMM(a.time) !== null
  ) || null;
}

/** 一位選手一天，還沒算車次。教練改過的格子優先；沒改過就由賽程推 */
export function athleteDay(meet, athleteId, date, { plans = [] } = {}) {
  const stored = meet?.day_plan?.cells?.[date]?.[athleteId] || {};
  const races = racesOf(meet, date, athleteId, plans);
  const day = Object.fromEntries(HALVES.map((half) => {
    const mine = races.filter((r) => inHalf(r, half));
    const own = stored[half];
    const kind = own?.kind || (mine.length ? 'race' : 'class');
    const auto = kind === 'race' ? mine.map(raceText).join('、') : '';
    return [half, {
      kind, races: kind === 'race' ? mine : [], manual: Boolean(own),
      note: own?.note || '', chaperone: own?.chaperone || '', workoutId: own?.workoutId || '',
      text: own?.note || auto || halfKindMeta(kind).label,
    }];
  }));
  const active = races.filter((r) => HALVES.some((h) => day[h].races.includes(r)));
  const first = active.find((r) => parseHHMM(r.checkinTime) !== null);
  return { ...day, races: active, back: first ? backPlan(first.checkinTime, timingOf(meet)) : null, away: HALVES.some((h) => AWAY.has(day[h].kind)) };
}

/** 同一天的車次。通知單有寫集合時間的照通知單；其他人依時間相近的併成一車 */
function buildTrips(meet, date, people) {
  const { tripGapMin } = timingOf(meet);
  const manual = meet?.day_plan?.gather?.[date] || {};
  const trips = [];
  const waiting = [];
  for (const p of people.filter((x) => x.day.away)) {
    const sheet = assemblyOf(meet, date, p.athlete.id);
    if (sheet) {
      const same = trips.find((t) => t.sheetId === sheet.id);
      if (same) same.people.push(p);
      else trips.push({ sheetId: sheet.id, auto: sheet.time, place: sheet.location || '', uniform: sheet.uniform || '', people: [p] });
    } else waiting.push(p);
  }
  const timed = waiting.filter((p) => p.day.back).sort((a, b) => a.day.back.gather.localeCompare(b.day.back.gather));
  let last = null;
  for (const p of timed) {
    const at = parseHHMM(p.day.back.gather);
    if (last && at - parseHHMM(last.auto) <= Math.max(0, Number(tripGapMin) || 0)) last.people.push(p);
    else {
      last = { sheetId: '', auto: p.day.back.gather, place: timingOf(meet).place || '', uniform: '', people: [p] };
      trips.push(last);
    }
  }
  trips.sort((a, b) => a.auto.localeCompare(b.auto));
  // 隨隊、時間未定的人：上午就要在場的跟第一車，只有下午的跟最後一車
  const loose = waiting.filter((p) => !p.day.back);
  for (const p of loose) {
    const trip = AWAY.has(p.day.am.kind) ? trips[0] : trips[trips.length - 1];
    if (trip) trip.people.push(p);
  }
  return {
    trips: trips.map((t, i) => {
      const gather = manual[t.auto] || t.auto;
      const delta = parseHHMM(gather) - parseHHMM(t.auto);
      const lead = t.people.find((p) => p.day.back?.gather === t.auto)?.day.back || null;
      return {
        key: t.auto, label: `第 ${i + 1} 車`, gather, edited: delta !== 0, fromSheet: Boolean(t.sheetId), place: t.place, uniform: t.uniform,
        arrive: lead ? shiftHHMM(lead.arrive, delta) : '', people: t.people.map((p) => p.athlete),
      };
    }),
    unscheduled: trips.length ? [] : loose.map((p) => p.athlete),
  };
}

/** 公假寫法：全天、上午、下午，或「11:35 起」（上午上課到一半離校） */
export function leaveSpan(day) {
  if (!day?.away) return '';
  const out = HALVES.filter((h) => AWAY.has(day[h].kind));
  if (out.length === 2) return '全天';
  if (out[0] === 'am') return '上午';
  return day.leaveAt ? `${day.leaveAt} 起` : '下午';
}

/** 一天的完整安排：去比賽的人、車次、留在學校的人 */
export function dayBoard(meet, date, athletes = [], plans = []) {
  const people = athletes.map((athlete) => ({ athlete, day: athleteDay(meet, athlete.id, date, { plans }) }));
  const { trips, unscheduled } = buildTrips(meet, date, people);
  const tripOf = new Map(trips.flatMap((t) => t.people.map((a) => [a.id, t])));
  const rows = people.map(({ athlete, day }) => {
    const trip = tripOf.get(athlete.id) || null;
    const gather = trip ? parseHHMM(trip.gather) : null;
    const next = { ...day, trip };
    if (gather !== null && gather < NOON && day.am.kind === 'class' && AWAY.has(day.pm.kind)) {
      // 跟早車一起走的下午選手，上午就已經不在學校
      if (gather < CLASS_START && !day.am.manual) next.am = { ...day.am, kind: 'watch', text: '隨隊' };
      else next.leaveAt = trip.gather;
    }
    next.leave = leaveSpan(next);
    return { athlete, day: next };
  });
  return { date, rows, trips, unscheduled, away: rows.filter((r) => r.day.away), stay: rows.filter((r) => !r.day.away) };
}

const planOf = (meet) => (meet?.day_plan && typeof meet.day_plan === 'object' ? meet.day_plan : {});

/** 改幾個人的同一個半天。patch 傳 null＝拿掉手動內容，回到依賽程自動排 */
export function setCells(meet, date, athleteIds, half, patch) {
  const plan = planOf(meet);
  const day = { ...(plan.cells?.[date] || {}) };
  for (const id of athleteIds) {
    const own = { ...(day[id] || {}) };
    if (patch === null) delete own[half];
    else {
      const merged = { ...(own[half] || {}), ...patch };
      own[half] = Object.fromEntries(Object.entries(merged).filter(([, v]) => v !== '' && v !== null && v !== undefined));
    }
    if (Object.keys(own).length) day[id] = own;
    else delete day[id];
  }
  const cells = { ...(plan.cells || {}), [date]: day };
  if (!Object.keys(day).length) delete cells[date];
  return { ...meet, day_plan: { ...plan, cells } };
}

export const setTiming = (meet, patch) => ({ ...meet, day_plan: { ...planOf(meet), timing: { ...(planOf(meet).timing || {}), ...patch } } });

/** 手動改某一車的集合時間；time 傳空字串就還原。賽程變動後自動時間不同，舊的手動時間不會誤用 */
export function setGather(meet, date, tripKey, time) {
  const plan = planOf(meet);
  const day = { ...(plan.gather?.[date] || {}) };
  if (parseHHMM(time) === null || time === tripKey) delete day[tripKey];
  else day[tripKey] = formatHHMM(parseHHMM(time));
  return { ...meet, day_plan: { ...plan, gather: { ...(plan.gather || {}), [date]: day } } };
}

/** 記成績在場次上，總表才看得到；接力全隊一起記 */
export function setResult(meet, entryId, athleteIds, mark) {
  return { ...meet, entries: (meet.entries || []).map((e) => {
    if (e.id !== entryId) return e;
    const results = { ...(e.results || {}) };
    for (const id of athleteIds) {
      if (String(mark || '').trim()) results[id] = String(mark).trim();
      else delete results[id];
    }
    return { ...e, results };
  }) };
}

/** 進下一輪：同項目已經有那一輪就把人加進去，沒有就新增一場。集合和公假會跟著重算 */
export function advanceTo(meet, entryId, athleteIds, { round = '決賽', date, time }) {
  const from = (meet.entries || []).find((e) => e.id === entryId);
  if (!from) return meet;
  const existing = meet.entries.find((e) => e.id !== from.id && e.eventName === from.eventName && e.round === round && (!date || e.date === date));
  if (existing) {
    return { ...meet, entries: meet.entries.map((e) => (e.id !== existing.id ? e : {
      ...e, athleteIds: [...new Set([...(e.athleteIds || []), ...athleteIds])],
      ...(time && !(e.timeSlots || []).length ? { timeSlots: [{ label: '起賽', time }] } : {}),
    })) };
  }
  const { results: _results, unmatchedTokens: _unmatched, ...base } = from;
  return { ...meet, entries: [...meet.entries, {
    ...base, id: `ent-${Date.now()}-${athleteIds[0] || 'x'}`, round, date: date || from.date, athleteIds: [...athleteIds], delayMins: 0,
    timeSlots: parseHHMM(time) !== null ? [{ label: '起賽', time }] : [],
  }] };
}

/** 這一天目前順延了幾分鐘（各場次取最大） */
export const delayOf = (meet, date) => Math.max(0, ...(meet?.entries || []).filter((e) => e.date === date).map((e) => Number(e.delayMins) || 0));

/** 取消這一天的順延，各場次回到原本時間 */
export function clearDelay(meet, date) {
  return { ...meet, entries: (meet.entries || []).map((e) => {
    const late = Number(e.delayMins) || 0;
    if (e.date !== date || !late) return e;
    return { ...e, delayMins: 0, timeSlots: (e.timeSlots || []).map((s) => ({ ...s, time: shiftHHMM(s.time, -late) })) };
  }) };
}
