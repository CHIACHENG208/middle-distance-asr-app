import { describe, expect, it } from 'vitest';
import { buildLeaveBoard, waitingLeaves } from '../leaveBoard';

const T = '2026-12-29';
const A = { id: 'a', name: '甲' };
const B = { id: 'b', name: '乙' };
const lv = (id, athleteId, startDate, endDate = startDate, extra = {}) => ({ id, athleteId, leaveType: 'personal', startDate, endDate, status: 'approved', ...extra });
const ids = (list) => list.map((l) => l.id);

describe('首頁的請假', () => {
  it('分成等同意、今天、接下來 14 天；近的排前面', () => {
    const board = buildLeaveBoard({ today: T, people: [A, B], leaves: [
      lv('far', 'a', '2027-01-20'), lv('later', 'a', '2027-01-05'), lv('soon', 'b', '2026-12-30'),
      lv('now', 'a', '2026-12-28', '2026-12-30'), lv('again', 'a', T), lv('gone', 'b', '2026-12-01'),
      lv('ask', 'b', '2026-12-31', '2026-12-31', { status: 'pending' }), lv('no', 'b', T, T, { status: 'cancelled' }),
    ] });
    expect(ids(board.waiting)).toEqual(['ask']);
    expect(ids(board.now)).toEqual(['now']); // 同一人重複登記只算一次
    expect(ids(board.soon)).toEqual(['soon', 'later']);
  });

  it('首頁沒顯示的組別：等同意的照樣列，已同意的不列', () => {
    const board = buildLeaveBoard({ today: T, people: [A], everyone: [A, B], leaves: [lv('1', 'b', T), lv('2', 'b', T, T, { status: 'pending' })] });
    expect([ids(board.waiting), ids(board.now)]).toEqual([['2'], []]);
  });

  it('日期填成過去、剛送來的假單要列出來並標明；很久以前送的不列', () => {
    const wrong = lv('wrong', 'a', '2026-11-30', '2026-11-30', { status: 'pending', createdAt: '2026-12-29T14:45:48Z' });
    const old = lv('old', 'a', '2026-11-30', '2026-11-30', { status: 'pending', createdAt: '2026-11-29T14:45:48Z' });
    const board = buildLeaveBoard({ today: T, people: [A], leaves: [wrong, old] });
    expect(board.waiting.map((l) => [l.id, l.past])).toEqual([['wrong', true]]);
    expect(waitingLeaves([lv('x', 'a', '2026-11-30', '2026-11-30', { status: 'pending' })], T)).toEqual([]);
  });
});
