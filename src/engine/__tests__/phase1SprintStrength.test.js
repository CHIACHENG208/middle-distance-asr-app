import { describe, expect, it } from 'vitest';
import {
  computeCmj3Avg,
  computeNoiseStats,
  convertToFat,
  evaluateChangeAgainstNoise,
  validateMyJumpEquipment,
} from '../core/noiseGate';
import {
  calc400mFirst200Target,
  calcSprintProfile,
  calcSprintTargetTime,
  evaluateRepVelocityLoss,
} from '../disciplines/sprint';
import {
  calcWathenE1rm,
  evaluateYouthRelativeStrength,
  isOlympicLift,
} from '../disciplines/strength';

describe('Phase 1：器材雜訊閘門、短跑計時校準與肌力 Wathen e1RM 驗算', () => {
  it('1. My Jump 精度閘門強制要求 >=240fps、硬地、非 ai_60hz', () => {
    expect(validateMyJumpEquipment({ fps: 240, surface: 'hard', mode: 'manual_240' }).valid).toBe(true);
    expect(validateMyJumpEquipment({ fps: 120, surface: 'hard', mode: 'manual_240' }).valid).toBe(false);
    expect(validateMyJumpEquipment({ fps: 240, surface: 'sand', mode: 'manual_240' }).valid).toBe(false);
    expect(validateMyJumpEquipment({ fps: 240, surface: 'hard', mode: 'ai_60hz' }).valid).toBe(false);

    const cmjOk = computeCmj3Avg([0.42, 0.43, 0.425], { fps: 240, surface: 'hard', mode: 'manual_240' });
    expect(cmjOk.valid).toBe(true);
    expect(cmjOk.avg).toBeCloseTo(0.425, 3);
    expect(computeCmj3Avg([0.42, 0.43]).valid).toBe(false);
  });

  it('2. 手計轉電計 convertToFat：10-20m 封鎖、30m 飛躍不加 0.24、靜止 100m 進位+0.24、400m +0.14', () => {
    expect(convertToFat({ rawSec: 1.85, distanceM: 10, startType: 'STATIC', timingSource: 'HAND_RAW' }).blocked).toBe(true);
    expect(convertToFat({ rawSec: 2.85, distanceM: 20, startType: 'FLY', timingSource: 'HAND_RAW' }).blocked).toBe(true);

    const fly30 = convertToFat({ rawSec: 3.25, distanceM: 30, startType: 'FLY', timingSource: 'HAND_RAW' });
    expect(fly30.valid).toBe(true);
    expect(fly30.fatSec).toBe(3.25);
    expect(fly30.appliedOffset).toBe(0);
    expect(fly30.mdc95Pct).toBe(5.2);

    // 靜止 100m：11.41 進位至 11.5 後 +0.24 = 11.74
    const s100 = convertToFat({ rawSec: 11.41, distanceM: 100, startType: 'STATIC', timingSource: 'HAND_RAW' });
    expect(s100.fatSec).toBe(11.74);

    // 靜止 400m：51.23 進位至 51.3 後 +0.14 = 51.44
    const s400 = convertToFat({ rawSec: 51.23, distanceM: 400, startType: 'STATIC', timingSource: 'HAND_RAW' });
    expect(s400.fatSec).toBe(51.44);
  });

  it('3. 短跑三維輪廓、400m 前 200m 配速與 VL_rep 停課紅線', () => {
    const prof = calcSprintProfile({
      fly30Sec: 3.15,
      t30Sec: 4.15,
      t100Sec: 11.2,
      t200Sec: 22.8,
      t400Sec: 51.5,
      timingSource: 'FAT',
    });
    expect(prof.mss).toBeCloseTo(30 / 3.15, 2);
    expect(prof.ai30).toBeCloseTo(3.15 / 4.15, 2);
    expect(prof.ser200_100).toBeCloseTo(22.8 / 11.2, 2);

    const first200 = calc400mFirst200Target(22.8);
    expect(first200.fastSec).toBeCloseTo(22.8 / 0.945, 2);
    expect(first200.conservativeSec).toBeCloseTo(22.8 / 0.93, 2);
    expect(calcSprintTargetTime(11.5, 95)).toBeCloseTo(11.5 / 0.95, 2);

    // 電計極速 >= 3.0% 停課
    expect(
      evaluateRepVelocityLoss({ bestSec: 3.1, repSec: 3.2, zoneType: 'max_v', timingSource: 'FAT' }).shouldStop
    ).toBe(true);
    // 手計 <= 30m 單趟 3.6% 僅黃燈提醒，連兩趟 >= 3.5% 或 CMJ 跌 >= 10% 才停課
    expect(
      evaluateRepVelocityLoss({
        bestSec: 3.1,
        repSec: 3.22,
        zoneType: 'max_v',
        timingSource: 'HAND_RAW',
        distanceM: 30,
      }).shouldStop
    ).toBe(false);
    expect(
      evaluateRepVelocityLoss({
        bestSec: 3.1,
        repSec: 3.22,
        prevRepSec: 3.23,
        zoneType: 'max_v',
        timingSource: 'HAND_RAW',
        distanceM: 30,
      }).shouldStop
    ).toBe(true);
  });

  it('4. Wathen e1RM (r_eff <= 10 閘門)、奧舉封鎖與青少年相對肌力 1.5xBW 閘門', () => {
    expect(isOlympicLift('Power Clean 上搏')).toBe(true);
    expect(calcWathenE1rm({ weightKg: 70, reps: 5, liftType: '上搏' }).blocked).toBe(true);
    expect(calcWathenE1rm({ weightKg: 80, reps: 9, rir: 2, liftType: 'squat' }).blocked).toBe(true);

    const sq = calcWathenE1rm({ weightKg: 100, reps: 5, rir: 1, liftType: 'squat' });
    expect(sq.valid).toBe(true);
    expect(sq.rEff).toBe(6);
    expect(sq.e1rmKg).toBeCloseTo(10000 / (48.8 + 53.8 * Math.exp(-0.075 * 6)), 1);

    const dl = calcWathenE1rm({ weightKg: 120, reps: 4, rir: 0, liftType: 'deadlift' });
    expect(dl.valid).toBe(true);
    expect(dl.warning).toContain('偏保守');

    expect(evaluateYouthRelativeStrength({ e1rmKg: 96, bodyWeightKg: 60, age: 16 }).canUnlockHighDropJump).toBe(true);
    expect(evaluateYouthRelativeStrength({ e1rmKg: 75, bodyWeightKg: 60, age: 15 }).canUnlockHighDropJump).toBe(false);

    const stats = computeNoiseStats([0.4, 0.41, 0.42]);
    expect(stats.cvPct).toBeGreaterThan(0);
    expect(evaluateChangeAgainstNoise({ current: 0.45, baseline: 0.4, mdc95: 0.02, cvPct: 2 }).isRealChange).toBe(true);
  });
});
