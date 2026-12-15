import { describe, expect, it } from 'vitest';
import { DEFAULT_ATHLETES } from '../../data/defaultAthletes';
import {
  computeHooperIndex,
  computeSessionLoad,
  computeSrpeDistribution,
  detectHasWearableData,
} from '../loadEngine';
import { calcTrimp, computeFullAthleteAnalytics } from '../metricsEngine';
import { appAthleteToDb, dbAthleteToApp } from '../../services/supabaseClient';
import { isValidFourDigitPin } from '../../services/athletePinService';

describe('Sprint 2：有無手錶平權引擎 (loadEngine) 與選手 4 碼 PIN 安全性', () => {
  it('1. 雙軌負荷對等模型：有心率採 TRIMP (HR)，無心率自動正規化 sRPE/4 (sRPE)', () => {
    const hrSession = computeSessionLoad(
      { durationMin: 50, avgHr: 162, cr10: 6 },
      calcTrimp,
      { rhr: 52, hrMax: 198, sex: 'male', loadMode: 'auto' }
    );
    expect(hrSession.loadSource).toBe('HR');
    expect(hrSession.effectiveLoad).toBe(hrSession.trimp);
    expect(hrSession.trimp).toBeGreaterThan(40);

    const watchlessSession = computeSessionLoad(
      { durationMin: 60, avgHr: 0, cr10: 6 },
      calcTrimp,
      { rhr: 52, hrMax: 198, sex: 'male', loadMode: 'auto' }
    );
    expect(watchlessSession.loadSource).toBe('sRPE');
    expect(watchlessSession.srpeLoad).toBe(360);
    expect(watchlessSession.effectiveLoad).toBe(90);

    const forcedSrpe = computeSessionLoad(
      { durationMin: 50, avgHr: 162, cr10: 6 },
      calcTrimp,
      { rhr: 52, hrMax: 198, sex: 'male', loadMode: 'srpe' }
    );
    expect(forcedSrpe.loadSource).toBe('sRPE');
    expect(forcedSrpe.effectiveLoad).toBe(75);
  });

  it('2. 無手錶選手僅回報 CR-10 與時間即可產出完整 PMC 曲線、ACWR 與 sRPE 強度分佈', () => {
    const watchlessAthlete = {
      ...DEFAULT_ATHLETES[0],
      id: 'ath-watchless-test',
      intervalsAthleteId: '',
      intervalsApiKey: '',
      hrv: { mean60: 70, sd60: 10, todayRmssd: null, todayRhr: null, wellnessHistory: [] },
      pmcInitial: { ctl: 30, atl: 30 },
      trainingLog: [
        { id: 'l1', date: '2026-12-01', source: 'Manual', durationMin: 50, avgHr: 0, cr10: 4, doms: 2, hooperSleep: 2, hooperFatigue: 2, hooperStress: 2 },
        { id: 'l2', date: '2026-12-02', source: 'Manual', durationMin: 60, avgHr: 0, cr10: 6, doms: 2, hooperSleep: 2, hooperFatigue: 3, hooperStress: 2 },
        { id: 'l3', date: '2026-12-03', source: 'Manual', durationMin: 45, avgHr: 0, cr10: 3, doms: 1, hooperSleep: 1, hooperFatigue: 2, hooperStress: 1 },
        { id: 'l4', date: '2026-12-04', source: 'Manual', durationMin: 65, avgHr: 0, cr10: 8, doms: 3, hooperSleep: 3, hooperFatigue: 3, hooperStress: 2 },
      ],
    };

    expect(detectHasWearableData(watchlessAthlete)).toBe(false);
    // 逐日衰減後需固定計算日，避免測試隨真實日期變動
    const full = computeFullAthleteAnalytics(watchlessAthlete, { endDate: '2026-12-04' });
    expect(full.hasWearableData).toBe(false);
    expect(full.pmc.primaryLoadSource).toBe('sRPE');
    expect(full.pmc.ctl).toBeGreaterThan(30);
    expect(full.pmc.atl).toBeGreaterThan(30);
    expect(full.pmc.acwr).toBeGreaterThan(0.8);

    const dist = computeSrpeDistribution(full.pmc.history);
    expect(dist.totalAu).toBe(50 * 4 + 60 * 6 + 45 * 3 + 65 * 8);
    expect(dist.zones.reduce((acc, z) => acc + z.pct, 0)).toBeGreaterThanOrEqual(99);
  });

  it('3. 晨間 Hooper 4 題微問卷於無 HRV 時平滑補足準備度評分，高度疲勞正確觸發 <60 紅燈警示', () => {
    const baseWatchless = {
      ...DEFAULT_ATHLETES[0],
      intervalsApiKey: '',
      hrv: { mean60: 70, sd60: 10, todayRmssd: null, todayRhr: null, wellnessHistory: [] },
      trainingLog: [],
    };

    const freshEval = computeFullAthleteAnalytics({
      ...baseWatchless,
      subjective: { borg: 10, cr10: 3, durationMin: 40, doms: 1, avgHr: 0 },
      hooper: { sleep: 1, fatigue: 1, doms: 1, stress: 1 },
    });
    expect(freshEval.hooper.total).toBe(4);
    expect(freshEval.readinessEval.readinessScore).toBe(100);
    expect(freshEval.readinessEval.isAlert).toBe(false);

    const fatiguedEval = computeFullAthleteAnalytics({
      ...baseWatchless,
      subjective: { borg: 17, cr10: 8, durationMin: 60, doms: 4, avgHr: 0 },
      hooper: { sleep: 4, fatigue: 4, doms: 4, stress: 4 },
    });
    expect(fatiguedEval.hooper.total).toBe(16);
    expect(fatiguedEval.hooper.status).toBe('red');
    expect(fatiguedEval.readinessEval.readinessScore).toBeLessThan(60);
    expect(fatiguedEval.readinessEval.isAlert).toBe(true);

    const hooperStandalone = computeHooperIndex({ sleep: 3, fatigue: 3, doms: 2, stress: 3 }, []);
    expect(hooperStandalone.total).toBe(11);
    expect(hooperStandalone.status).toBe('amber');
  });

  it('4. 選手 4 碼 PIN 資安紅線：僅驗 4 位數字且 athletes 雙向映射絕不洩漏密碼欄位', () => {
    expect(isValidFourDigitPin('1234')).toBe(true);
    expect(isValidFourDigitPin('0000')).toBe(true);
    expect(isValidFourDigitPin('123')).toBe(false);
    expect(isValidFourDigitPin('12ab')).toBe(false);
    expect(isValidFourDigitPin('12345')).toBe(false);

    const mappedFromDb = dbAthleteToApp({
      id: '11111111-1111-1111-1111-111111111111',
      name: '測試選手',
      has_pin: true,
      telemetry: {},
    });
    expect(mappedFromDb.hasPin).toBe(true);

    const mappedToDb = appAthleteToDb(mappedFromDb);
    expect(mappedToDb).not.toHaveProperty('pin');
    expect(mappedToDb).not.toHaveProperty('pin_hash');
    expect(mappedToDb.telemetry).not.toHaveProperty('pin');
    expect(mappedToDb.telemetry).not.toHaveProperty('pinHash');
  });
});
