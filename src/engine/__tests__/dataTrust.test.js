import { beforeEach, describe, expect, it, vi } from 'vitest';
import { computeFullAthleteAnalytics, parseExternalCsvActivities } from '../metricsEngine';
import { computeWeeklyCompliance } from '../analyticsEngine';
import { mergeTrainingSessions, summarizeRpeCoverage } from '../core/sessionMerge';
import { formatLoadRatio } from '../core/loadUnification';
import { mergeSyncedGarminData, rawSyncRecordToAppLog } from '../../lib/garminSyncService';
import { appLogToDb, dbAthleteToApp, dbLogToApp } from '../../services/supabaseClient';
import { attachDailyChecks } from '../../features/checkin/dailyChecks';
import { buildCompletionKey, upgradeCompletionMap } from '../../utils/completionKey';
import { enqueueOfflineMutation, flushOfflineQueue, readOfflineQueue, writeOfflineQueue } from '../../utils/offlineQueue';
import { addDaysToDateKey, todayTaipei } from '../../utils/taipeiDate';

const today = todayTaipei();
const day = (n) => addDaysToDateKey(today, -n);
const garmin = (n, over = {}) => ({ id: `g${n}`, date: day(n), source: 'Garmin', durationMin: 50, avgHr: 150, cr10: null, doms: null, ...over });
const report = (n, over = {}) => ({ id: `m${n}`, date: day(n), source: 'Manual', durationMin: 55, cr10: 6, doms: 2, hooperSleep: 2, hooperFatigue: 2, hooperStress: 2, ...over });
const analyse = (trainingLog) => computeFullAthleteAnalytics({ id: 'a', name: '甲', mainEvent: '1500m', trainingLog }, { endDate: today });

describe('U1 未知就是未知', () => {
  it('資料庫的空值讀進來是 null，寫回去也還是 null', () => {
    const log = dbLogToApp({ id: '1', log_date: today, cr10: null, doms: null, duration_min: 40 });
    expect(log).toMatchObject({ cr10: null, doms: null });
    expect(appLogToDb('a', { ...log, srpeLoad: null, effectiveLoad: null, trimp: null })).toMatchObject({ cr10: null, doms: null, trimp: null });
    expect(appLogToDb('a', { ...log, srpeLoad: null })).not.toHaveProperty('srpe_load');
    expect(appLogToDb('a', { date: today, cr10: 0 }).cr10).toBe(0); // 真的回答 0 要保留
  });

  it('手錶與 CSV 不用心率推估強度', () => {
    expect(rawSyncRecordToAppLog({ log_date: today, avg_hr: 175 })).toMatchObject({ cr10: null, doms: null });
    const [row] = parseExternalCsvActivities('日期,距離\n2026-12-01,5');
    expect(row).toMatchObject({ cr10: null, doms: null, avgHr: null, durationMin: null });
  });

  it('重新同步手錶不會洗掉選手填過的強度', () => {
    const athlete = { trainingLog: [{ id: 'x', externalId: 'e1', date: today, source: 'Garmin', cr10: 7, doms: 3 }] };
    const { updatedAthlete } = mergeSyncedGarminData(athlete, { activities: [{ external_id: 'e1', log_date: today, duration_min: 40 }] });
    expect(updatedAthlete.trainingLog[0]).toMatchObject({ cr10: 7, doms: 3, durationMin: 40 });
  });

  it('最新一筆是手錶時，痠痛仍取最近的回報；超過 2 天視為未回報', () => {
    const row = (n, over) => ({ id: `${n}`, log_date: day(n), duration_min: 40, cr10: null, doms: null, ...over });
    expect(dbAthleteToApp({ id: 'a' }, [row(1, { doms: 4, cr10: 8 }), row(0)]).subjective).toMatchObject({ doms: 4, cr10: 8 });
    expect(dbAthleteToApp({ id: 'a' }, [row(9, { doms: 4 }), row(0)]).subjective.doms).toBeNull();
  });

  it('完全沒資料不再顯示 100 分', () => {
    const r = analyse([]);
    expect(r.readinessEval.scoreText).toBe('—');
    expect(r.subjective).toMatchObject({ doms: null, cr10: null, srpeLoad: null });
  });
});

describe('U2 強度涵蓋率', () => {
  it('只有手錶 35 天：負荷不判讀，資料可信度不是充足，並請選手回報', () => {
    const r = analyse(Array.from({ length: 35 }, (_, i) => garmin(i)));
    expect(r.pmc.loadUnreadable).toBe(true);
    expect(r.pmc.acwrLabel).toContain('只有 0 堂回報強度');
    expect(formatLoadRatio(r.pmc)).toBe('—');
    expect(r.dailyAction.confidence.level).toBe('low');
    expect(r.dailyAction.action).toBe('checkin');
  });

  it('七成以上有強度就照常判讀', () => {
    const r = analyse(Array.from({ length: 35 }, (_, i) => report(i)));
    expect(r.pmc.loadUnreadable).toBe(false);
    expect(formatLoadRatio(r.pmc)).toMatch(/^\d\.\d\d$/);
  });

  it('涵蓋率只算有訓練時間的課次', () => {
    const c = summarizeRpeCoverage([report(1), garmin(2), garmin(3, { durationMin: 0 })]);
    expect(c).toEqual({ sessions: 2, withRpe: 1, ratio: 0.5 });
  });
});

describe('U3 同一堂課只算一次', () => {
  it('手錶加回報合併成一堂，用回報的強度與手錶的心率', () => {
    const out = mergeTrainingSessions([garmin(1, { distanceKm: 8.1 }), report(1, { distanceKm: 8 })]);
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ cr10: 6, avgHr: 150, distanceKm: 8.1, mergedLogIds: ['g1'] });
  });

  it('手錶分三段記錄同一堂，只算一堂', () => {
    const parts = [15, 40, 12].map((durationMin, i) => garmin(1, { id: `p${i}`, durationMin, distanceKm: 2 }));
    const out = mergeTrainingSessions([...parts, report(1, { durationMin: 75 })]);
    expect(out).toHaveLength(1);
    expect(out[0].distanceKm).toBe(6);
  });

  it('一天兩練不會被併成一堂', () => {
    const out = mergeTrainingSessions([garmin(1, { durationMin: 60 }), garmin(1, { id: 'pm', durationMin: 90 }), report(1, { durationMin: 60 })]);
    expect(out).toHaveLength(2);
  });

  it('不同天、或手動登錄強度的手錶紀錄都不合併，原始資料不變', () => {
    const logs = [garmin(1), report(2), garmin(2, { id: 'own', cr10: 5 })];
    const copy = structuredClone(logs);
    expect(mergeTrainingSessions(logs)).toHaveLength(3);
    expect(logs).toEqual(copy);
  });

  it('週負荷與跑量不再加倍', () => {
    const manual = Array.from({ length: 35 }, (_, i) => report(i, { distanceKm: 8 }));
    const both = manual.flatMap((l, i) => [l, garmin(i, { distanceKm: 8 })]);
    expect(analyse(both).threeTrackEwma.srpe.weekSum).toBe(analyse(manual).threeTrackEwma.srpe.weekSum);
    expect(computeWeeklyCompliance(null, both, null, [], day(6)).actualKm).toBe(56);
  });
});

describe('U5 完成紀錄分週', () => {
  it('同課次編號、不同週是不同紀錄；舊 key 查得到週次才升級', () => {
    expect(buildCompletionKey('a', '2026-12-14', 'mon', 's1')).not.toBe(buildCompletionKey('a', '2026-12-07', 'mon', 's1'));
    const out = upgradeCompletionMap({
      'a:mon:s1': { completed: true, weekStart: '2026-12-07' },
      'a:tue:s1': true,
      'a:2026-12-14:wed:s2': { completed: true },
    });
    expect(Object.keys(out).sort()).toEqual(['a:2026-12-07:mon:s1', 'a:2026-12-14:wed:s2']);
  });
});

describe('U6 離線佇列', () => {
  beforeEach(() => {
    const store = new Map();
    vi.stubGlobal('window', {
      localStorage: {
        getItem: (k) => store.get(k) ?? null,
        setItem: (k, v) => store.set(k, v),
        removeItem: (k) => store.delete(k),
      },
    });
    writeOfflineQueue([]);
  });

  it('補送期間新增的回報不會遺失', async () => {
    enqueueOfflineMutation({ type: 'checkin', n: 1 });
    const res = await flushOfflineQueue({
      checkin: async (item) => {
        if (item.n === 1) enqueueOfflineMutation({ type: 'checkin', n: 2 });
      },
    });
    expect(res).toEqual({ flushed: 1, remaining: 1 });
    expect(readOfflineQueue().map((q) => q.n)).toEqual([2]);
  });

  it('失敗與不認得的類型都留著，並記錄重試次數', async () => {
    enqueueOfflineMutation({ type: 'checkin' });
    enqueueOfflineMutation({ type: 'future-type' });
    await flushOfflineQueue({ checkin: async () => Promise.reject(new Error('offline')) });
    expect(readOfflineQueue().map((q) => [q.type, q.attempts])).toEqual([['checkin', 1], ['future-type', 0]]);
  });

  it('同時呼叫兩次，每筆只送一次', async () => {
    enqueueOfflineMutation({ type: 'checkin' });
    const send = vi.fn(async () => {});
    await Promise.all([flushOfflineQueue({ checkin: send }), flushOfflineQueue({ checkin: send })]);
    expect(send).toHaveBeenCalledTimes(1);
  });
});

describe('身體警訊要到得了教練端', () => {
  const row = (n, over = {}) => ({ athlete_id: 'a', log_date: day(n), hooper_raw: { sleep: 2, fatigue: 2, doms: 2, stress: 2, hasPain: true }, redflags: { nightPain: true }, ...over });
  const flagged = (rows) => computeFullAthleteAnalytics({ ...attachDailyChecks([{ id: 'a', mainEvent: '1500m', trainingLog: [] }], rows)[0] }, { endDate: today });

  it('選手今天勾選夜間痛，教練端建議變成轉介', () => {
    expect(flagged([row(0)]).dailyAction.action).toBe('refer');
  });
  it('隔天沒回報時警訊仍保留；新的回報沒有警訊才解除', () => {
    expect(flagged([row(2)]).dailyAction.action).toBe('refer');
    expect(flagged([row(2), row(0, { redflags: {} })]).dailyAction.action).not.toBe('refer');
  });
  it('讀取失敗是「不知道」，不是「今天沒填」', () => {
    expect(attachDailyChecks([{ id: 'a' }], null)[0].todayCheck).toBeUndefined();
    expect(attachDailyChecks([{ id: 'a' }], [])[0].todayCheck).toBeNull();
  });
});
