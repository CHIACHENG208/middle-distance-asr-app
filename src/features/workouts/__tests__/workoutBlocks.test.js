import { describe, expect, it } from 'vitest';
import { compileV2WorkoutPayload, normalizeWorkoutToV2 } from '../../../domain/workouts/workoutAdapter';
import {
  buildGroupPrescriptionMatrix,
  buildGroupStrengthMatrix,
  formatV2WorkoutForLine,
} from '../../../domain/workouts/workoutFormatter';
import { createEmptyBlock, matchesTypeFilter, summarizeWorkoutPlan } from '../../../domain/workouts/workoutModel';
import { parseStrengthLines } from '../../../domain/workouts/workoutTextParser';
import { validateBackupPayload } from '../../../utils/storage';
import { ALL_DEFAULT_WORKOUTS } from '../../../data/defaultWorkouts';
import { DEFAULT_ATHLETES } from '../../../data/defaultAthletes';

describe('v4.6 積木式課表引擎 (workoutBlocks)', () => {
  it('舊 41 組課表可無損轉換為 v2 blocks[] 並彙算 PVL 與 PHV 預警', () => {
    const legacy = {
      id: 'j12',
      name: '足踝',
      structure: { sets: 4, reps: 15 },
      segments: [
        { label: 'Pogo', mode: 'PLYO', unitType: 'dist', unitVal: 15, exercises: ['Pogo', '單腳跳'] },
      ],
    };
    const v2 = normalizeWorkoutToV2(legacy);
    expect(v2.schemaVersion).toBe(2);
    expect(v2.blocks[0].type).toBe('plyo');
    const sum = summarizeWorkoutPlan(v2, { phvCapWu: 112 });
    expect(sum.plannedPvl).toBe(240);
    expect(sum.exceedsPhvCap).toBe(true);

    // 全部既有預設課表轉換均不拋錯且至少有 1 個 block
    for (const wk of ALL_DEFAULT_WORKOUTS) {
      const converted = normalizeWorkoutToV2(wk);
      expect(converted.schemaVersion).toBe(2);
      expect(converted.blocks.length).toBeGreaterThanOrEqual(1);
    }
  });

  it('貼上純文字自動解析動作名稱、百分比、組數與 1RM 綁定', () => {
    const rows = parseStrengthLines('半蹲 8(67%) 4組\n地雷管RDL 6/side 4組');
    expect(rows[0]).toMatchObject({
      name: '半蹲',
      sets: 4,
      repsValue: 8,
      loadValue: 67,
      refLift: 'squat',
    });
    expect(rows[1]).toMatchObject({ measureMode: 'per_side', refLift: 'deadlift' });
  });

  it('混搭跑步＋重訓＋核心課表可雙向編譯並通過備份檔驗證、產生全組對照矩陣與 LINE 輸出', () => {
    const runBlk = createEmptyBlock('run');
    const strBlk = {
      ...createEmptyBlock('strength'),
      items: parseStrengthLines('上搏 5(80%) 4組\n半蹲 8(70%) 4組'),
    };
    const cirBlk = createEmptyBlock('circuit');
    cirBlk.items[0].name = '棒式';

    const compiled = compileV2WorkoutPayload({
      id: 'custom-v2-1',
      code: 'C01',
      name: '速度＋爆發重訓複合課表',
      goal: 'contrast_pap',
      phases: ['SPP'],
      blocks: [runBlk, strBlk, cirBlk],
    });

    expect(compiled.segments).toHaveLength(3);
    expect(matchesTypeFilter(compiled, 'run')).toBe(true);
    expect(matchesTypeFilter(compiled, 'strength')).toBe(true);
    expect(matchesTypeFilter(compiled, 'plyo_tech')).toBe(false);

    const backupRes = validateBackupPayload({
      athletes: DEFAULT_ATHLETES,
      workouts: [compiled],
    });
    expect(backupRes.ok).toBe(true);

    const aths = [
      { ...DEFAULT_ATHLETES[0], id: 'a1', name: '選手甲', specialtyMetrics: { rmClean: 60, rmSquat: 100 } },
      { ...DEFAULT_ATHLETES[0], id: 'a2', name: '選手乙', specialtyMetrics: {} },
    ];
    const strMatrix = buildGroupStrengthMatrix(compiled, aths);
    expect(strMatrix.columns).toHaveLength(2);
    expect(strMatrix.rows[0].values).toEqual(['80% (47.5 kg)', '70% (70 kg)']);
    expect(strMatrix.rows[1].values[0]).not.toContain('NaN');

    const fullMatrix = buildGroupPrescriptionMatrix(compiled, aths);
    expect(fullMatrix.columns).toHaveLength(3);

    const lineText = formatV2WorkoutForLine(compiled, aths[0], { fatigued: true });
    expect(lineText).toContain('【#C01 速度＋爆發重訓複合課表】 — 選手甲');
    expect(lineText).toContain('47.5 kg');
  });
});
