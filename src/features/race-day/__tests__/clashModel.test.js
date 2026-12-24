import { describe, expect, it } from 'vitest';
import { clashesOfBoard, clashText, findClashes } from '../clashModel';
import { dayBoard, setTiming, timingOf } from '../meetDayModel';
import { buildPersonalDayTimeline } from '../personalRaceTimeline';

const DAY = '2027-02-17';
const entry = (id, eventName, time, checkinBeforeMin) => ({ id, date: DAY, eventName, round: '決賽', athleteIds: ['a'], checkinBeforeMin, timeSlots: [{ time }] });
const meet = { id: 'm', start_date: DAY, end_date: DAY, entries: [entry('lj', '跳遠', '09:00', 60), entry('r', '100m', '10:00', 30)] };

describe('兼項撞場', () => {
  it('跳遠還在比，100m 就要跑', () => {
    const [row] = clashesOfBoard(dayBoard(meet, DAY, [{ id: 'a', name: '選手甲' }]), timingOf(meet));
    expect(row.clashes[0].level).toBe('start');
    expect(clashText(row.clashes[0])).toBe('跳遠 09:00 開始，約 10:30 比完；100m 10:00 就要比。');
  });
  it('教練把田賽改成 30 分鐘就不撞', () => {
    const short = setTiming(meet, { fieldMin: 30 });
    expect(clashesOfBoard(dayBoard(short, DAY, [{ id: 'a' }]), timingOf(short))).toHaveLength(0);
  });
  it('只有檢錄重疊；時間未定不算', () => {
    const r = (id, name, raceTime, checkinTime) => ({ id, name, raceTime, checkinTime });
    expect(findClashes([r(1, '100m', '10:00', '09:30'), r(2, '4x100m接力', '10:30', '10:05')])[0].level).toBe('checkin');
    expect(findClashes([r(1, '100m', '10:00', '09:30'), r(2, '200m', '', '')])).toHaveLength(0);
  });
  it('選手頁：跳高比完才排再熱身', () => {
    const e = (id, eventName, raceTime, checkinTime) => ({ id, eventName, round: '決賽', raceTime, checkinTime, leadMins: 30 });
    const { nodes, conflicts } = buildPersonalDayTimeline([e('hj', '跳高', '09:00', '08:30'), e('r', '100m', '11:30', '11:00')]);
    expect(conflicts).toHaveLength(0);
    expect(nodes.find((n) => n.type === 'rewarmup').minutes).toBeGreaterThanOrEqual(10 * 60 + 40);
  });
});
