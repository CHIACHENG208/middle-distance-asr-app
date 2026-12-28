import { describe, expect, it } from 'vitest';
import { nextWorkoutCode } from '../nextCode';

describe('新課表的編號', () => {
  it('接在最大的數字編號後面，不看總數', () => {
    expect(nextWorkoutCode([{ code: '07' }, { code: '165' }, { code: 'J01' }])).toBe('166');
  });
  it('沒有數字編號時從 01 開始', () => {
    expect(nextWorkoutCode([{ code: 'J01' }, {}])).toBe('01');
    expect(nextWorkoutCode()).toBe('01');
  });
});
