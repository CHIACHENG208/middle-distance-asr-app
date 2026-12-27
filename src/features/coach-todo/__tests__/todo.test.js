import { describe, expect, it } from 'vitest';
import { buildTodos, hideKey, hideUntil, visibleTodos } from '../todoModel';

const T = '2026-12-24'; // 週四
const athletes = [{ id: 'a', name: '甲', groupId: 'sprint' }, { id: 'b', name: '乙', groupId: 'jumps' }];
const groups = [{ id: 'sprint', short_name: '短跑' }, { id: 'jumps', short_name: '跳部' }];
const on = (athleteId, sheetId, weekStart) => ({ athleteId, sheetId, weekStart });
const full = [on('a', 'now', '2026-12-21'), on('b', 'now', '2026-12-21'), on('a', 'next', '2026-12-28'), on('b', 'next', '2026-12-28')];
const run = (more = {}) => buildTodos({ today: T, athletes, groups, assignments: full, ...more });
const ids = (list) => list.map((t) => t.id);

describe('教練待辦', () => {
  it('都處理好就沒有待辦', () => expect(run()).toEqual([]));

  it('下週課表：週四起算急，寫出哪一組缺', () => {
    const part = run({ assignments: full.slice(0, 3) })[0];
    expect(part).toMatchObject({ id: 'week:2026-12-28', urgent: true, detail: '跳部 1 人', week: '2026-12-28' });
    expect(run({ assignments: full.slice(0, 2) })[0].title).toContain('下週課表還沒排');
    expect(run({ today: '2026-12-22', assignments: full.slice(0, 3) })[0].urgent).toBe(false);
  });
  it('要回的話、還沒過期的請假；過去的請假不列', () => {
    const leave = (id, startDate, endDate, status = 'pending') => ({ id, athleteId: 'a', startDate, endDate, status, reason: '' });
    const list = run({ tracking: [{ athlete: athletes[0], waiting: 2 }, { athlete: athletes[1], waiting: 0 }], leaves: [leave('1', T, '2026-12-26'), leave('2', '2026-12-01', '2026-12-02'), leave('3', T, T, 'approved')] });
    expect(ids(list)).toEqual(['reply', 'leave:1']);
    expect(list[0]).toMatchObject({ title: '2 則選手的話還沒看', detail: '甲' });
    expect(list[1].detail).toBe('12/24 到 12/26');
  });
  it('兩週內的比賽沒名單才提醒；比完沒記成績也提醒；還沒讀到比賽資料不亂說', () => {
    const competitions = [{ id: 'c', name: '市賽', date: '2027-01-02' }, { id: 'far', name: '遠的', date: '2027-03-02' }];
    const meet = { id: 'm', name: '市賽', start_date: '2027-01-02', status: 'published', entries: [{ date: '2027-01-02', athleteIds: ['a'] }] };
    expect(ids(run({ competitions }))).toEqual(['meet:c']);
    expect(run({ competitions, meets: [meet] })).toEqual([]);
    expect(run({ competitions, meets: [{ ...meet, status: 'draft' }] })[0].title).toContain('草稿');
    expect(run({ competitions, meetsReady: false })).toEqual([]);
    expect(run({ meets: [{ id: 'old', name: '校際', entries: [{ date: '2026-12-20', athleteIds: ['a', 'b'], results: { a: '12.1' } }] }] })[0].title).toBe('校際還有 1 筆成績沒記');
  });
  it('首頁沒顯示的組別，課表不催，但請假照樣列出來', () => {
    const leaves = [{ id: '9', athleteId: 'b', startDate: T, endDate: T, status: 'pending', reason: '' }];
    const list = run({ athletes: athletes.slice(0, 1), everyone: athletes, assignments: full.filter((x) => x.athleteId === 'a'), leaves });
    expect(list.map((t) => [t.id, t.title])).toEqual([['leave:9', '乙要請假']]);
  });
  it('讀不到同意書就不說誰沒交', () => {
    expect(run({ consents: null })).toEqual([]);
    expect(ids(run({ consents: new Set(['a']) }))).toEqual(['consent']);
  });
  it('這週不提醒：下週一回來，內容變了提早回來', () => {
    const list = run({ assignments: full.slice(0, 3) });
    const hidden = { [hideKey(list[0])]: hideUntil(T) };
    expect(hideUntil(T)).toBe('2026-12-28');
    expect(visibleTodos(list, hidden, T)).toEqual([]);
    expect(visibleTodos(list, hidden, '2026-12-28')).toHaveLength(1);
    expect(visibleTodos(run({ assignments: full.slice(0, 2) }), hidden, T)).toHaveLength(1);
  });
});
