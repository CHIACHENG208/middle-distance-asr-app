import { describe, expect, it } from 'vitest';
import { checkStrengthItems, isPowerMove, isSingleJointMove, suggestLoadIncrease, totalReps } from '../core/resistanceRules';
import { EXERCISE_MAP } from '../../data/exerciseLibrary';

const item = (over) => ({ id: over.name, sets: 3, repsValue: 5, measureMode: 'reps', loadMode: 'pct_1rm', loadValue: 70, restSec: 120, ...over });
const codes = (notes) => notes.map((n) => n.code);

describe('resistanceRules（CSCS 為預設，ACSM 2026 補充）', () => {
  it('分得出爆發力、多關節、單關節', () => {
    expect(isPowerMove('懸垂上搏')).toBe(true);
    expect(isPowerMove('壺鈴擺盪')).toBe(true);
    expect(isPowerMove('半蹲')).toBe(false);
    expect(isSingleJointMove('二頭肌彎舉')).toBe(true);
    expect(isSingleJointMove('單腳舉踵')).toBe(true);
    expect(isSingleJointMove('靠牆勾腳尖')).toBe(true);
    expect(isSingleJointMove('半蹲')).toBe(false);
  });

  it('秒數、公尺不算次數', () => {
    expect(totalReps({ sets: 4, repsValue: 8, measureMode: 'seconds' })).toBeNull();
    expect(totalReps({ sets: 4, repsValue: 6, measureMode: 'reps' })).toBe(24);
  });

  it('排序：爆發力 → 多關節 → 單關節', () => {
    expect(codes(checkStrengthItems([item({ name: '懸垂上搏' }), item({ name: '半蹲' }), item({ name: '二頭肌彎舉', loadMode: 'bodyweight' })]))).not.toContain('order');
    expect(codes(checkStrengthItems([item({ name: '半蹲' }), item({ name: '懸垂上搏' })]))).toContain('order');
    expect(codes(checkStrengthItems([item({ name: '二頭肌彎舉', loadMode: 'bodyweight' }), item({ name: '半蹲' })]))).toContain('order');
    // 和上一項配對（超級組）不提醒
    expect(codes(checkStrengthItems([item({ name: '半蹲' }), item({ name: '懸垂上搏', pairedWithPrev: true })]))).not.toContain('order');
  });

  it('選了目標才檢查範圍', () => {
    const it1 = [item({ name: '半蹲', sets: 4, repsValue: 5, loadValue: 85, restSec: 180 })];
    expect(codes(checkStrengthItems(it1, { goal: 'strength' }))).not.toContain('goal_range');
    expect(codes(checkStrengthItems(it1, { goal: 'hypertrophy' }))).toContain('goal_range');
    expect(codes(checkStrengthItems(it1))).not.toContain('goal_range');
  });

  it('沒選目標時，爆發力動作超過 24 下用研究的說法提醒', () => {
    expect(codes(checkStrengthItems([item({ name: '懸垂上搏', sets: 4, repsValue: 6 })]))).not.toContain('power_volume');
    const n = checkStrengthItems([item({ name: '懸垂上搏', sets: 5, repsValue: 6 })]).find((x) => x.code === 'power_volume');
    expect(n.src).toBe('acsm2026');
  });

  it('國中生 85% 以上只出一次提醒', () => {
    const notes = checkStrengthItems([item({ name: '半蹲', loadValue: 85 }), item({ name: '硬舉', loadValue: 90 })]);
    expect(notes.filter((n) => n.code === 'youth_load')).toHaveLength(1);
    expect(codes(checkStrengthItems([item({ name: '半蹲', loadValue: 90 })], { youth: false }))).not.toContain('youth_load');
  });

  it('每則提醒都標來源', () => {
    const notes = checkStrengthItems([item({ name: '半蹲', loadValue: 90 }), item({ name: '懸垂上搏', sets: 6, repsValue: 6 })], { goal: 'hypertrophy' });
    expect(notes.length).toBeGreaterThan(0);
    notes.forEach((n) => expect(['cscs', 'acsm2026']).toContain(n.src));
  });

  it('空列不檢查', () => {
    expect(checkStrengthItems([{ name: '', sets: 10, repsValue: 10 }])).toEqual([]);
  });

  it('加重照 CSCS 2-for-2', () => {
    expect(suggestLoadIncrease({ targetReps: 5, lastSetReps: [6, 6] }).increase).toBe(false);
    const r = suggestLoadIncrease({ targetReps: 5, lastSetReps: [7, 8], loadKg: 40 });
    expect(r.increase).toBe(true);
    expect(r.pctRange).toEqual([5, 10]);
    expect(r.kgRange).toEqual([42, 44]);
    expect(suggestLoadIncrease({ targetReps: 8, lastSetReps: [10, 10], lowerBody: false }).pctRange).toEqual([2.5, 5]);
    expect(suggestLoadIncrease({ targetReps: 8, lastSetReps: [10, 10], lowerBody: false, advanced: true }).pctRange).toEqual([5, 10]);
  });

  it('動作庫內建的爆發力動作預設量都在 24 下以內', () => {
    const over = [...EXERCISE_MAP.values()].filter((x) => x.pattern === 'power' && ['reps', 'per_side'].includes(x.measure) && x.sets * x.reps > 24);
    expect(over.map((x) => x.id)).toEqual([]);
  });
});
