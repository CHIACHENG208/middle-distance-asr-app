/** 練後送出：訓練紀錄存好才記幾點填的；全部有結果才顯示「回報存好了」 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useAthleteCheckins } from '../useAthleteCheckins';

vi.mock('react', async (load) => ({
  ...(await load()), useState: (v) => [v, () => {}], useRef: (v) => ({ current: v }), useCallback: (f) => f, useEffect: () => {},
}));
const api = vi.hoisted(() => ({ addTrainingLog: null, saveDailyRedFlagLog: null, wellness: null, record: null, enqueue: null }));
vi.mock('../../services/supabaseClient', async (load) => ({
  ...(await load()), isSupabaseConfigured: true, addTrainingLog: (...a) => api.addTrainingLog(...a), saveDailyRedFlagLog: (...a) => api.saveDailyRedFlagLog(...a),
}));
vi.mock('../../services/athleteSelfService', async (load) => ({ ...(await load()), updateAthleteSelfWellnessRpc: (...a) => api.wellness(...a) }));
vi.mock('../../services/checkinTrackService', async (load) => ({ ...(await load()), recordCheckin: (...a) => api.record(...a) }));
vi.mock('../../utils/offlineQueue', async (load) => ({ ...(await load()), enqueueOfflineMutation: (...a) => api.enqueue(...a) }));

const ID = 'a0000000-0000-4000-8000-000000000001';
const tick = () => new Promise((ok) => setTimeout(ok, 5));
let showToast;
const submit = () => useAthleteCheckins({
  athletes: [{ id: ID, name: '測試甲', trainingLog: [] }], setAthletes: () => {}, showToast, isAthleteSession: true,
}).submitAthleteCheckin(ID, { date: '2026-12-30', rpe: 5, durationMin: 60, note: '腳有點痠' });
beforeEach(() => {
  showToast = vi.fn();
  Object.assign(api, {
    addTrainingLog: vi.fn(async () => ({})), saveDailyRedFlagLog: vi.fn(async () => ({})),
    wellness: vi.fn(async () => ({ ok: true })), record: vi.fn(async () => true), enqueue: vi.fn(),
  });
});

describe('練後送出', () => {
  it('不等身體問卷就記時間，但問卷存好之前不顯示存好了', async () => {
    let open;
    api.saveDailyRedFlagLog = vi.fn(() => new Promise((ok) => { open = ok; }));
    const sending = submit();
    await tick();
    expect(api.record).toHaveBeenCalledTimes(1);
    expect(showToast).not.toHaveBeenCalled();
    open({});
    await sending;
    expect(showToast.mock.calls).toEqual([['回報存好了']]);
  });

  it('訓練紀錄沒存到：不記時間，整筆進離線佇列，不說存好了', async () => {
    api.addTrainingLog = vi.fn(async () => { throw new Error('Failed to fetch'); });
    await submit();
    await tick();
    expect(api.record).not.toHaveBeenCalled();
    expect(api.enqueue.mock.calls.map(([m]) => [m.type, m.note])).toEqual([['checkin', '腳有點痠']]);
    expect(showToast.mock.calls.flat().join()).not.toMatch(/存好了/);
  });

  it('身體問卷被擋：時間只記一次，照樣提醒跟教練說', async () => {
    api.saveDailyRedFlagLog = vi.fn(async () => { throw { code: '42501' }; });
    await submit();
    expect(api.record).toHaveBeenCalledTimes(1);
    expect(showToast.mock.calls[0]).toEqual([expect.stringMatching(/未能送到雲端/), 'error']);
  });
});
