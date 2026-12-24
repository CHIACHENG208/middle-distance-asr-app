/**
 * 比賽算進當週的訓練量。1 份和 periodRules 的份相同。
 * 沒有研究直接給「比一場等於幾份課」，下面都是起始值，教練可以在週課表改。
 */
import { addDaysToDateKey } from '../../../utils/taipeiDate';
import { normalizeEventKey } from '../../seasonEngine';

/** 比一輪抵多少份 */
export const RACE_DOSE = [
  { test: /^(60m|100m|100mH|110mH)$/, label: '100m、100／110m 欄', dose: { speed: 0.5 } },
  { test: /^200m$/, label: '200m', dose: { speed: 0.25, spEnd: 0.5 } },
  { test: /^(400m|400mH)$/, label: '400m、400m 欄', dose: { spEnd: 0.25, lactate: 0.75 } },
  { test: /^800m$/, label: '800m', dose: { lactate: 0.75 } },
  { test: /^1500m$/, label: '1500m', dose: { lactate: 0.5, vo2: 0.25 } },
  { test: /^(3000m|5000m|2000m障礙|3000m障礙)$/, label: '3000m 以上、障礙', dose: { vo2: 1 } },
  { test: /^4x100m/, label: '4×100m 接力', dose: { speed: 0.5 } },
  { test: /^4x400m/, label: '4×400m 接力', dose: { spEnd: 0.25, lactate: 0.75 } },
  { test: /跳高|跳遠|三級跳|撐竿/, label: '跳部', dose: { tech: 0.75, plyo: 0.5 } },
];
export const RACE_HOURS = 48; // 比完多久內不排下一堂高強度課

const TYPE_OF = { speed: 'max_velocity', spEnd: 'sprint_endurance', lactate: 'lactate_tolerance', vo2: 'vo2max' };
const add = (into, dose, times = 1) => {
  for (const [q, v] of Object.entries(dose)) into[q] = (into[q] || 0) + v * times;
};
export const doseOfEvent = (eventName) => RACE_DOSE.find((r) => r.test.test(normalizeEventKey(eventName)))?.dose || {};

/** 勾選的選手在 from～to 之間比了哪些場次。只算已發布的比賽 */
function racesIn(meets, athleteIds, from, to) {
  const ids = new Set(athleteIds);
  return (meets || [])
    .filter((m) => (m.status || 'published') === 'published')
    .flatMap((m) => (m.entries || []).map((e) => ({ date: e.date || m.start_date, eventName: e.eventName, athleteIds: (e.athleteIds || []).filter((id) => ids.has(id)) })))
    .filter((e) => e.date >= from && e.date <= to && e.athleteIds.length);
}

/** 這週比賽平均每人抵掉多少份。勾選的人不到一半有比賽時不抵，因為同一份課表其他人還是要練 */
export function raceDoseOfWeek(meets, athleteIds = [], weekStart) {
  const total = {};
  const racers = new Set();
  for (const r of racesIn(meets, athleteIds, weekStart, addDaysToDateKey(weekStart, 6))) {
    r.athleteIds.forEach((id) => racers.add(id));
    add(total, doseOfEvent(r.eventName), r.athleteIds.length);
  }
  const n = racers.size;
  const enough = n > 0 && n * 2 >= athleteIds.length;
  const dose = enough ? Object.fromEntries(Object.entries(total).map(([q, v]) => [q, Math.round((v / n) * 4) / 4]).filter(([, v]) => v > 0)) : {};
  return { dose, racers: n, total: athleteIds.length, enough };
}

/** 從目標扣掉比賽抵掉的份數，最少到 0；目標裡沒有的能力不算 */
export function applyRaceDose(target, dose = {}) {
  const next = {};
  for (const [q, v] of Object.entries(target)) {
    const left = v - (dose[q] || 0);
    if (left > 0.05) next[q] = left;
  }
  return next;
}

/** 比賽當成一堂高強度課，讓賽後的課自動隔開。上週的也算，週日比完週一就不會排硬課 */
export function raceLoads(meets, athleteIds = [], weekStart) {
  const byDay = new Map();
  for (const r of racesIn(meets, athleteIds, addDaysToDateKey(weekStart, -7), addDaysToDateKey(weekStart, 6))) {
    if (!byDay.has(r.date)) byDay.set(r.date, { names: new Set(), dose: {}, people: new Set() });
    const day = byDay.get(r.date);
    day.names.add(r.eventName);
    r.athleteIds.forEach((id) => day.people.add(id));
    add(day.dose, doseOfEvent(r.eventName));
  }
  return [...byDay.entries()].filter(([, d]) => d.people.size * 2 >= athleteIds.length && Object.keys(d.dose).length).map(([date, d]) => {
    const main = Object.entries(d.dose).sort((a, b) => b[1] - a[1])[0][0];
    const offset = Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${weekStart}T00:00:00Z`)) / 86400000);
    return { at: offset * 24 + 12, label: '比賽', o: { type: TYPE_OF[main] || 'max_velocity', hard: true, dose: 1, minutes: 0, hours: RACE_HOURS, race: true, name: `比賽（${[...d.names].slice(0, 2).join('、')}）` } };
  });
}
