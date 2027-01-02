/**
 * 補送時每種項目怎麼寫到雲端。佇列本身（順序、失敗留著）在 utils/__tests__/offlineQueueFlows.test.js。
 * 規則：會往外拋的錯誤，那一筆留在佇列下次再送；不拋就算送完、從佇列移除。
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { addTrainingLog, saveDailyRedFlagLog, upsertAthlete } from '../../../services/supabaseClient';
import { recordCheckin } from '../../../services/checkinTrackService';
import { reportCloudWriteFailure } from '../../../services/cloudWriteMonitor';
import { saveCloudSessionCompletion } from '../../../services/sessionCompletionService';
import { createOfflineHandlers } from '../offlineHandlers';

const spy = vi.hoisted(() => ({ order: [], warned: [] }));
vi.mock('../../../services/supabaseClient', () => ({
  isUuid: (v) => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(String(v || '')),
  addTrainingLog: vi.fn(),
  upsertAthlete: vi.fn(),
  saveDailyRedFlagLog: vi.fn(),
}));
vi.mock('../../../services/checkinTrackService', () => ({
  recordCheckin: vi.fn(),
  isFinalTrackingError: (err) => ['42501', '22023', 'PGRST202'].includes(err?.code),
}));
vi.mock('../../../services/cloudWriteMonitor', () => ({ reportCloudWriteFailure: vi.fn() }));
vi.mock('../../../services/sessionCompletionService', () => ({ saveCloudSessionCompletion: vi.fn() }));

const A = 'a0000000-0000-4000-8000-000000000001';
const AT = '2026-12-30T09:00:00.000Z';
const error = (code) => Object.assign(new Error('假的錯誤'), { code });
const checkin = (over = {}) => ({
  type: 'checkin', athleteId: A, enqueuedAt: AT, note: '虛構留言',
  log: { id: 'log-1', date: '2026-12-29', durationMin: 45 },
  athletePatch: { id: A, name: '測試甲' },
  redflagLog: { logDate: '2026-12-29', redflags: { nightPain: true } },
  ...over,
});
const precheck = (over = {}) => ({ type: 'precheck', athleteId: A, enqueuedAt: AT, row: { logDate: '2026-12-30', hooperRaw: { timing: 'pre' } }, ...over });
const meta = (over = {}) => ({ type: 'checkinMeta', athleteId: A, enqueuedAt: AT, date: '2026-12-28', timing: 'post', note: '虛構留言', ...over });
const completion = { type: 'completion', athleteId: A, enqueuedAt: AT, queueId: 'q-1', attempts: 2, dayKey: 'wed', sessionId: 's1', completed: false, weekStart: '2026-12-28' };

const athleteSide = () => createOfflineHandlers({ isAthlete: true });
const coachSide = () => createOfflineHandlers({ isAthlete: false });

afterEach(() => vi.useRealTimers());
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(AT)); // 當天就補送
  vi.resetAllMocks();
  spy.order = [];
  spy.warned = [];
  const done = (name, result) => async () => { spy.order.push(name); return result; };
  addTrainingLog.mockImplementation(done('訓練紀錄', {}));
  upsertAthlete.mockImplementation(done('選手資料', {}));
  saveDailyRedFlagLog.mockImplementation(done('身體問卷', {}));
  recordCheckin.mockImplementation(done('回報時間', true));
  saveCloudSessionCompletion.mockImplementation(done('完成紀錄', { synced: true }));
  reportCloudWriteFailure.mockImplementation((label) => (err) => { spy.warned.push([label, err?.code]); return null; });
});

it('每種項目都有對應的處理', () => {
  expect(Object.keys(athleteSide()).sort()).toEqual(['checkin', 'checkinMeta', 'completion', 'dailyCheck', 'pain', 'precheck', 'wellness']);
});

describe('練後回報 checkin', () => {
  it('選手：依序寫訓練紀錄、身體問卷、回報時間，不寫選手資料', async () => {
    const item = checkin();
    await athleteSide().checkin(item);
    expect(spy.order).toEqual(['訓練紀錄', '身體問卷', '回報時間']);
    expect(addTrainingLog).toHaveBeenCalledWith(A, item.log);
    expect(saveDailyRedFlagLog).toHaveBeenCalledWith(A, item.redflagLog);
    // 日期用那筆紀錄的，時間用當初在手機上填的，不是補送的這一刻
    expect(recordCheckin).toHaveBeenCalledWith(A, { date: '2026-12-29', timing: 'post', note: '虛構留言', offlineAt: AT });
    expect(spy.warned).toEqual([]);
  });

  it('教練：多寫一次選手資料；沒帶選手資料就不寫', async () => {
    const item = checkin();
    await coachSide().checkin(item);
    expect(spy.order).toEqual(['訓練紀錄', '選手資料', '身體問卷', '回報時間']);
    expect(upsertAthlete).toHaveBeenCalledWith(item.athletePatch);

    upsertAthlete.mockClear();
    await coachSide().checkin(checkin({ athletePatch: undefined }));
    expect(upsertAthlete).not.toHaveBeenCalled();
  });

  it('教練：隔天才補送就不寫整筆選手資料，免得舊的蓋掉新的', async () => {
    vi.setSystemTime(new Date(new Date(AT).getTime() + 86400e3));
    await coachSide().checkin(checkin());
    expect(spy.order).toEqual(['訓練紀錄', '身體問卷', '回報時間']);
  });

  it('沒有身體問卷就跳過那一步', async () => {
    await athleteSide().checkin(checkin({ redflagLog: undefined }));
    expect(spy.order).toEqual(['訓練紀錄', '回報時間']);
  });

  it('23505（上次其實存進去了）視為成功，後面的照寫', async () => {
    addTrainingLog.mockRejectedValue(error('23505'));
    await expect(athleteSide().checkin(checkin())).resolves.toBeUndefined();
    expect(spy.order).toEqual(['身體問卷', '回報時間']);
    expect(spy.warned).toEqual([]);
  });

  it.each(['500', '42501', undefined])('訓練紀錄寫不進去（%s）往外拋，後面都不寫', async (code) => {
    const err = error(code);
    addTrainingLog.mockRejectedValue(err);
    await expect(coachSide().checkin(checkin())).rejects.toBe(err);
    expect(spy.order).toEqual([]);
  });

  it('教練寫選手資料失敗往外拋，23505 在這一步不算成功', async () => {
    for (const code of ['500', '23505']) {
      const err = error(code);
      upsertAthlete.mockRejectedValue(err);
      await expect(coachSide().checkin(checkin())).rejects.toBe(err);
    }
    expect(saveDailyRedFlagLog).not.toHaveBeenCalled();
  });

  it('身體警訊 42501（沒有同意書）不拋但會提示，回報時間照寫', async () => {
    saveDailyRedFlagLog.mockRejectedValue(error('42501'));
    await expect(athleteSide().checkin(checkin())).resolves.toBeUndefined();
    expect(spy.warned).toEqual([['身體警訊回報', '42501']]);
    expect(recordCheckin).toHaveBeenCalledTimes(1);
  });

  it('身體警訊其他錯誤往外拋，不能默默不見', async () => {
    const err = error('500');
    saveDailyRedFlagLog.mockRejectedValue(err);
    await expect(athleteSide().checkin(checkin())).rejects.toBe(err);
    expect(recordCheckin).not.toHaveBeenCalled();
    expect(spy.warned).toEqual([]);
  });

  it.each(['ath-chen-speed-800', '', undefined])('不是雲端的選手編號（%s）直接略過，什麼都不寫', async (athleteId) => {
    await expect(coachSide().checkin(checkin({ athleteId }))).resolves.toBeUndefined();
    expect(spy.order).toEqual([]);
    expect(spy.warned).toEqual([]);
  });
});

describe('練前問卷 precheck', () => {
  it('寫身體問卷，再記回報時間（練前）', async () => {
    const item = precheck();
    await athleteSide().precheck(item);
    expect(spy.order).toEqual(['身體問卷', '回報時間']);
    expect(saveDailyRedFlagLog).toHaveBeenCalledWith(A, item.row);
    expect(recordCheckin).toHaveBeenCalledWith(A, { date: '2026-12-30', timing: 'pre', note: undefined, offlineAt: AT });
  });

  it('42501 不拋但會提示；500 往外拋', async () => {
    saveDailyRedFlagLog.mockRejectedValueOnce(error('42501'));
    await expect(athleteSide().precheck(precheck())).resolves.toBeUndefined();
    expect(spy.warned).toEqual([['練前問卷', '42501']]);
    expect(recordCheckin).toHaveBeenCalledTimes(1);

    const err = error('500');
    saveDailyRedFlagLog.mockRejectedValueOnce(err);
    await expect(athleteSide().precheck(precheck())).rejects.toBe(err);
    expect(recordCheckin).toHaveBeenCalledTimes(1);
  });
});

describe('回報時間和留言 checkinMeta', () => {
  it('照存的日期、練前練後、留言送，帶當初填的時間', async () => {
    await athleteSide().checkinMeta(meta());
    expect(spy.order).toEqual(['回報時間']);
    expect(recordCheckin).toHaveBeenCalledWith(A, { date: '2026-12-28', timing: 'post', note: '虛構留言', offlineAt: AT });
  });
});

describe('回報時間記不進去：三種項目同一套規則', () => {
  const CASES = [['checkin', checkin], ['precheck', precheck], ['checkinMeta', meta]];

  it.each(CASES)('%s：重送也沒用的錯誤不拋；有留言才提示', async (type, make) => {
    recordCheckin.mockRejectedValue(error('42501'));
    await expect(athleteSide()[type](make({ note: '虛構留言' }))).resolves.toBeUndefined();
    expect(spy.warned).toEqual([['想跟教練說的話', '42501']]);

    spy.warned = [];
    for (const note of [undefined, '']) await expect(athleteSide()[type](make({ note }))).resolves.toBeUndefined();
    expect(spy.warned).toEqual([]);
  });

  it.each(CASES)('%s：其他錯誤往外拋，下次再送', async (type, make) => {
    const err = error('500');
    recordCheckin.mockRejectedValue(err);
    await expect(athleteSide()[type](make())).rejects.toBe(err);
    expect(spy.warned).toEqual([]);
  });
});

describe('完成打勾 completion', () => {
  it('只送需要的欄位，取消打勾（false）也照送', async () => {
    await athleteSide().completion(completion);
    expect(saveCloudSessionCompletion.mock.calls).toEqual([[{ athleteId: A, dayKey: 'wed', sessionId: 's1', completed: false, weekStart: '2026-12-28' }]]);
  });

  it('失敗往外拋', async () => {
    const err = error('500');
    saveCloudSessionCompletion.mockRejectedValue(err);
    await expect(athleteSide().completion(completion)).rejects.toBe(err);
  });
});
