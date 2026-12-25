import { describe, expect, it } from 'vitest';
import { computeAthleteMetrics } from '../physiology';
import { calculateWorkoutPrescription } from '../paceCalculator';
import { computeWeeklyAnalytics, estimateWorkoutVolumeAndLoad } from '../analyticsEngine';
import { appAthleteToDb, dbAthleteToApp } from '../../services/supabaseClient';
import { buildWeeklyTemplate } from '../../data/defaultWeeklyPlan';
import { DEFAULT_WORKOUTS } from '../../data/defaultWorkouts';
import { formatWeeklyPlanForLine } from '../../utils/clipboardFormatter';

const base = { id: 'a1', name: '測試選手', groupId: 'distance', sex: 'male', mainEvent: '1500m' };
const untested = { ...base };
const masOnly = { ...base, masMethod: '3000m', masValue: 600 }; // 3000m 10:00
const full = { ...masOnly, mssMethod: '30m_fly', mssValue: 3.9 }; // 30m 飛躍 3.90s
const conflict = { ...base, masMethod: '3000m', masValue: 540, mssMethod: '30m_fly', mssValue: 6.5 };

const workoutOf = (mode) => ({
  id: `t-${mode}`,
  name: `測試 ${mode}`,
  goal: 'threshold',
  fatigueRisk: 'moderate',
  structure: { sets: 1, reps: 4, unitDesc: '1000m', standardText: '4 × 1000m' },
  segments: [{ mode, lowPct: 0.9, highPct: 0.95, unitType: 'dist', unitVal: 1000, label: '主課' }],
});

describe('S6：生理基準不再補假值', () => {
  it('未測選手：MAS／MSS 為待測，不判定輪廓', () => {
    const m = computeAthleteMetrics(untested);
    expect(m.masStatus).toBe('missing');
    expect(m.mssStatus).toBe('missing');
    expect(Number.isNaN(m.mas)).toBe(true);
    expect(Number.isNaN(m.mss)).toBe(true);
    expect(m.profileReady).toBe(false);
    expect(m.effectiveLabel).toBe('待測');
    expect(m.baselineNote).toBe('待測：MAS、MSS');
    expect(m.v800Source).toBe('missing');
  });

  it('MSS 低於 MAS：不再改寫成 MAS+0.5，兩者都標記需重測', () => {
    const m = computeAthleteMetrics(conflict);
    expect(m.baselineConflict).toBe(true);
    expect(m.masStatus).toBe('invalid');
    expect(m.mssStatus).toBe('invalid');
    expect(m.pendingLabel).toBe('需重測');
    expect(m.warnings.join('')).toContain('MSS 低於或等於 MAS');
  });

  it('只測了 MAS：%MAS 有配速，%MSS 與 %ASR 待測', () => {
    const mas = calculateWorkoutPrescription(masOnly, workoutOf('MAS')).primarySegment;
    expect(mas.isPendingBaseline).toBeUndefined();
    expect(mas.t400Text).toMatch(/\d/);
    expect(mas.pctAsrText).toBe('ASR 待測');

    const mss = calculateWorkoutPrescription(masOnly, workoutOf('MSS')).primarySegment;
    expect(mss.isPendingBaseline).toBe(true);
    expect(mss.t200Text).toBe('待測');
    expect(mss.pendingReason).toContain('MSS');

    const asr = calculateWorkoutPrescription(masOnly, workoutOf('ASR')).primarySegment;
    expect(asr.isPendingBaseline).toBe(true);
  });

  it('未測選手的配速區段全部待測；需重測時原因寫明', () => {
    const seg = calculateWorkoutPrescription(untested, workoutOf('MAS')).primarySegment;
    expect(seg.isPendingBaseline).toBe(true);
    expect(seg.repTarget).toContain('MAS');
    const bad = calculateWorkoutPrescription(conflict, workoutOf('MAS')).primarySegment;
    expect(bad.t200Text).toBe('需重測');
    expect(bad.pendingReason).toContain('MSS 低於或等於 MAS');
  });

  it('基準齊全時照常產生配速', () => {
    const m = computeAthleteMetrics(full);
    expect(m.profileReady).toBe(true);
    expect(m.mss).toBeCloseTo(30 / 3.9, 5);
    const seg = calculateWorkoutPrescription(full, workoutOf('ASR')).primarySegment;
    expect(seg.isPendingBaseline).toBeUndefined();
    expect(seg.pctAsrText).toMatch(/% ASR/);
  });

  it('跑量估算：待測時標記 volumePending，不出現 NaN', () => {
    const est = estimateWorkoutVolumeAndLoad(untested, workoutOf('MAS'));
    expect(est.volumePending).toBe(true);
    expect(est.totalDistM).toBe(0);
    expect(Number.isFinite(est.loadAu)).toBe(true);

    const week = computeWeeklyAnalytics(buildWeeklyTemplate('SPP'), untested, DEFAULT_WORKOUTS);
    expect(Number.isFinite(week.totalDistKm)).toBe(true);
    expect(Number.isFinite(week.totalLoadAu)).toBe(true);
    expect(week.pendingEstimateCount).toBeGreaterThan(0);
    expect(week.baselineNote).toBe('待測：MAS、MSS');
  });
});

describe('S6：給選手看的文字不出現 NaN', () => {
  it('LINE 週課表：未測選手顯示待測', () => {
    const txt = formatWeeklyPlanForLine(buildWeeklyTemplate('SPP'), untested, DEFAULT_WORKOUTS);
    expect(txt).not.toMatch(/NaN|Infinity|undefined/);
    expect(txt).toContain('待測');
  });
});

describe('S6：資料庫讀寫不再補 720／3.8／4.2', () => {
  it('讀取：資料庫為 NULL 時保持未測', () => {
    const app = dbAthleteToApp({ id: 'x', name: 'x', sex: 'female', mas_value: null, mss_value: null });
    expect(app.masValue).toBeNull();
    expect(app.mssValue).toBeNull();
  });

  it('寫入：清空（null）存得回去，舊數字才清得掉', () => {
    const row = appAthleteToDb({ ...full, masValue: null, mssValue: null });
    expect(row.mas_value).toBeNull();
    expect(row.mss_value).toBeNull();
  });

  it('寫入：沒量過的身高、體重、安靜心率不會變成 168／58／54', () => {
    const app = dbAthleteToApp({ id: 'x', name: 'x', main_event: '100m', telemetry: {} });
    const { telemetry } = appAthleteToDb(app);
    expect([telemetry.heightCm, telemetry.weightKg, telemetry.rhrBaseline]).toEqual([null, null, null]);
    const kept = appAthleteToDb({ ...app, heightCm: 170, weightKg: 60 }).telemetry;
    expect([kept.heightCm, kept.weightKg]).toEqual([170, 60]);
  });

  it('沒有目標也沒有 PB：讀出來是空的，存回去也是空的；有 PB 才拿 PB 當目標', () => {
    const app = dbAthleteToApp({ id: 'x', name: 'x', main_event: '1500m', target_800_sec: null, target_1500_sec: null, pb_800m: '-', pb_1500m: '-', telemetry: {} });
    expect([app.target800Sec, app.target1500Sec]).toEqual([null, null]);
    const row = appAthleteToDb(app);
    expect([row.target_800_sec, row.target_1500_sec]).toEqual([null, null]);
    const line = formatWeeklyPlanForLine(buildWeeklyTemplate('SPP'), app, DEFAULT_WORKOUTS);
    expect(line).not.toMatch(/NaN|null|undefined|Infinity/);
    expect(dbAthleteToApp({ id: 'y', name: 'y', main_event: '1500m', pb_1500m: '4:50.00', telemetry: {} }).target1500Sec).toBe(290);
  });

  it('寫入：沒帶測驗值就不送出欄位；已測時照常寫入', () => {
    const rowUntested = appAthleteToDb({ ...untested, sex: 'female' });
    expect('mas_value' in rowUntested).toBe(false);
    expect('mss_value' in rowUntested).toBe(false);
    const rowFull = appAthleteToDb(full);
    expect(rowFull.mas_value).toBe(600);
    expect(rowFull.mss_value).toBe(3.9);
  });
});

describe('S6：短跑選手的 LINE 文字', () => {
  it('未測 Flying 30m 時顯示待測，不出現 null', () => {
    const sprinter = { ...untested, groupId: 'sprint', mainEvent: '100m' };
    const txt = formatWeeklyPlanForLine(buildWeeklyTemplate('SPP'), sprinter, DEFAULT_WORKOUTS);
    expect(txt).not.toMatch(/NaN|null|undefined/);
    expect(txt).toContain('Flying 30m 待測');
  });
});

describe('沒量過安靜心率', () => {
  it('伺服器快照和畫面用同一個估計值（1500m、5000m 52 下，其他 54 下）', async () => {
    const { computeAthleteServerSnapshot } = await import('../../../netlify/functions/_engine/snapshotEngine.mjs');
    const logs = [{ id: 'l1', log_date: '2026-12-20', duration_min: 40, avg_hr: 160 }];
    const run = (main_event, rhrBaseline) => computeAthleteServerSnapshot({ athlete: { main_event, sex: 'male', age: 14, telemetry: { rhrBaseline } }, logs, asOfDate: '2026-12-21' });
    expect(run('1500m', null)).toEqual(run('1500m', 52));
    expect(run('200m', null)).toEqual(run('200m', 54));
    expect(run('200m', null)).not.toEqual(run('200m', 46));
  });
});
