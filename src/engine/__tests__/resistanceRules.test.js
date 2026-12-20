import { describe, expect, it } from 'vitest';
import { checkStrengthItems, isPowerMove, suggestLoadIncrease, totalReps } from '../core/resistanceRules';
import { EXERCISE_MAP } from '../../data/exerciseLibrary';

const item = (over) => ({ id: over.name, sets: 3, repsValue: 5, measureMode: 'reps', loadMode: 'pct_1rm', loadValue: 70, ...over });

describe('resistanceRules（ACSM 2026／2009）', () => {
  it('認得爆發力動作', () => {
    expect(isPowerMove('懸垂上搏')).toBe(true);
    expect(isPowerMove('壺鈴擺盪')).toBe(true);
    expect(isPowerMove('半蹲')).toBe(false);
  });

  it('秒數、公尺不算次數', () => {
    expect(totalReps({ sets: 4, repsValue: 8, measureMode: 'seconds' })).toBeNull();
    expect(totalReps({ sets: 4, repsValue: 6, measureMode: 'reps' })).toBe(24);
  });

  it('爆發力動作超過 24 下才提醒', () => {
    expect(checkStrengthItems([item({ name: '懸垂上搏', sets: 4, repsValue: 6 })]).some((n) => n.code === 'power_volume')).toBe(false);
    expect(checkStrengthItems([item({ name: '懸垂上搏', sets: 5, repsValue: 6 })]).some((n) => n.code === 'power_volume')).toBe(true);
  });

  it('舉重動作不套 30–70% 的範圍；其他爆發動作超過 70% 提醒', () => {
    expect(checkStrengthItems([item({ name: '上搏', loadValue: 80 })]).some((n) => n.code === 'power_load')).toBe(false);
    expect(checkStrengthItems([item({ name: '槓鈴跳躍蹲', loadValue: 75 })]).some((n) => n.code === 'power_load')).toBe(true);
  });

  it('國中生 85% 以上提醒，可關閉', () => {
    const heavy = [item({ name: '半蹲', loadValue: 85 })];
    expect(checkStrengthItems(heavy).some((n) => n.code === 'youth_load')).toBe(true);
    expect(checkStrengthItems(heavy, { youth: false }).some((n) => n.code === 'youth_load')).toBe(false);
  });

  it('爆發力動作排在肌力動作後面會提醒', () => {
    const late = [item({ name: '半蹲' }), item({ name: '懸垂上搏' })];
    const early = [item({ name: '懸垂上搏' }), item({ name: '半蹲' })];
    expect(checkStrengthItems(late).some((n) => n.code === 'order')).toBe(true);
    expect(checkStrengthItems(early).some((n) => n.code === 'order')).toBe(false);
  });

  it('沒有名字的空列不檢查', () => {
    expect(checkStrengthItems([{ name: '', sets: 10, repsValue: 10 }])).toEqual([]);
  });

  it('連續兩次多做 1 下以上才建議加重', () => {
    expect(suggestLoadIncrease({ targetReps: 5, lastTwo: [6] }).increase).toBe(false);
    expect(suggestLoadIncrease({ targetReps: 5, lastTwo: [6, 5] }).increase).toBe(false);
    const r = suggestLoadIncrease({ targetReps: 5, lastTwo: [6, 7], loadKg: 40 });
    expect(r.increase).toBe(true);
    expect(r.pctRange).toEqual([5, 10]);
    expect(r.kgRange).toEqual([42, 44]);
    expect(suggestLoadIncrease({ targetReps: 10, lastTwo: [11, 12], bigLift: false }).pctRange).toEqual([2, 5]);
  });

  it('動作庫內建的爆發力動作預設量都在 24 下以內', () => {
    const over = [...EXERCISE_MAP.values()].filter((x) => x.pattern === 'power' && ['reps', 'per_side'].includes(x.measure) && x.sets * x.reps > 24);
    expect(over.map((x) => x.id)).toEqual([]);
  });
});
