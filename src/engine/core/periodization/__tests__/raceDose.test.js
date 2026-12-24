import { describe, expect, it } from 'vitest';
import { applyRaceDose, raceDoseOfWeek, raceLoads } from '../raceDose';
import { evaluate } from '../weekPlanner';

const W = '2027-02-15';
const e = (date, eventName, athleteIds) => ({ date, eventName, athleteIds });
const meets = [{ status: 'published', start_date: '2027-02-17', entries: [e('2027-02-17', '100m', ['a', 'b']), e('2027-02-17', '100m', ['a']), e('2027-02-18', '110m跨欄', ['b'])] }];

describe('比賽算進訓練量', () => {
  it('預賽加決賽算兩輪，取每人平均', () => {
    expect(raceDoseOfWeek(meets, ['a', 'b'], W)).toMatchObject({ dose: { speed: 1 }, racers: 2, enough: true });
  });
  it('不到一半的人有比賽就不扣；草稿不算', () => {
    expect(raceDoseOfWeek(meets, ['a', 'c', 'd'], W)).toMatchObject({ dose: {}, racers: 1, enough: false });
    expect(raceDoseOfWeek([{ ...meets[0], status: 'draft' }], ['a'], W).racers).toBe(0);
  });
  it('扣到 0 為止，沒有的能力不會變成負的', () => {
    expect(applyRaceDose({ speed: 1.5, tempo: 1 }, { speed: 2, vo2: 1 })).toEqual({ tempo: 1 });
  });
  it('週日比完，週一的速度課會提醒間隔不夠；隔兩天就不會', () => {
    const sunday = [{ start_date: '2027-02-14', entries: [e('2027-02-14', '100m', ['a'])] }];
    const speed = { type: 'max_velocity', dose: 1, minutes: 40, hours: 48 };
    const at = (hours, day) => evaluate([[speed]], [{ at: hours, day }], { speed: 1 }, { fixed: raceLoads(sunday, ['a'], W) }).issues.length;
    expect(at(16, 0)).toBe(1);
    expect(at(64, 2)).toBe(0);
  });
});
