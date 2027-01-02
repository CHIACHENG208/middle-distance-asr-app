import { describe, expect, it } from 'vitest';
import { BUILTIN_TESTS, CSCS_GOALS, TEST_TIERS, calcRsi, karvonenTarget, plyoContactLimit, rehydrationLiters, sortTestsByTier, testOrderProblems } from '../core/cscsRules';
import { exerciseSafetyTags } from '../../data/exerciseSafety';

describe('cscsRules（教練規範：CSCS 第四版）', () => {
  it('目標表照原表', () => {
    expect(CSCS_GOALS.strength).toMatchObject({ pct: [85, 100], reps: [1, 6], sets: [2, 6], restSec: [120, 300] });
    expect(CSCS_GOALS.power_single).toMatchObject({ pct: [80, 90], reps: [1, 2], sets: [3, 5] });
    expect(CSCS_GOALS.power_multi).toMatchObject({ pct: [75, 85], reps: [3, 5], sets: [3, 5] });
    expect(CSCS_GOALS.hypertrophy).toMatchObject({ pct: [67, 85], reps: [6, 12], sets: [3, 6], restSec: [30, 90] });
    expect(CSCS_GOALS.endurance).toMatchObject({ pct: [0, 67], sets: [2, 3], restSec: [0, 30] });
  });

  it('預設值都在各自的範圍內', () => {
    Object.values(CSCS_GOALS).forEach((g) => {
      const d = g.defaults;
      expect(d.pct).toBeGreaterThanOrEqual(g.pct[0]); expect(d.pct).toBeLessThanOrEqual(g.pct[1]);
      expect(d.reps).toBeGreaterThanOrEqual(g.reps[0]); expect(d.reps).toBeLessThanOrEqual(g.reps[1]);
      expect(d.sets).toBeGreaterThanOrEqual(g.sets[0]); expect(d.sets).toBeLessThanOrEqual(g.sets[1]);
      expect(d.restSec).toBeGreaterThanOrEqual(g.restSec[0]); expect(d.restSec).toBeLessThanOrEqual(g.restSec[1]);
    });
  });

  it('測驗照七個順位排序，有氧最後', () => {
    const pick = (...ids) => ids.map((id) => BUILTIN_TESTS.find((t) => t.id === id));
    const sorted = sortTestsByTier(pick('mas3000', 'sprint30', 'height', 'cmj', 't-test'));
    expect(sorted.map((t) => t.id)).toEqual(['height', 't-test', 'cmj', 'sprint30', 'mas3000']);
    expect(testOrderProblems(pick('mas3000', 'height'))).toHaveLength(1);
    expect(testOrderProblems(sorted)).toHaveLength(0);
    expect(TEST_TIERS).toHaveLength(7);
    BUILTIN_TESTS.forEach((t) => expect(t.tier).toBeGreaterThanOrEqual(1));
  });

  it('自訂項目的順位會被限制在 1–7', () => {
    expect(sortTestsByTier([{ name: 'a', tier: 99 }, { name: 'b', tier: 0 }]).map((t) => t.name)).toEqual(['b', 'a']);
  });

  it('RSI', () => {
    expect(calcRsi(30, 200)).toBe(1.5);
    expect(calcRsi(0, 200)).toBeNull();
  });

  it('心率：有實測用實測，沒有才估計', () => {
    expect(karvonenTarget({ hrMax: 200, rhr: 60, intensityPct: 70 })).toEqual({ bpm: 158, hrMax: 200, estimated: false });
    expect(karvonenTarget({ age: 14, rhr: 60, intensityPct: 70 })).toMatchObject({ hrMax: 206, estimated: true });
    expect(karvonenTarget({ rhr: 60, intensityPct: 70 })).toBeNull();
  });

  it('補水：每少 1 公斤補 1.25–1.5 公升', () => {
    expect(rehydrationLiters(60, 59)).toEqual({ lostKg: 1, liters: [1.25, 1.5] });
    expect(rehydrationLiters(60, 60.2).liters).toEqual([0, 0]);
  });

  it('增強式觸地上限', () => {
    expect(plyoContactLimit('beginner')).toEqual([80, 100]);
    expect(plyoContactLimit('advanced')).toEqual([120, 140]);
    expect(plyoContactLimit('unknown')).toEqual([80, 100]);
  });

  it('動作安全標籤', () => {
    expect(exerciseSafetyTags('上搏').map((t) => t.code)).toContain('no_spot');
    expect(exerciseSafetyTags('上搏').map((t) => t.code)).not.toContain('spot');
    expect(exerciseSafetyTags('前蹲舉').map((t) => t.code)).toEqual(['spot', 'spine']);
    expect(exerciseSafetyTags('背蹲').map((t) => t.code)).toContain('spot');
    expect(exerciseSafetyTags('箱上深蹲').map((t) => t.code)).toEqual(['spine']); // 先徒手做，不用護槓
    expect(exerciseSafetyTags('臥推').map((t) => t.code)).toEqual(['spot', 'spine_bench']);
    expect(exerciseSafetyTags('單手啞鈴臥推').map((t) => t.code)).not.toContain('spot');
    expect(exerciseSafetyTags('半蹲').map((t) => t.code)).toEqual(['spot', 'spine']);
    expect(exerciseSafetyTags('高腳杯深蹲').map((t) => t.code)).not.toContain('spot');
    expect(exerciseSafetyTags('踮腳半蹲推牆等長').map((t) => t.code)).not.toContain('spot');
    expect(exerciseSafetyTags('BOSU 深蹲').map((t) => t.code)).toContain('unstable');
    expect(exerciseSafetyTags('')).toEqual([]);
  });
});

import { NSCA_YOUTH_2009 } from '../core/cscsRules';

describe('NSCA 2009 青少年建議（對照原文）', () => {
  it('肌力三個程度的 %1RM 與次數', () => {
    expect(NSCA_YOUTH_2009.strength.map((r) => [r.pct, r.reps])).toEqual([['50–70%', '10–15'], ['60–80%', '8–12'], ['70–85%', '6–10']]);
    expect(NSCA_YOUTH_2009.general).toContain('5–10%');
  });
});
