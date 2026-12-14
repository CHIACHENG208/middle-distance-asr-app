import { describe, expect, it } from 'vitest';
import {
  HIGH_JUMP_APPROACH_DATA,
  HURDLE_110M_STANDARD,
  HURDLE_HEIGHTS,
  JUMP_FLY10_SPEED_TABLE,
  LONG_JUMP_APPROACH_MODELS,
} from '../../data/technicalConversionTables';
import {
  convertCmToInches,
  convertInchesToCm,
  estimateGaitFromAnthropometry,
  formatTechnicalMarkForLine,
  getHighJumpApproach,
  getHurdleHeightByLevel,
  getJumpPotentialFromMss,
  getJumpTierByFly10,
  getLongJumpApproachPlan,
  lookupHurdleSpacing,
} from '../technicalEngine';

describe('v3.2 技術訓練計算引擎 (technicalEngine)', () => {
  describe('1. 欄架高度換算與 96% / 94% / 98% 練習欄間距查表', () => {
    it('5 格欄高皆符合 2.54 cm/in 精確換算（修正第 2 格 83.8 與第 4 格 99.1）', () => {
      const expected = [
        [1, 30, 76.2],
        [2, 33, 83.8],
        [3, 36, 91.4],
        [4, 39, 99.1],
        [5, 42, 106.7],
      ];
      expect(HURDLE_HEIGHTS).toHaveLength(5);
      for (const [level, inches, cm] of expected) {
        const h = getHurdleHeightByLevel(level);
        expect(h.inches).toBe(inches);
        expect(h.cm).toBe(cm);
        expect(convertInchesToCm(inches)).toBe(cm);
      }
      expect(convertCmToInches(91.44)).toBe(36);
      expect(HURDLE_110M_STANDARD.meters).toBe(9.14);
    });

    it('96% 與 94% 比賽速度欄間距 O(1) 查詢精確對齊原表數值', () => {
      const r96 = lookupHurdleSpacing({ speedPct: 96, stridePattern: 13, practiceSteps: 9 });
      expect(r96.available).toBe(true);
      expect(r96.meters).toBe(24.13);

      const r96Full = lookupHurdleSpacing({ speedPct: 96, stridePattern: 17, practiceSteps: 17 });
      expect(r96Full.available).toBe(true);
      expect(r96Full.meters).toBe(33.6);

      const r94 = lookupHurdleSpacing({ speedPct: 94, stridePattern: 15, practiceSteps: 13 });
      expect(r94.available).toBe(true);
      expect(r94.meters).toBe(28.89);

      const r94End = lookupHurdleSpacing({ speedPct: 94, stridePattern: 17, practiceSteps: 16 });
      expect(r94End.available).toBe(true);
      expect(r94End.meters).toBe(31.13);
    });

    it('98% 空白缺漏表回傳 pendingData: true，且步數超過模式時防呆回傳 unavailable', () => {
      const r98 = lookupHurdleSpacing({ speedPct: 98, stridePattern: 15, practiceSteps: 13 });
      expect(r98.available).toBe(false);
      expect(r98.pendingData).toBe(true);
      expect(r98.meters).toBeNull();

      const invalidStep = lookupHurdleSpacing({ speedPct: 96, stridePattern: 13, practiceSteps: 15 });
      expect(invalidStep.available).toBe(false);
      expect(invalidStep.pendingData).toBe(false);
      expect(invalidStep.meters).toBeNull();
    });
  });

  describe('2. 跳高 4/6/8/10 步弧線助跑計算', () => {
    it('精確查詢 8 步 1.90m 男子與女子起跳中線偏移', () => {
      const men = getHighJumpApproach(8, 1.9, 'men');
      expect(men.bracket).toBe('1.86-1.95');
      expect(men.radius).toBe(5.4);
      expect(men.out).toBe(3.4);
      expect(men.back).toBe(13.72);
      expect(men.takeoffOffset).toBe(0.85);
      expect(men.isClamped).toBe(false);

      const women = getHighJumpApproach(8, 1.9, 'female');
      expect(women.gender).toBe('women');
      expect(women.takeoffOffset).toBe(0.65);
    });

    it('驗證 10 步 1.96–2.05m 已套用原始 Excel 精確修正值 out = 3.8', () => {
      const res = getHighJumpApproach(10, 2.0, 'men');
      expect(res.bracket).toBe('1.96-2.05');
      expect(res.radius).toBe(5.8);
      expect(res.out).toBe(3.8);
      expect(res.back).toBe(18.37);
    });

    it('支援 4/6/8/10 步並對超出 1.56–2.35m 邊界之目標高度安全夾限', () => {
      for (const s of [4, 6, 8, 10]) {
        expect(HIGH_JUMP_APPROACH_DATA.bySteps[s]).toHaveLength(8);
      }
      const low = getHighJumpApproach(6, 1.4, 'women');
      expect(low.isClamped).toBe(true);
      expect(low.bracket).toBe('1.56-1.65');
      expect(low.back).toBe(8.77);

      const high = getHighJumpApproach(10, 2.42, 'men');
      expect(high.isClamped).toBe(true);
      expect(high.bracket).toBe('2.26-2.35');
      expect(high.radius).toBe(6.1);
      expect(high.back).toBe(19.32);
    });
  });

  describe('3. 跳遠／三級跳 18 步模型、Fly 10m 與身高腿長步態推估', () => {
    it('所有 10 組模型皆具 18 步，且 8.20–8.34m 逐歩加總精確得 MARK=29.67m / Full=38.83m / CHECK=9.16m', () => {
      expect(LONG_JUMP_APPROACH_MODELS).toHaveLength(10);
      for (const model of LONG_JUMP_APPROACH_MODELS) {
        expect(model.strideLengths).toHaveLength(18);
      }

      const topPlan = getLongJumpApproachPlan(8.25);
      expect(topPlan.bracket).toBe('8.20-8.34');
      expect(topPlan.exactMatch).toBe(true);
      expect(topPlan.markDistanceFromStart).toBe(29.67);
      expect(topPlan.fullDistance).toBe(38.83);
      expect(topPlan.coachesCheckFromBoard).toBe(9.16);
      expect(topPlan.steps[13].isMark).toBe(true);
      expect(topPlan.steps[17].isTakeOff).toBe(true);
    });

    it('正確偵測級距缺口 (7.00m) 與低於 5.64m 青少年縮步提示', () => {
      const gap = getLongJumpApproachPlan(7.0);
      expect(gap.exactMatch).toBe(false);
      expect(gap.isInGap).toBe(true);
      expect(gap.steps).toHaveLength(18);

      const junior = getLongJumpApproachPlan(4.9);
      expect(junior.isBelowMin).toBe(true);
      expect(junior.bracket).toBe('5.64-6.09');
    });

    it('Fly 10m 12 級距反查與既有 MSS 串接推估準確無誤', () => {
      expect(JUMP_FLY10_SPEED_TABLE).toHaveLength(12);
      const t = getJumpTierByFly10(1.01);
      expect(t.ljMin).toBe(7.0);
      expect(t.ljMax).toBe(7.14);
      expect(t.velocity).toBe(9.9);

      const tFast = getJumpTierByFly10(0.95);
      expect(tFast.ljMin).toBe(7.45);
      expect(tFast.ljMax).toBe(7.59);

      // MSS = 9.09 m/s => Fly 10 = 1.10s => 6.10-6.39m 潛力；若實測僅 5.40m 應提示起跳轉換落差
      const pot = getJumpPotentialFromMss(9.09, 5.4);
      expect(pot.estFly10).toBe(1.1);
      expect(pot.tier.ljMin).toBe(6.1);
      expect(pot.gapMeters).toBeGreaterThan(0.5);
      expect(pot.diagnosticNote).toContain('落後');
    });

    it('身高腿長 L0 = 0.527 × H 與極速步頻步長模型對齊 186cm 基準', () => {
      const g = estimateGaitFromAnthropometry({
        heightCm: 186,
        fly10Sec: 0.94,
        contactTimeSec: 0.087,
        airTimeSec: 0.12,
      });
      expect(g.legLengthM).toBe(0.98);
      expect(g.maxVelocity).toBe(10.64);
      expect(g.maxStepFreq).toBe(4.83);
      expect(g.maxStrideM).toBe(2.2);
      expect(g.strideToLegRatio).toBe(2.24);
    });

    it('LINE 場邊丈量表格式化輸出完整且不含禁止詞彙', () => {
      const text = formatTechnicalMarkForLine({
        title: '跳高弧線助跑丈量',
        athleteName: '測試選手',
        lines: ['助跑步數：8 步', '弧線半徑：9.0 m'],
      });
      expect(text).toContain('明德田徑');
      expect(text).toContain('測試選手');
      expect(text).not.toContain('叮嚀');
    });
  });
});
