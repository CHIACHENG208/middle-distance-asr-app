import { describe, expect, it } from 'vitest';
import { moveBlock } from '../moveBlock';

const list = [{ id: 'a', note: '一' }, { id: 'b', note: '二' }, { id: 'c', note: '三' }];
const ids = (bs) => bs.map((b) => b.id).join('');

describe('排課表：項目上下移', () => {
  it('和上一項、下一項對調，內容不變、原陣列不變', () => {
    expect(ids(moveBlock(list, 'c', -1))).toBe('acb');
    expect(ids(moveBlock(list, 'a', 1))).toBe('bac');
    expect(moveBlock(list, 'c', -1)[1]).toBe(list[2]);
    expect(ids(list)).toBe('abc');
  });
  it('到頭、到底或找不到就不動', () => {
    expect(moveBlock(list, 'a', -1)).toBe(list);
    expect(moveBlock(list, 'c', 1)).toBe(list);
    expect(moveBlock(list, 'x', 1)).toBe(list);
  });
});
