/**
 * 兼項撞場：前一項還沒比完，下一項就要檢錄或起跑。
 * 一項比多久是起始值，每場比賽可以在「集合時間怎麼算」改。
 */
import { formatHHMM, inferEventCategory, parseHHMM } from './raceDayModel';

export const EVENT_MINUTES = { fieldMin: 90, trackMin: 10 };

const isField = (name) => ['field', 'combined'].includes(inferEventCategory(name));
export const eventMinutes = (eventName, { fieldMin, trackMin } = {}) =>
  isField(eventName) ? Number(fieldMin ?? EVENT_MINUTES.fieldMin) : Number(trackMin ?? EVENT_MINUTES.trackMin);

/** races：[{ id, name, raceTime, checkinTime }]，同一位選手同一天。start＝起賽也重疊，checkin＝只有檢錄重疊 */
export function findClashes(races = [], minutes = {}) {
  const list = races
    .map((r) => ({ ...r, start: parseHHMM(r.raceTime), checkin: parseHHMM(r.checkinTime) }))
    .filter((r) => r.start !== null)
    .map((r) => ({ ...r, checkin: r.checkin ?? r.start, end: r.start + eventMinutes(r.name, minutes) }))
    .sort((a, b) => a.start - b.start);
  const out = [];
  for (let i = 0; i < list.length; i += 1) {
    for (let j = i + 1; j < list.length; j += 1) {
      const [a, b] = [list[i], list[j]];
      if (b.checkin >= a.end) continue;
      out.push({ first: a, second: b, level: b.start < a.end ? 'start' : 'checkin', endText: formatHHMM(a.end), withField: isField(a.name) || isField(b.name) });
    }
  }
  return out;
}

export function clashText({ first, second, level, endText }) {
  const until = `${first.name} ${first.raceTime} 開始，約 ${endText} 比完`;
  return level === 'start' ? `${until}；${second.name} ${second.raceTime} 就要比。` : `${until}；${second.name} ${second.checkinTime} 要檢錄。`;
}

export const clashAdvice = ({ withField }) =>
  withField ? '先問大會裁判能不能中途離開去比另一項、檢錄可不可以請人先報到。' : '先跟檢錄處說，比完直接過去。';

/** 每天安排用：這一天有撞場的選手 */
export function clashesOfBoard(board, minutes) {
  return (board?.rows || []).flatMap(({ athlete, day }) => {
    const races = (day.races || []).map((r) => ({ id: r.entry.id, name: r.entry.eventName, raceTime: r.raceTime, checkinTime: r.checkinTime }));
    const clashes = findClashes(races, minutes);
    return clashes.length ? [{ athlete, date: board.date, clashes }] : [];
  });
}
