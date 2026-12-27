import { describe, expect, it } from 'vitest';
import { dayBoard, meetDays } from '../meetDayModel';
import { daysLeftOf, meetList, meetOverview, meetProblems } from '../meetOverview';

const D = ['2027-03-02', '2027-03-03'];
const people = ['a', 'b', 'c'].map((id) => ({ id, name: `選手${id}` }));
const entry = (id, eventName, time, athleteIds, over = {}) => ({ id, date: D[0], eventName, round: '預賽', timeSlots: time ? [{ label: '起賽', time }] : [], athleteIds, ...over });
const meet = (entries, over = {}) => ({ id: 'm1', name: '市中運', status: 'published', start_date: D[0], end_date: D[1], default_checkin_mins: { track: 25, field: 40, relay: 30 }, assemblies: [], entries, ...over });
const boardsOf = (m) => meetDays(m).map((d) => dayBoard(m, d, people));
const problems = (m, today = '2027-03-01') => meetProblems(m, boardsOf(m), today).map((x) => x.id);

describe('比賽頁最上面', () => {
  it('還有幾天；比到一半是 0；比完是負的；沒填日期是 null', () => {
    const m = meet([]);
    expect(daysLeftOf(m, '2027-02-20')).toBe(10);
    expect(daysLeftOf(m, D[1])).toBe(0);
    expect(daysLeftOf(m, '2027-03-05')).toBe(-2);
    expect(daysLeftOf(meet([], { start_date: null }), D[0])).toBeNull();
  });
  it('每天幾個人去、第一車幾點；同一個人兩項只算一次', () => {
    const m = meet([entry('1', '100m', '09:30', ['a', 'b']), entry('2', '200m', '15:00', ['a']), entry('3', '1500m', '14:00', ['c'], { date: D[1] })]);
    const o = meetOverview(m, boardsOf(m), '2027-02-20');
    expect(o).toMatchObject({ people: 3, events: 3, races: 3, daysLeft: 10, during: false });
    expect(o.days.map((d) => d.away)).toEqual([2, 1]);
    expect(o.next).toMatchObject({ date: D[0] });
    expect(meetOverview(m, boardsOf(m), D[1])).toMatchObject({ during: true, next: { date: D[1] } });
  });
});

describe('還要處理的事', () => {
  it('撞項、沒選人、沒填時間、草稿都列；都好了就空的', () => {
    const clash = [entry('1', '100m', '09:30', ['a']), entry('2', '跳高', '09:50', ['a'])];
    expect(problems(meet(clash))).toEqual([`clash:${D[0]}:a`]);
    expect(problems(meet([entry('1', '100m', '09:30', []), entry('2', '200m', '', ['b'])], { status: 'draft' }))).toEqual(['draft', 'nobody', 'time']);
    expect(problems(meet([]))).toEqual(['empty']);
    expect(problems(meet([entry('1', '100m', '09:30', ['a'])]))).toEqual([]);
  });
  it('比過的那天不再提醒撞項，改成提醒補成績', () => {
    const m = meet([entry('1', '100m', '09:30', ['a']), entry('2', '跳高', '09:50', ['a'], { results: { a: '1.60' } })]);
    expect(problems(m, D[1])).toEqual(['result']);
    expect(meetProblems(m, boardsOf(m), D[1])[0]).toMatchObject({ title: '還有 1 筆成績沒記', day: D[0] });
  });
});

describe('所有比賽', () => {
  const comps = [{ id: 'c1', name: '市中運', date: D[0], endDate: D[1], raceMeetId: 'm1' }, { id: 'c2', name: '春季盃', date: '2027-02-10' }, { id: 'c3', name: '測驗賽', date: '2027-02-15' }];
  it('行事曆和比賽頁同一場只列一次；還沒排的帶日期，按一下就能建', () => {
    const { ahead, past } = meetList([meet([entry('1', '100m', '09:30', ['a'])]), { ...meet([]), id: 'm3', name: '測驗賽', start_date: '2027-02-15', end_date: '2027-02-15', status: 'draft' }, { ...meet([]), id: 'm0', name: '秋季賽', start_date: '2026-11-01', end_date: '2026-11-01' }], comps, '2027-02-01');
    expect(ahead.map((r) => [r.name, r.meetId, r.state])).toEqual([['春季盃', '', '還沒排名單'], ['測驗賽', 'm3', '還沒排名單，草稿'], ['市中運', 'm1', '1 人出賽']]);
    expect(ahead[0].draft).toEqual({ name: '春季盃', start_date: '2027-02-10', end_date: '2027-02-10' });
    expect(past.map((r) => r.name)).toEqual(['秋季賽']);
  });
  it('只在比賽頁建的也列；收起來的放到比完的', () => {
    const { ahead, past } = meetList([meet([]), { ...meet([]), id: 'm2', status: 'archived' }], [], '2027-02-01');
    expect(ahead.map((r) => r.meetId)).toEqual(['m1']);
    expect(past.map((r) => r.meetId)).toEqual(['m2']);
  });
});
