import { describe, expect, it } from 'vitest';
import { calculateSegment, calculateWorkoutPrescription } from '../paceCalculator';
import { computeAthleteMetrics } from '../physiology';
import { workoutLoadTags } from '../core/tissueRules';
import { compileV2WorkoutPayload, normalizeWorkoutToV2 } from '../../features/workouts/workoutAdapter';
import {
  buildGroupPrescriptionMatrix,
  formatV2WorkoutForLine,
  listMissingPb,
} from '../../features/workouts/workoutFormatter';

const ath = (over = {}) => ({
  id: 'a',
  name: '虛構選手',
  groupId: 'distance',
  mainEvent: '800m',
  personalBests: [{ event: '800m', mark: '2:20' }],
  ...over,
});
const run = (over = {}) => ({
  id: 'b1', type: 'run', title: '主課', runMode: 'standard', distanceM: 400, sets: 1, reps: 4,
  repRestSec: 120, setRestSec: 0, intensityMode: 'PB_800m', lowPct: 90, highPct: 90, ...over,
});
const target = (athlete, block = {}) => {
  const b = run(block);
  return calculateSegment(
    computeAthleteMetrics(athlete),
    { mode: b.intensityMode, lowPct: b.lowPct / 100, highPct: b.highPct / 100, unitType: 'dist', unitVal: b.distanceM },
    athlete
  );
};

describe('PB 百分比強度', () => {
  it('百分比是速度：800m PB 2:20 的 90% 跑 400m 是 77.8 秒，不需要 MAS 測驗', () => {
    const seg = target(ath());
    expect(seg.repTarget).toBe('1:17.8');
    expect(seg.formulaText).toBe('90% 800m PB');
    expect(seg.pctMasText).toBe('PB 2:20.00');
  });

  it('區間：較高百分比較快', () => {
    expect(target(ath(), { lowPct: 85, highPct: 100 }).repTarget).toBe('1:10.0–1:22.4');
  });

  it('各自主項：每人用自己的項目換算', () => {
    const sprinter = ath({ groupId: 'sprint', mainEvent: '100公尺', personalBests: [{ event: '100m', mark: '12.00' }] });
    expect(target(ath(), { intensityMode: 'PB_MAIN' }).formulaText).toBe('90% 800m PB');
    const seg = target(sprinter, { intensityMode: 'PB_MAIN', distanceM: 100 });
    expect(seg.formulaText).toBe('90% 100m PB');
    expect(seg.repTarget).toBe('13.3s');
    expect(target(ath({ mainEvent: '跳遠' }), { intensityMode: 'PB_MAIN' }).pendingReason).toContain('不是平地徑賽');
    expect(target(ath({ mainEvent: '110mH' }), { intensityMode: 'PB_MAIN' }).isPendingBaseline).toBe(true);
  });

  it('沒有 PB 或格式有誤時說明原因，不推估', () => {
    expect(target(ath({ personalBests: [] })).repTarget).toBe('缺 800m PB');
    expect(target(ath({ personalBests: [{ event: '800m', mark: '2.20' }] })).repTarget).toContain('格式有誤');
    expect(target(ath({ personalBests: [{ event: '800m', mark: '-' }] })).repTarget).toBe('缺 800m PB');
  });

  it('同項有多筆時用最快的；沒有 PB 才用短跑參考成績', () => {
    const two = ath({ personalBests: [{ event: '800m', mark: '2:30' }, { event: '800m', mark: '2:20' }] });
    expect(target(two).repTarget).toBe('1:17.8');
    const ref = ath({ groupId: 'sprint', personalBests: [], specialtyMetrics: { pb200: '25.00' } });
    expect(target(ref, { intensityMode: 'PB_200m', distanceM: 100, lowPct: 100, highPct: 100 }).repTarget).toBe('12.5s');
  });

  it('存檔再讀回後模式不變；LINE 文字與全組對照表都有目標', () => {
    const saved = compileV2WorkoutPayload({ id: 'w', name: '測試課', blocks: [run()] });
    expect(saved.segments[0].mode).toBe('PB_800m');
    const legacy = normalizeWorkoutToV2({ ...saved, schemaVersion: 1, blocks: undefined });
    expect(legacy.blocks[0].intensityMode).toBe('PB_800m');
    expect(calculateWorkoutPrescription(ath(), saved).segments[0].repTarget).toBe('1:17.8');

    const noPb = ath({ id: 'b', name: '沒有成績', personalBests: [] });
    expect(formatV2WorkoutForLine(saved, ath())).toContain('@ 90–90% 800m PB → 目標 1:17.8');
    expect(formatV2WorkoutForLine(saved, noPb)).toContain('→ 缺 800m PB');
    expect(buildGroupPrescriptionMatrix(saved, [ath(), noPb]).rows.map((r) => r.values[0])).toEqual(['1:17.8', '缺 800m PB']);
    expect(listMissingPb(saved, [ath(), noPb])).toEqual([{ id: 'b', name: '沒有成績', reason: '缺 800m PB' }]);
  });

  it('100m／200m PB 九成以上視為高速衝刺，沿用腿後肌保護規則', () => {
    const tags = (mode, highPct) => workoutLoadTags({ segments: [{ mode, lowPct: 0.8, highPct }] }).has('max_sprint');
    expect(tags('PB_100m', 0.95)).toBe(true);
    expect(tags('PB_100m', 0.8)).toBe(false);
    expect(tags('PB_1500m', 1)).toBe(false);
    const hurt = ath({
      groupId: 'sprint', mainEvent: '100m', personalBests: [{ event: '100m', mark: '12.00' }],
      injuryStatus: [{ part: '腿後肌', level: 'pain' }],
    });
    const workout = (mode) => ({ id: 'w', segments: [{ mode, lowPct: 0.95, highPct: 0.95, unitType: 'dist', unitVal: 60 }] });
    const tissue = calculateWorkoutPrescription(hurt, workout('PB_MAIN')).tissue;
    expect(tissue.workoutBlocked).toBe(true);
    expect(tissue).toEqual(calculateWorkoutPrescription(hurt, workout('MSS')).tissue);
  });
});
