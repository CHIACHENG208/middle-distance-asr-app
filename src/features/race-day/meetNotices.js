/** 比賽通知與公假名單的文字，貼到 LINE 或給學務處用 */
import { HALVES, HALF_LABEL } from './meetDayModel';
import { weekdayOf } from './raceCountdown';

const dayText = (date) => `${Number(date.slice(5, 7))}/${Number(date.slice(8, 10))}（${weekdayOf(date).replace('週', '')}）`;
const who = (a) => `${a.classSeat ? `${a.classSeat} ` : ''}${a.name}`;

/** 一車的人：幾點在哪集合、各自幾點比 */
export function tripNotice(meet, board, trip) {
  const lines = [`【${meet.name}】${dayText(board.date)} ${trip.label}`, `${trip.gather} 集合${trip.place ? `，${trip.place}` : ''}${trip.arrive ? `；約 ${trip.arrive} 到場` : ''}`];
  if (trip.uniform) lines.push(`穿${trip.uniform}`);
  for (const a of trip.people) {
    const { races } = board.rows.find((r) => r.athlete.id === a.id).day;
    const text = races.map((r) => `${r.entry.eventName}${r.entry.round ? ` ${r.entry.round}` : ''} ${r.raceTime || '時間未定'}${r.checkinTime ? `（${r.checkinTime} 檢錄）` : ''}`).join('、');
    lines.push(`・${a.name}：${text || '隨隊'}`);
  }
  return lines.join('\n');
}

/** 留在學校的人：只寫有特別安排的，其他人合成一行 */
export function schoolNotice(meet, board, workoutName = () => '') {
  const special = board.stay.filter((r) => HALVES.some((h) => r.day[h].manual && r.day[h].kind !== 'class'));
  const lines = [`【${meet.name}期間在校】${dayText(board.date)}`];
  for (const { athlete, day } of special) {
    lines.push(`・${athlete.name}：${HALVES.map((h) => {
      const c = day[h];
      const w = c.kind === 'school_train' ? workoutName(c.workoutId) : '';
      return `${HALF_LABEL[h]}${c.text}${w && !c.note ? `，${w}` : ''}${c.chaperone ? `（${c.chaperone}）` : ''}`;
    }).join('；')}`);
  }
  const rest = board.stay.length - special.length;
  if (rest > 0) lines.push(special.length ? `其他 ${rest} 人照常上課` : `${rest} 人照常上課`);
  return lines.join('\n');
}

export function wholeNotice(meet, board, workoutName) {
  const parts = [...board.trips.map((t) => tripNotice(meet, board, t)), board.stay.length ? schoolNotice(meet, board, workoutName) : '', (meet.notices || []).length ? `提醒：\n${meet.notices.map((n) => `・${n}`).join('\n')}` : ''];
  return parts.filter(Boolean).join('\n\n');
}

/** 公假名單：一人一行，寫清楚哪一段時間不在學校 */
export function leaveText(meet, boards) {
  const blocks = boards.map((board) => {
    const lines = board.away.map(({ athlete, day }, i) => `${i + 1}. ${who(athlete)}　${day.leave}`);
    return `${dayText(board.date)}　${lines.length} 人\n${lines.join('\n') || '沒有人請公假'}`;
  });
  return [`【公假名單】${meet.name}`, ...blocks].join('\n\n');
}
