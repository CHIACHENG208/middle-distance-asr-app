import { describe, expect, it } from 'vitest';
import {
  calcDailyPvl,
  calcEwmaTrack,
  calcSessionSrpe,
  calcSprintExternalLoad,
  computeThreeTrackEwma,
} from '../core/ewmaLoad';
import {
  calcGrowthVelocity,
  calcHooperAndDivergence,
  calcMooreMaturityOffset,
  evaluateLocalRedFlags,
} from '../core/youthSafety';
import { orchestrateReadiness } from '../core/readinessOrchestrator';

describe('Phase 3：三軌獨立 EWMA、青少年 PHV 保護與五大局部紅旗覆寫驗算', () => {
  it('1. 三軌 EWMA (7d/28d)、PVL 成熟度上限、短跑 SEL/HSSD_90 去適應與 48h 連課紅燈', () => {
    const ewma = calcEwmaTrack([100, 110, 120, 100, 130, 140, 150, 260, 280, 300, 310, 320, 330, 340]);
    expect(ewma.acute).toBeGreaterThan(ewma.chronic);
    expect(ewma.weeklyRampAlert).toBe(true);

    const srpe = calcSessionSrpe(
      [
        { rpe: 6, durationMin: 30 },
        { rpe: 8, durationMin: 20 },
      ],
      { weeksInProgram: 3 }
    );
    expect(srpe.srpeLoad).toBe(340);
    expect(srpe.noviceCalibration).toBe(true);

    // Pre-PHV 上限 90 WU；3 趟全程三級跳 (3*3*4 = 36) + 高強度跳躍
    const pvlPre = calcDailyPvl(
      [
        { sets: 5, contacts: 3, weightFactor: 4.0 }, // 60 WU
        { sets: 4, contacts: 5, weightFactor: 2.0 }, // 40 WU -> total 100 > 90
      ],
      { maturityStage: 'pre' }
    );
    expect(pvlPre.dailyPvl).toBe(100);
    expect(pvlPre.exceedsDailyCap).toBe(true);
    expect(pvlPre.status).toBe('red');

    // 短跑 SEL 權重計算 + 10-14 天無 95% 去適應黃燈 + 48h 連 2 堂極速紅燈
    const selDetrain = calcSprintExternalLoad({ d60_79: 200, d80_89: 100, d90_94: 60, d95Plus: 0, daysSinceLast95: 12 });
    expect(selDetrain.sel).toBeCloseTo(200 * 0.25 + 100 * 0.6 + 60 * 1.0, 1);
    expect(selDetrain.detrainingAlert).toBe(true);
    expect(selDetrain.status).toBe('amber');

    const selRed = calcSprintExternalLoad({ d95Plus: 120, maxVSessionsLast48h: 2 });
    expect(selRed.doubleMaxV48h).toBe(true);
    expect(selRed.status).toBe('red');

    const threeTrack = computeThreeTrackEwma([
      { date: '2026-12-01', srpeLoad: 320, plyoPvl: 80, sprintSel: 140, sprintHssd90: 120 },
      { date: '2026-12-02', srpeLoad: 420, plyoPvl: 110, sprintSel: 190, sprintHssd90: 160 },
    ]);
    expect(threeTrack.daysCount).toBe(2);
    expect(threeTrack.srpe.acute).toBeGreaterThan(300);
  });

  it('2. 青少年生長速率 GV >= 7.2 降量 0.75x、Moore MO 與骨骼紅旗覆寫 85 分準備度', () => {
    const gv = calcGrowthVelocity({ prevHeightCm: 162, currHeightCm: 164.2, daysBetween: 90, sex: 'male' });
    expect(gv.gvCmPerYr).toBeGreaterThan(7.2);
    expect(gv.isHighGrowth).toBe(true);
    expect(gv.plyoCapMultiplier).toBe(0.75);

    const mo = calcMooreMaturityOffset({ ageYears: 14, heightCm: 166, sex: 'male' });
    expect(mo.valid).toBe(true);
    expect(mo.stage).toBe('circa');
    expect(mo.plyoCapMultiplier).toBe(0.75);

    // 準備度高達 85 分，但脛骨單點壓痛 <5cm 必須強制覆寫為 STOP_IMPACT_AND_REFER
    const orch = orchestrateReadiness({
      baseReadinessScore: 85,
      redflags: { focalBoneTendernessLt5cm: true },
      growth: { prevHeightCm: 162, currHeightCm: 164.2, daysBetween: 90, sex: 'male' },
    });
    expect(orch.isHardOverride).toBe(true);
    expect(orch.triageLevel).toBe('red');
    expect(orch.overrideAction).toBe('STOP_IMPACT_AND_REFER');
    expect(orch.recommendedVolumeMultiplier).toBe(0);
    expect(orch.plyoCapMultiplier).toBe(0.75);
    expect(orch.reasons.join(' ')).toContain('非醫療診斷');
  });

  it('3. Hooper 睡眠方向反轉與主客觀背離矩陣 + CMJ/RJT 疲勞切 Low-CNS', () => {
    // 正向睡眠 2/7（極差）反轉為負向 6/7
    const divPsych = calcHooperAndDivergence({
      sleepPos: 2,
      fatigue: 5,
      doms: 3,
      stress: 5,
      cmjDropPct: 1.0,
    });
    expect(divPsych.sleepNeg).toBe(6);
    expect(divPsych.total).toBe(19);
    expect(divPsych.matrixCode).toBe('psych_or_sleep_stress');

    // 主觀良好 (total=8) 但 CMJ 跌 6% -> 潛在神經疲勞背離
    const divMasked = calcHooperAndDivergence({
      sleepPos: 6,
      fatigue: 2,
      doms: 2,
      stress: 2,
      cmjDropPct: 6.2,
    });
    expect(divMasked.matrixCode).toBe('masked_cns_fatigue');

    // CMJ 跌 6% 觸發 SWITCH_LOW_CNS
    const orchCns = orchestrateReadiness({
      baseReadinessScore: 78,
      cmjDropPct: 6.2,
      hooperInput: { sleepPos: 6, fatigue: 2, doms: 2, stress: 2 },
    });
    expect(orchCns.triageLevel).toBe('red');
    expect(orchCns.overrideAction).toBe('SWITCH_LOW_CNS');
    expect(evaluateLocalRedFlags({}).triageLevel).toBe('green');
  });
});
