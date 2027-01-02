/** 沒網路時：回報連痛點一起留著，成績標「還沒上傳」，課表和選手資料不說存好了 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useAthleteCheckins } from '../useAthleteCheckins';
import { useCompetitionResults } from '../useCompetitionResults';
import { useTeamCrud } from '../useTeamCrud';
import { useTrainingLogActions } from '../../contexts/team/useTrainingLogActions';
import useCalendarActions from '../../features/calendar/useCalendarActions';
import { queueOf, readOfflineQueue, flushOfflineQueue, pendingPain, dropQueuedCheckin, enqueueOfflineMutation, queueOwnerOf } from '../../utils/offlineQueue';
import { pendingCompetitionResults, fetchCompetitionResults } from '../../services/competitionService';
import { fetchRaceMeets, keepCloudMeet, saveRaceMeet } from '../../services/raceDayService';
import { readCheckinDraft, writeCheckinDraft } from '../../features/checkin/checkinDraft';

vi.mock('react', async (load) => ({
  ...(await load()), useState: (v) => [typeof v === 'function' ? v() : v, () => {}], useRef: (v) => ({ current: v }), useCallback: (f) => f, useMemo: (f) => f(), useEffect: () => {},
}));
const cloud = vi.hoisted(() => ({ fail: null, writes: [], rows: [] }));
vi.mock('../../services/supabaseClient', async (load) => {
  const real = await load();
  const answer = (rows) => (cloud.fail ? { data: null, error: cloud.fail } : { data: rows, error: null });
  const from = (table) => {
    const note = (kind) => (rows) => {
      if (!cloud.fail) cloud.writes.push([table, kind, rows]);
      return chain([].concat(rows));
    };
    const chain = (rows) => Object.assign(Promise.resolve(answer(rows)), { select: () => chain(rows), eq: () => chain(rows), is: () => chain(rows), gte: () => chain(rows), order: () => chain(rows), limit: () => chain(rows), single: async () => answer(rows[0]) });
    return { insert: note('insert'), upsert: note('upsert'), update: note('update'), select: () => chain(cloud.rows) };
  };
  const write = (name) => async (...a) => {
    if (cloud.fail) throw cloud.fail;
    cloud.writes.push([name, ...a]);
    return a[0];
  };
  return { ...real, isSupabaseConfigured: true, supabase: { from, rpc: async () => answer({}) }, addTrainingLog: write('addTrainingLog'), saveDailyRedFlagLog: write('redflag'), upsertAthlete: write('athlete'), upsertWorkout: write('workout'), upsertTrainingGroup: write('group') };
});

const ID = 'a0000000-0000-4000-8000-000000000001';
const DOWN = { message: 'Failed to fetch' };
const PAIN = { id: 'b0000000-0000-4000-8000-000000000001', siteCode: 'knee', siteLabel: '膝蓋', side: 'left', painTypes: [], nrs: 4, timing: 'after' };
const person = () => ({ id: ID, name: '測試甲', sex: 'M', trainingLog: [], personalBests: { '1500m': '5:10.00' }, specialtyMetrics: {} });
let showToast;
beforeEach(() => {
  const box = () => {
    const m = new Map();
    return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
  };
  const local = box();
  vi.stubGlobal('localStorage', local);
  vi.stubGlobal('window', { localStorage: local, sessionStorage: box(), dispatchEvent: () => {}, addEventListener: () => {} });
  vi.stubGlobal('CustomEvent', class { constructor(type, x) { Object.assign(this, { type }, x); } });
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  Object.assign(cloud, { fail: null, writes: [], rows: [] });
  showToast = vi.fn();
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
const said = () => showToast.mock.calls.map(([t]) => t).join('／');
const OWNER = `athlete:${ID}`;
const checkins = () => useAthleteCheckins({ athletes: [person()], setAthletes: () => {}, showToast, isAthleteSession: true, queueOwner: OWNER });

describe('沒網路時的回報', () => {
  it('哪裡痛先排隊，連上網路後送出同一筆，不會變兩筆', async () => {
    cloud.fail = DOWN;
    expect(await checkins().savePain(ID, '2027-01-02', [PAIN])).toBe('queued');
    expect(pendingPain(ID)).toEqual([expect.objectContaining({ siteLabel: '膝蓋', nrs: 4, unsynced: true })]);
    cloud.fail = null;
    const { createOfflineHandlers } = await import('../../contexts/team/offlineHandlers');
    expect(await flushOfflineQueue(createOfflineHandlers({ isAthlete: true }), OWNER)).toEqual({ flushed: 1, remaining: 0 });
    expect(cloud.writes).toEqual([['athlete_pain_logs', 'insert', [expect.objectContaining({ id: PAIN.id, nrs: 4, site_code: 'knee' })]]]);
  });

  it('沒有同意書：不排隊，讓畫面講清楚', async () => {
    cloud.fail = { code: '42501', message: 'x' };
    await expect(checkins().savePain(ID, '2027-01-02', [PAIN])).rejects.toMatchObject({ code: '42501' });
    expect(readOfflineQueue()).toEqual([]);
  });

  it('痛點排隊時，整份回報一起排隊，不說存好了', async () => {
    cloud.fail = DOWN;
    await checkins().savePain(ID, '2027-01-02', [PAIN]);
    await checkins().submitAthleteCheckin(ID, { date: '2027-01-02', rpe: 6, durationMin: 50, note: '膝蓋有點痛', painQueued: true });
    expect(queueOf(OWNER).map((q) => q.type)).toEqual(['pain', 'checkin']);
    expect(said()).not.toMatch(/存好了/);
  });

  it('登出後還在這台，但別人看不到也不會替他送', async () => {
    enqueueOfflineMutation({ type: 'checkin', owner: OWNER, athleteId: ID, log: { id: 'x', date: '2027-01-02' }, note: '第一次' });
    const other = queueOwnerOf({ role: 'athlete', athleteId: 'a0000000-0000-4000-8000-000000000002' });
    const send = vi.fn(async () => {});
    expect(queueOf(other)).toEqual([]);
    expect(queueOf('')).toEqual([]);
    await flushOfflineQueue({ checkin: send }, other);
    expect(send).not.toHaveBeenCalled();
    expect(readOfflineQueue()).toHaveLength(1);
    expect(dropQueuedCheckin('x')).toBe('第一次');
    expect(readOfflineQueue()).toEqual([]);
  });

  it('填到一半的草稿分人分天，送出後清掉', () => {
    writeCheckinDraft(ID, '2027-01-02', { date: '2027-01-02', rpe: 5 });
    expect(readCheckinDraft(ID, '2027-01-02')).toMatchObject({ rpe: 5 });
    expect(readCheckinDraft(ID, '2027-01-01')).toBe(null);
    expect(readCheckinDraft('other', '2027-01-02')).toBe(null);
    writeCheckinDraft(ID, '2027-01-02', null);
    expect(readCheckinDraft(ID, '2027-01-02')).toBe(null);
  });
});

describe('沒網路時的成績', () => {
  const api = () => useCompetitionResults({ athletes: [person()], setAthletes: () => {}, competitionResults: [], setCompetitionResults: () => {}, cloudStatus: 'connected', showToast, undoApi: { pushUndo: () => {} }, trashApi: { addToTrash: () => {} } });
  const mark = { athleteId: ID, meetName: '測試盃', meetDate: '2027-01-02', event: '1500m', round: '決賽', markRaw: '5:02.00' };

  it('說「還沒上傳」並標記，重讀雲端也不會不見', async () => {
    cloud.fail = DOWN;
    await api().handleAddCompetitionResult(mark);
    expect(said()).toMatch(/還沒上傳/);
    expect(said()).not.toMatch(/存好了|已登錄/);
    expect(pendingCompetitionResults()).toHaveLength(1);
    cloud.fail = null;
    expect((await fetchCompetitionResults()).some((r) => r.unsynced && r.athlete_id === ID)).toBe(true);
  });

  it('有存到就不標', async () => {
    await api().handleAddCompetitionResult(mark);
    expect(pendingCompetitionResults()).toEqual([]);
    expect(said()).not.toMatch(/還沒上傳/);
  });
});

describe('教練改的東西沒存到', () => {
  const crud = (cloudStatus, over = {}) => useTeamCrud({ athletes: [person()], setAthletes: over.set || (() => {}), setSelectedAthleteId: () => {}, setAthleteModalState: over.close || (() => {}), setWorkoutEditorState: over.close || (() => {}), workouts: [], setWorkouts: over.set || (() => {}), trainingGroups: [], setTrainingGroups: over.set || (() => {}), hasGroupsSchema: true, cloudStatus, showToast });
  const cases = [['handleSaveAthlete', person()], ['handleSaveWorkout', { id: 'custom-1', name: '測試課' }], ['handleSaveTrainingGroup', { id: 'g1', name: '測試組' }]];
  it.each(cases)('%s：寫入失敗或還沒連上，視窗不關、畫面不改，說還沒上傳', async (name, value) => {
    for (const [status, fail] of [['connected', DOWN], ['error', null]]) {
      cloud.fail = fail;
      showToast.mockClear();
      const over = { set: vi.fn(), close: vi.fn() };
      expect(await crud(status, over)[name](value)).toBe(false);
      expect(over.set).not.toHaveBeenCalled();
      expect(over.close).not.toHaveBeenCalled();
      expect(showToast.mock.calls).toEqual([[expect.stringMatching(/^還沒上傳/), 'error']]);
    }
  });
  it.each(cases)('%s：存到了才說存好', async (name, value) => {
    expect(await crud('connected')[name](value)).toBe(true);
    expect(cloud.writes).toHaveLength(1);
    expect(said()).toMatch(/存/);
    expect(said()).not.toMatch(/還沒上傳/);
  });

  it('補登訓練沒存到：不放進畫面', async () => {
    cloud.fail = DOWN;
    const set = vi.fn();
    const api = useTrainingLogActions({ athletes: [person()], setAthletes: set, cloudStatus: 'connected', undoApi: { pushUndo: () => {} }, trashApi: {}, showToast });
    expect(await api.handleAddManualTrainingLog(ID, { id: 'l1', date: '2027-01-02', durationMin: 30 })).toBe(null);
    expect(set).not.toHaveBeenCalled();
    expect(said()).toMatch(/還沒上傳/);
  });
});

describe('行事曆', () => {
  const api = (over = {}) => useCalendarActions({ athletes: [person()], athleteMap: new Map([[ID, person()]]), selectedAthleteIds: [], selectedDate: '2027-01-02', examWeeks: [], teamEvents: [], competitions: [], reloadLeaves: async () => {}, updateAppConfig: async () => false, scopeText: '全隊', showToast, ...over }).actions;
  const e = { preventDefault: () => {} };
  it('請假沒選人：不會登記到第一位', async () => {
    await api().createLeave(e);
    expect(showToast.mock.calls).toEqual([['先選是誰請假', 'error']]);
    expect(cloud.writes).toEqual([]);
  });
  it('設定沒存到：不說已刪除', async () => {
    await api().deleteEvent('x');
    await api().deleteExam('2027-01-04', '段考');
    await api().deleteMeet('x');
    expect(showToast).not.toHaveBeenCalled();
  });
  it('請假沒傳出去：說還沒上傳', async () => {
    cloud.fail = DOWN;
    await api({ selectedAthleteIds: [ID] }).createLeave(e);
    expect(said()).toMatch(/還沒上傳/);
  });
});

describe('出賽名單', () => {
  it('沒傳出去的修改：重讀雲端不會被洗掉；存好或選雲端那份才拿掉記號', async () => {
    const cloudMeet = { id: 'm1', name: '測試盃', updated_at: '2027-01-01T00:00:00Z' };
    cloud.fail = DOWN;
    await expect(saveRaceMeet({ ...cloudMeet, name: '改過的名字' }, { base: cloudMeet.updated_at })).rejects.toBeTruthy();
    cloud.fail = null;
    cloud.rows = [cloudMeet];
    expect(await fetchRaceMeets()).toEqual([expect.objectContaining({ id: 'm1', name: '改過的名字', unsynced: { base: cloudMeet.updated_at } })]);
    await saveRaceMeet({ ...cloudMeet, name: '改過的名字' });
    expect(JSON.stringify(cloud.writes)).not.toMatch(/unsynced/);
    expect((await fetchRaceMeets())[0].unsynced).toBeUndefined();
    keepCloudMeet(cloudMeet);
    expect((await fetchRaceMeets())[0].name).toBe('測試盃');
  });
});
