import { describe, expect, it } from 'vitest';
import {
  buildRmLoadTable,
  calcPlatePerSide,
  estimateOneRm,
  extractAthleteBenchmarks,
  resolveStrengthLoadLabel,
  roundToPlate,
} from '../../../domain/workouts/rmTableModel';

describe('v4.6 1RM 與次數換算表 (rmTableModel)', () => {
  it('50kg × 5 下以 Wathen 公式正確估算且可進位至 2.5kg 槓片與單邊掛片', () => {
    const res = estimateOneRm({ weightKg: 50, reps: 5 });
    expect(res.valid).toBe(true);
    expect(res.wathen).toBeCloseTo(58.3, 0);
    expect(res.confidence).toBe('high');

    expect(roundToPlate(48.1, 2.5)).toBe(47.5);
    expect(calcPlatePerSide(60, 20)).toBe('單邊 20 kg');

    const tbl = buildRmLoadTable(60, 2.5, 20);
    const row80 = tbl.find((r) => r.pct === 80);
    expect(row80.plateKg).toBe(47.5);
    expect(row80.perSideText).toBe('單邊 13.75 kg');
  });

  it('超過 10 下或奧舉超過 3 下觸發青少年安全封鎖', () => {
    expect(estimateOneRm({ weightKg: 40, reps: 12 }).valid).toBe(false);
    const oly = estimateOneRm({ weightKg: 40, reps: 5, isOlympicLift: true });
    expect(oly.valid).toBe(false);
    expect(oly.blockedOlympic).toBe(true);
  });

  it('未建檔 1RM 時平滑顯示近似 RM 而不回傳 NaN，並向下相容既有 rmSquat / rmClean 欄位', () => {
    const fallbackLabel = resolveStrengthLoadLabel(
      { loadMode: 'pct_1rm', loadValue: 80, refLift: 'squat' },
      {}
    );
    expect(fallbackLabel).toContain('80%');
    expect(fallbackLabel).not.toContain('NaN');

    const legacyAth = { specialtyMetrics: { rmSquat: 100, rmClean: 60 } };
    expect(extractAthleteBenchmarks(legacyAth)).toMatchObject({ squat: 100, powerClean: 60 });
    expect(
      resolveStrengthLoadLabel({ loadMode: 'pct_1rm', loadValue: 80, refLift: 'squat' }, legacyAth)
    ).toBe('80% (80 kg)');
  });
});
