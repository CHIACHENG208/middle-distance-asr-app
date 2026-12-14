import { describe, expect, it } from 'vitest';
import {
  calcBoscoPower,
  calcDalleauLegStiffness,
  calcDropJumpRsi,
  calcEur,
  calcHighJumpEfficiency,
  calcJumpHeightFromFlight,
  calcLongJumpEfficiency,
  calcLsiAndDirectionalAsym,
  calcRjt10_5,
  calcRsiModBishop,
  calcTripleJumpEfficiency,
  calcVerticalFV,
} from '../disciplines/jumps';
import { getDiscipline } from '../disciplines/registry';

describe('Phase 2：My Jump 爆發力與跳部專項演算法驗算', () => {
  it('1. Samozino 垂直 F-V Cardano 封閉解正負號、SJ 鎖定與未滿 15 歲暫緩規範', () => {
    expect(calcJumpHeightFromFlight(0.6)).toBeCloseTo(1.22625 * 0.36, 4);

    // 鎖定 SJ、拒絕 CMJ
    expect(
      calcVerticalFV({
        bodyWeightKg: 65,
        legLengthM: 0.96,
        startHeightM: 0.56,
        protocol: 'CMJ',
        age: 17,
        loads: [
          { extMassKg: 0, jumpHeightM: 0.4 },
          { extMassKg: 30, jumpHeightM: 0.25 },
        ],
      }).blocked
    ).toBe(true);

    // 未滿 15 歲暫緩負重測驗
    expect(
      calcVerticalFV({
        bodyWeightKg: 52,
        legLengthM: 0.9,
        startHeightM: 0.54,
        protocol: 'SJ',
        age: 14,
        loads: [
          { extMassKg: 0, jumpHeightM: 0.35 },
          { extMassKg: 20, jumpHeightM: 0.22 },
        ],
      }).deferredForAge
    ).toBe(true);

    // 高中生兩點法 0% & +45% BW
    const fv = calcVerticalFV({
      bodyWeightKg: 65,
      legLengthM: 0.96,
      startHeightM: 0.56,
      protocol: 'SJ',
      age: 17,
      loads: [
        { extMassKg: 0, jumpHeightM: 0.42 },
        { extMassKg: 30, jumpHeightM: 0.25 },
      ],
    });
    expect(fv.valid).toBe(true);
    expect(fv.sfv).toBeLessThan(0);
    expect(fv.sfvOpt).toBeLessThan(0);
    expect(fv.fvPctOpt).toBeGreaterThan(40);
    expect(fv.fvPctOpt).toBeLessThan(180);
  });

  it('2. DJ RSI 最佳箱高 (ODH)、10/5 RJT 捨棄第 0 跳與 Bishop RSImod 校正', () => {
    const dj = calcDropJumpRsi([
      { boxHeightCm: 20, jumpHeightM: 0.36, gctSec: 0.19 },
      { boxHeightCm: 30, jumpHeightM: 0.41, gctSec: 0.19 },
      { boxHeightCm: 40, jumpHeightM: 0.37, gctSec: 0.21 }, // 升箱下跌觸發離心超載紅燈
    ]);
    expect(dj.odhCm).toBe(30);
    expect(dj.eccentricOverloadAlert).toBe(true);
    expect(dj.overloadAtCm).toBe(40);

    // 10/5 RJT：捨棄第 0 跳、濾除 GCT > 0.250s
    const rjt = calcRjt10_5(
      [
        { jumpHeightM: 0.55, gctSec: 0.15 }, // 第 0 跳，必捨棄
        { jumpHeightM: 0.38, gctSec: 0.18 },
        { jumpHeightM: 0.39, gctSec: 0.19 },
        { jumpHeightM: 0.4, gctSec: 0.2 },
        { jumpHeightM: 0.37, gctSec: 0.18 },
        { jumpHeightM: 0.36, gctSec: 0.19 },
        { jumpHeightM: 0.42, gctSec: 0.27 }, // GCT > 0.250s 濾除
      ],
      1.8
    );
    expect(rjt.valid).toBe(true);
    expect(rjt.rjtRsi).toBeGreaterThan(1.95);
    expect(rjt.isRealChange).toBe(true); // 差值 >= 0.14

    // 少於 5 跳回傳 null
    expect(calcRjt10_5([{ jumpHeightM: 0.4, gctSec: 0.18 }, { jumpHeightM: 0.38, gctSec: 0.18 }]).rjtRsi).toBeNull();

    // Bishop RSImod 校正
    const rmod = calcRsiModBishop({ jumpHeightM: 0.42, rawTttSec: 0.72 });
    expect(rmod.tttCorr).toBeCloseTo(0.8947 * 0.72 + 0.1507, 4);
    expect(rmod.rsiMod).toBeCloseTo(0.42 / rmod.tttCorr, 2);

    // Dalleau 剛性 & Bosco 功率 & EUR 禁止亮紅燈
    expect(calcDalleauLegStiffness({ bodyWeightKg: 60, flightSec: 0.52, contactSec: 0.18 })).toBeGreaterThan(10000);
    expect(calcBoscoPower({ flightTimes: Array(15).fill(0.55), totalTestSec: 15 })).toBeGreaterThan(20);
    expect(calcEur({ cmjHeightM: 0.44, sjHeightM: 0.39 }).canTriggerAlert).toBe(false);
  });

  it('3. LSI 方向性不對稱 Bishop 閘門與跳遠／三級跳／跳高轉換效率', () => {
    const lsiOk = calcLsiAndDirectionalAsym({
      tolTrials: [0.3, 0.305, 0.298],
      swlTrials: [0.28, 0.282, 0.279],
      metricType: 'height',
      isJumpsAthlete: true,
    });
    expect(lsiOk.valid).toBe(true);
    expect(lsiOk.asymDirPct).toBeGreaterThan(5);
    expect(lsiOk.status).toBe('green'); // 跳部容許起跳腳 +5% 至 +10% 優勢

    const lsiGct = calcLsiAndDirectionalAsym({
      tolTrials: [0.18, 0.182, 0.179],
      swlTrials: [0.22, 0.221, 0.219],
      metricType: 'gct',
    });
    expect(lsiGct.canTriggerRedAlert).toBe(false);

    // 男子跳遠 TES_LJ < 0.95 技術紅燈；女子不套用男子回歸
    const ljMale = calcLongJumpEfficiency({ distanceM: 6.1, t11_1Sec: 1.05, mss: 9.8, sex: 'male', fps: 240 });
    expect(ljMale.tesLj).toBeLessThan(0.95);
    expect(ljMale.techRedFlag).toBe(true);
    const ljFemale = calcLongJumpEfficiency({ distanceM: 5.5, t11_1Sec: 1.18, mss: 8.8, sex: 'female', fps: 240 });
    expect(ljFemale.predMaleM).toBeNull();
    expect(ljFemale.tesLj).toBeNull();
    expect(ljFemale.eLj).toBeGreaterThan(0.6);

    // 三級跳第二跳 < 28% 紅旗
    const tj = calcTripleJumpEfficiency({ hopM: 5.2, stepM: 3.4, jumpM: 4.9, v10: 8.6 });
    expect(tj.stepCollapseRedFlag).toBe(true);
    expect(tj.predM).toBeCloseTo(1.822 * 8.6 - 1.952, 2);

    // 跳高助跑增益 <= 0% 制動失誤紅旗
    const hj = calcHighJumpEfficiency({ barHeightM: 1.8, bodyHeightM: 1.75, cmjM: 0.45, approachJumpM: 0.44 });
    expect(hj.brakingRedFlag).toBe(true);

    // Registry 註冊表檢查
    expect(getDiscipline('jumps').id).toBe('jumps');
    expect(getDiscipline('strength').id).toBe('strength');
  });
});
