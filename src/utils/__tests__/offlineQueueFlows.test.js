/**
 * 離線佇列的完整流程：沒網路時存起來，有網路再一筆一筆送。
 * 這裡只看佇列本身（offlineQueue.js），每種項目要怎麼送寫在 contexts/team/offlineHandlers.js。
 * 已在 dataTrust.test.js 測過的不重複：補送期間新增、不認得的類型、同時呼叫兩次。
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { todayTaipei } from '../taipeiDate';
import {
  clearOfflineQueue,
  enqueueOfflineMutation,
  flushOfflineQueue,
  mergePendingCheckinsIntoAthletes,
  readOfflineQueue,
  writeOfflineQueue,
} from '../offlineQueue';

const KEY = 'mdjh_offline_mutation_queue_v1';
const A = 'a0000000-0000-4000-8000-000000000001';
const B = 'a0000000-0000-4000-8000-000000000002';
const NOW = new Date('2026-12-30T17:00:00+08:00');

let store;
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
  store = new Map();
  vi.stubGlobal('window', {
    localStorage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) },
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const ITEMS = {
  checkin: { type: 'checkin', athleteId: A, log: { id: 'log-1', date: '2026-12-30', durationMin: 45 }, redflagLog: { logDate: '2026-12-30', redflags: {} }, note: '虛構留言' },
  precheck: { type: 'precheck', athleteId: A, row: { logDate: '2026-12-30', hooperRaw: { timing: 'pre', sleep: 2 } } },
  completion: { type: 'completion', athleteId: A, dayKey: 'wed', sessionId: 's1', completed: true, weekStart: '2026-12-28' },
  checkinMeta: { type: 'checkinMeta', athleteId: A, date: '2026-12-30', timing: 'post', note: '虛構留言' },
};
const TYPES = Object.keys(ITEMS);
const fail = (code) => Promise.reject(Object.assign(new Error('假的錯誤'), { code }));
const handlersFrom = (send) => Object.fromEntries(TYPES.map((type) => [type, send]));
const typesLeft = () => readOfflineQueue().map((q) => q.type);

describe('四種項目的補送', () => {
  it.each(TYPES)('%s：原本的內容整筆交出去，成功後移除，再補送一次也不會重送', async (type) => {
    enqueueOfflineMutation(ITEMS[type]);
    const send = vi.fn(async () => {});
    expect(await flushOfflineQueue({ [type]: send })).toEqual({ flushed: 1, remaining: 0 });
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0][0]).toMatchObject({ ...ITEMS[type], attempts: 0, enqueuedAt: NOW.toISOString() });
    expect(readOfflineQueue()).toEqual([]);

    expect(await flushOfflineQueue({ [type]: send })).toEqual({ flushed: 0, remaining: 0 });
    expect(send).toHaveBeenCalledTimes(1);
  });

  it.each(TYPES)('%s：失敗留著、內容和填寫時間不變、只加次數；下次成功才移除', async (type) => {
    enqueueOfflineMutation(ITEMS[type]);
    const [before] = readOfflineQueue();
    const down = { [type]: () => fail('500') };
    expect(await flushOfflineQueue(down)).toEqual({ flushed: 0, remaining: 1 });
    vi.setSystemTime(new Date(NOW.getTime() + 3600e3)); // 一小時後再試，填寫時間還是當初的
    await flushOfflineQueue(down);
    expect(readOfflineQueue()).toEqual([{ ...before, attempts: 2 }]);

    expect(await flushOfflineQueue({ [type]: async () => {} })).toEqual({ flushed: 1, remaining: 0 });
    expect(readOfflineQueue()).toEqual([]);
  });
});

describe('順序和部分失敗', () => {
  it('照存進去的順序送，前一筆送完才送下一筆', async () => {
    TYPES.forEach((type) => enqueueOfflineMutation(ITEMS[type]));
    const steps = [];
    await flushOfflineQueue(handlersFrom(async (item) => {
      steps.push(`開始 ${item.type}`);
      await Promise.resolve();
      await Promise.resolve();
      steps.push(`結束 ${item.type}`);
    }));
    expect(steps).toEqual(TYPES.flatMap((type) => [`開始 ${type}`, `結束 ${type}`]));
  });

  it('中間失敗不會擋住後面的；留下來的照原本的先後，下次只送留下來的', async () => {
    TYPES.forEach((type) => enqueueOfflineMutation(ITEMS[type]));
    const res = await flushOfflineQueue(handlersFrom((item) => (['precheck', 'checkinMeta'].includes(item.type) ? fail('500') : Promise.resolve())));
    expect(res).toEqual({ flushed: 2, remaining: 2 });
    expect(readOfflineQueue().map((q) => [q.type, q.attempts])).toEqual([['precheck', 1], ['checkinMeta', 1]]);

    const sent = [];
    expect(await flushOfflineQueue(handlersFrom(async (item) => { sent.push(item.type); }))).toEqual({ flushed: 2, remaining: 0 });
    expect(sent).toEqual(['precheck', 'checkinMeta']);
  });

  it('同一種有好幾筆時，只移除成功的那一筆', async () => {
    ['一', '二', '三'].forEach((note) => enqueueOfflineMutation({ ...ITEMS.checkinMeta, note }));
    await flushOfflineQueue({ checkinMeta: (item) => (item.note === '二' ? Promise.resolve() : fail('500')) });
    expect(readOfflineQueue().map((q) => q.note)).toEqual(['一', '三']);
  });

  it('每送完一筆就更新本機存檔，送到一半關掉 App 也不會把送過的再送一次', async () => {
    enqueueOfflineMutation(ITEMS.checkin);
    enqueueOfflineMutation(ITEMS.completion);
    let savedWhenSecondStarts;
    await flushOfflineQueue({ checkin: async () => {}, completion: async () => { savedWhenSecondStarts = JSON.parse(store.get(KEY)).map((q) => q.type); } });
    expect(savedWhenSecondStarts).toEqual(['completion']);
  });

  it('雲端存好了但回應沒收到：重送帶同一個編號，雲端仍只有一筆', async () => {
    enqueueOfflineMutation(ITEMS.checkin);
    const cloud = new Map();
    let lost = true;
    const checkin = async (item) => {
      cloud.set(item.log.id, item.log);
      if (lost) { lost = false; throw new Error('連線中斷'); }
    };
    await flushOfflineQueue({ checkin });
    expect(typesLeft()).toEqual(['checkin']);
    await flushOfflineQueue({ checkin });
    expect(typesLeft()).toEqual([]);
    expect([...cloud.keys()]).toEqual(['log-1']);
  });

  it('處理時直接丟錯（不是 Promise 失敗）也留在佇列', async () => {
    enqueueOfflineMutation(ITEMS.checkin);
    await flushOfflineQueue({ checkin: () => { throw new Error('程式錯誤'); } });
    expect(readOfflineQueue().map((q) => [q.type, q.attempts])).toEqual([['checkin', 1]]);
  });
});

describe('讀到壞掉的存檔', () => {
  it.each([['壞掉的 JSON', '[{"type":"checkin"'], ['空字串', ''], ['null', 'null'], ['物件', '{"type":"checkin"}'], ['文字', '"checkin"']])('%s：當成空的，不丟錯，之後還能存能送', async (_name, bad) => {
    store.set(KEY, bad);
    const send = vi.fn(async () => {});
    expect(readOfflineQueue()).toEqual([]);
    expect(await flushOfflineQueue({ checkin: send })).toEqual({ flushed: 0, remaining: 0 });
    expect(send).not.toHaveBeenCalled();

    enqueueOfflineMutation(ITEMS.checkin);
    expect(await flushOfflineQueue({ checkin: send })).toEqual({ flushed: 1, remaining: 0 });
  });

  it('手機不給讀寫 localStorage 時不丟錯', async () => {
    const no = () => { throw new Error('不能用'); };
    vi.stubGlobal('window', { localStorage: { getItem: no, setItem: no, removeItem: no } });
    expect(readOfflineQueue()).toEqual([]);
    expect(() => { writeOfflineQueue([ITEMS.checkin]); enqueueOfflineMutation(ITEMS.checkin); clearOfflineQueue(); }).not.toThrow();
    expect(await flushOfflineQueue({ checkin: async () => {} })).toEqual({ flushed: 0, remaining: 0 });
  });

  it('清空之後什麼都不留', () => {
    enqueueOfflineMutation(ITEMS.checkin);
    clearOfflineQueue();
    expect(store.has(KEY)).toBe(false);
  });
});

describe('還沒送出的回報併回名單，不會被雲端資料洗掉', () => {
  const cloud = () => [
    { id: A, name: '測試甲', trainingLog: [{ id: 'c1', date: '2026-12-28' }, { id: 'c2', date: '2026-12-31' }], specialtyMetrics: { rsi: 2 } },
    { id: B, name: '測試乙', trainingLog: [{ id: 'c3', date: '2026-12-29' }] },
  ];

  it('不另外給佇列就讀本機的；多筆依日期排進去，別人的不動', () => {
    enqueueOfflineMutation({ ...ITEMS.checkin, log: { id: 'p2', date: '2026-12-30' } });
    enqueueOfflineMutation({ ...ITEMS.checkin, log: { id: 'p1', date: '2026-12-27' } });
    const [a, b] = mergePendingCheckinsIntoAthletes(cloud());
    expect(a.trainingLog.map((l) => l.id)).toEqual(['p1', 'c1', 'p2', 'c2']);
    expect(b).toEqual(cloud()[1]);
    expect(typesLeft()).toEqual(['checkin', 'checkin']); // 只是顯示用，佇列照留
  });

  it('雲端已經有同一個編號就不多加一筆', () => {
    const [a] = mergePendingCheckinsIntoAthletes(cloud(), [{ ...ITEMS.checkin, log: { id: 'c1', date: '2026-12-28' } }]);
    expect(a.trainingLog.map((l) => l.id)).toEqual(['c1', 'c2']);
  });

  it('身體警訊一起併回來，其他專項數字留著；舊版佇列放在選手資料裡的警訊也認得', () => {
    const flags = { nightPain: true };
    const viaLog = { ...ITEMS.checkin, redflagLog: { redflags: flags } };
    const viaPatch = { type: 'checkin', athleteId: A, log: ITEMS.checkin.log, athletePatch: { specialtyMetrics: { redflags: flags } } };
    for (const item of [viaLog, viaPatch]) {
      const [a] = mergePendingCheckinsIntoAthletes(cloud(), [item]);
      expect(a.redflags).toEqual(flags);
      expect(a.specialtyMetrics).toEqual({ rsi: 2, redflags: flags });
    }
  });

  it('同一人練前、練後都還沒送：兩個都看得到', () => {
    const [a] = mergePendingCheckinsIntoAthletes(cloud(), [{ ...ITEMS.precheck, row: { ...ITEMS.precheck.row, logDate: todayTaipei() } }, ITEMS.checkin]);
    expect(a.todayCheck).toMatchObject({ timing: 'pre', sleep: 2 });
    expect(a.trainingLog.map((l) => l.id)).toContain('log-1');
  });

  it('補送失敗後重新讀雲端，回報還在；補送成功後就只剩雲端的', async () => {
    enqueueOfflineMutation(ITEMS.checkin);
    await flushOfflineQueue({ checkin: () => fail('500') });
    expect(mergePendingCheckinsIntoAthletes(cloud())[0].trainingLog.map((l) => l.id)).toContain('log-1');
    await flushOfflineQueue({ checkin: async () => {} });
    expect(mergePendingCheckinsIntoAthletes(cloud())).toEqual(cloud());
  });

  it('完成紀錄、留言不會動到名單；沒有紀錄欄位、名單裡沒有這個人也不出錯', () => {
    expect(mergePendingCheckinsIntoAthletes(cloud(), [ITEMS.completion, ITEMS.checkinMeta])).toEqual(cloud());
    expect(mergePendingCheckinsIntoAthletes([{ id: A }], [ITEMS.checkin])[0].trainingLog).toEqual([ITEMS.checkin.log]);
    expect(mergePendingCheckinsIntoAthletes([cloud()[1]], [ITEMS.checkin])).toEqual([cloud()[1]]);
    expect(mergePendingCheckinsIntoAthletes(undefined, [ITEMS.checkin])).toEqual([]);
  });
});
