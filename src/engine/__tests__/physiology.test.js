import { describe, expect, it } from 'vitest';
import {
  calcMas,
  calcMss,
  computeAthleteMetrics,
  fmtPaceKm,
  fmtTime,
  parseTimeToSec,
} from '../physiology';
import { fatigueAdjustReps } from '../core/fatigueReduction';
import { calculateWorkoutPrescription, filterWorkouts } from '../paceCalculator';
import { DEFAULT_ATHLETES } from '../../data/defaultAthletes';
import { DEFAULT_WORKOUTS } from '../../data/defaultWorkouts';
import { formatWorkoutForLine } from '../../utils/clipboardFormatter';
import { validateBackupPayload } from '../../utils/storage';

// 速度型 vs 耐力型基準數學回歸測試用標準模型
const SPEED_BENCHMARK = {
  id: 'bench-speed-800',
  name: '速度型基準',
  mainEvent: '800m',
  profileOverride: 'auto',
  masMethod: '6min',
  masValue: 1960,
  mssMethod: '30m_fly',
  mssValue: 3.2,
  handTimedAdjust: false,
  target800Sec: 112.0,
  target1500Sec: 244.0,
};

const ENDUR_BENCHMARK = {
  id: 'bench-endur-1500',
  name: '耐力型基準',
  mainEvent: '1500m',
  profileOverride: 'auto',
  masMethod: '3000m',
  masValue: 525.0,
  mssMethod: '30m_fly',
  mssValue: 3.6,
  handTimedAdjust: false,
  target800Sec: 116.0,
  target1500Sec: 232.0,
};

describe('MAS / MSS / ASR 生理數學引擎驗算', () => {
  it('正確換算 6 分鐘、2000m（時長校準）與 3000m 測驗之 MAS', () => {
    expect(calcMas('6min', 1960)).toBeCloseTo(5.4444, 3);
    // 2000m 剛好跑 6:00 (360s) 時，校準係數必須精準為 1.000
    expect(calcMas('2000m', 360)).toBeCloseTo(2000 / 360, 5);
    // 2000m 跑 5:30 (330s) 應扣除額外無氧高估（MAS 略低於 2000/330）
    expect(calcMas('2000m', 330)).toBeLessThan(2000 / 330);
    // 3000m 8:45 (525s) 校準後 MAS ≈ 5.964 m/s
    expect(calcMas('3000m', 525)).toBeCloseTo(5.964, 3);
  });

  it('正確推算 30m 飛躍跑（v3.0 移除錯誤 +0.20s 校正）、200m 與 400m 之 MSS', () => {
    expect(calcMss('30m_fly', 3.2, 'FAT')).toBeCloseTo(9.375, 3);
    // v3.0 實證修正：飛躍跑手持碼錶不加計 +0.20s，保留原值並由 diagnoseProfile 標註 5.2% MDC95 警示
    expect(calcMss('30m_fly', 3.2, 'HAND_RAW')).toBeCloseTo(9.375, 3);
    expect(calcMss('200m', 23.2)).toBeCloseTo((200 / 23.2) * 1.09, 3);
    expect(calcMss('400m', 49.8)).toBeCloseTo((400 / 49.8) * 1.16, 3);
  });

  it('時間格式化器於 59.96s / 119.96s 邊界正確進位，絕不輸出 :60.0', () => {
    expect(fmtTime(59.94)).toBe('59.9s');
    expect(fmtTime(59.96)).toBe('1:00.0');
    expect(fmtTime(119.96)).toBe('2:00.0');
    expect(fmtPaceKm(1000 / 119.96)).toBe('2:00.0/km');
    expect(parseTimeToSec('1:52.0')).toBe(112);
    expect(parseTimeToSec('8:45')).toBe(525);
  });

  it('速度型與耐力型基準模型之 MAS / MSS / ASR / SRR 與輪廓分型正確無誤', () => {
    const speedM = computeAthleteMetrics(SPEED_BENCHMARK);
    expect(speedM.mas).toBeCloseTo(5.444, 3);
    expect(speedM.mss).toBeCloseTo(9.375, 3);
    expect(speedM.asr).toBeCloseTo(3.931, 3);
    expect(speedM.srr).toBeCloseTo(1.72, 2);
    expect(speedM.autoProfile).toBe('speed');

    const endurM = computeAthleteMetrics(ENDUR_BENCHMARK);
    expect(endurM.mas).toBeCloseTo(5.964, 3);
    expect(endurM.mss).toBeCloseTo(8.333, 3);
    expect(endurM.asr).toBeCloseTo(2.37, 3);
    expect(endurM.srr).toBeCloseTo(1.4, 2);
    expect(endurM.autoProfile).toBe('endurance');
  });
});

describe('核心課表（挪威 4×4、15/15、30/30 等）與明德國中 5 位選手自動配速驗算', () => {
  it('挪威 4×4（90–92% MAS）：高 MAS 耐力型快於速度型', () => {
    const w01 = DEFAULT_WORKOUTS.find((w) => w.id === 'w01');
    const rxSpeed = calculateWorkoutPrescription(SPEED_BENCHMARK, w01, 'normal');
    const rxEndur = calculateWorkoutPrescription(ENDUR_BENCHMARK, w01, 'normal');

    expect(rxSpeed.primarySegment.t200Fast).toBe('39.9s');
    expect(rxSpeed.primarySegment.t200Slow).toBe('40.8s');
    expect(rxSpeed.primarySegment.t400Fast).toBe('1:19.9');
    expect(rxSpeed.primarySegment.t400Slow).toBe('1:21.6');
    expect(rxSpeed.primarySegment.repTarget).toBe('1176–1202 m');

    expect(rxEndur.primarySegment.t200Fast).toBe('36.5s');
    expect(rxEndur.primarySegment.t200Slow).toBe('37.3s');
    expect(rxEndur.primarySegment.t400Fast).toBe('1:12.9');
    expect(rxEndur.primarySegment.t400Slow).toBe('1:14.5');
    expect(rxEndur.primarySegment.repTarget).toBe('1288–1317 m');

    expect(rxEndur.primarySegment.vHi).toBeGreaterThan(rxSpeed.primarySegment.vHi);
  });

  it('15/15 短間歇（15–25% ASR）：跨輪廓拉齊負荷至相同 15–25% ASR', () => {
    const w02 = DEFAULT_WORKOUTS.find((w) => w.id === 'w02');
    const rxSpeed = calculateWorkoutPrescription(SPEED_BENCHMARK, w02, 'normal');
    const rxEndur = calculateWorkoutPrescription(ENDUR_BENCHMARK, w02, 'normal');

    expect(rxSpeed.primarySegment.t200Fast).toBe('31.1s');
    expect(rxSpeed.primarySegment.t200Slow).toBe('33.1s');
    expect(rxSpeed.primarySegment.t400Fast).toBe('1:02.2');
    expect(rxSpeed.primarySegment.t400Slow).toBe('1:06.3');
    expect(rxSpeed.primarySegment.repTarget).toBe('91–96 m');
    expect(rxSpeed.primarySegment.pctAsrLo).toBeCloseTo(15.0, 1);
    expect(rxSpeed.primarySegment.pctAsrHi).toBeCloseTo(25.0, 1);

    expect(rxEndur.primarySegment.t200Fast).toBe('30.5s');
    expect(rxEndur.primarySegment.t200Slow).toBe('31.6s');
    expect(rxEndur.primarySegment.t400Fast).toBe('1:01.0');
    expect(rxEndur.primarySegment.t400Slow).toBe('1:03.3');
    expect(rxEndur.primarySegment.repTarget).toBe('95–98 m');
  });

  it('3×300m @ 800m 配速與 4×40m 飛躍衝刺：速度型反超耐力型', () => {
    const w11 = DEFAULT_WORKOUTS.find((w) => w.id === 'w11');
    const w08 = DEFAULT_WORKOUTS.find((w) => w.id === 'w08');

    const speed300 = calculateWorkoutPrescription(SPEED_BENCHMARK, w11, 'normal');
    const endur300 = calculateWorkoutPrescription(ENDUR_BENCHMARK, w11, 'normal');
    expect(speed300.primarySegment.vHi).toBeGreaterThan(endur300.primarySegment.vHi);

    const speedFly = calculateWorkoutPrescription(SPEED_BENCHMARK, w08, 'normal');
    const endurFly = calculateWorkoutPrescription(ENDUR_BENCHMARK, w08, 'normal');
    expect(speedFly.primarySegment.vHi).toBeGreaterThan(endurFly.primarySegment.vHi);
  });

  it('全部 22 組內建課表於明德國中 5 位真實選手皆滿足速度不超過 MSS 且無格式化異常', () => {
    expect(DEFAULT_ATHLETES).toHaveLength(5);
    expect(DEFAULT_WORKOUTS).toHaveLength(22);
    for (const athlete of DEFAULT_ATHLETES) {
      const m = computeAthleteMetrics(athlete);
      expect(m.mas).toBeGreaterThan(4.0);
      expect(m.mss).toBeGreaterThan(m.mas);
      for (const workout of DEFAULT_WORKOUTS) {
        const rx = calculateWorkoutPrescription(athlete, workout, 'normal');
        for (const seg of rx.segments) {
          expect(seg.vHi).toBeLessThanOrEqual(m.mss + 1e-9);
          expect(seg.vLo).toBeGreaterThan(0);
          expect(seg.t200Text).not.toContain(':60.0');
          expect(seg.t400Text).not.toContain(':60.0');
          expect(seg.kmText).not.toContain(':60.0');
        }
      }
    }
  });
});

describe('疲勞自動調節、篩選、LINE 輸出與 JSON 備份驗證', () => {
  it('偏疲勞模式自動減量約 20–30% 並於高 CNS / 高乳酸課表觸發警示', () => {
    expect(fatigueAdjustReps(1, 4).adjustedReps).toBe(3);
    expect(fatigueAdjustReps(2, 12).adjustedReps).toBe(9);
    expect(fatigueAdjustReps(1, 5).adjustedReps).toBe(4);
    expect(fatigueAdjustReps(3, 2).adjustedSets).toBe(2);

    const w08 = DEFAULT_WORKOUTS.find((w) => w.id === 'w08');
    const rxFatiguedSprint = calculateWorkoutPrescription(DEFAULT_ATHLETES[0], w08, 'fatigued');
    expect(rxFatiguedSprint.isHighRiskWhenFatigued).toBe(true);
    expect(rxFatiguedSprint.fatigueWarning).toContain('拉傷');
  });

  it('情境篩選與 LINE 文字輸出格式正確', () => {
    const extendedOnly = filterWorkouts(DEFAULT_WORKOUTS, { onlyExtended: true });
    expect(extendedOnly).toHaveLength(7);

    const w02 = DEFAULT_WORKOUTS.find((w) => w.id === 'w02');
    const rx = calculateWorkoutPrescription(SPEED_BENCHMARK, w02, 'normal');
    const lineText = formatWorkoutForLine(rx);
    expect(lineText).toContain('速度型基準');
    expect(lineText).toContain('每 200m 秒數：31.1s – 33.1s');
    expect(lineText).toContain('每 400m 秒數：1:02.2 – 1:06.3');
  });

  it('JSON 備份驗證能正確攔截破損資料並放行明德國中合法備份', () => {
    expect(validateBackupPayload({ athletes: [], workouts: [] }).ok).toBe(false);
    expect(
      validateBackupPayload({ athletes: DEFAULT_ATHLETES, workouts: DEFAULT_WORKOUTS }).ok
    ).toBe(true);
  });
});
