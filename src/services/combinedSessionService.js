// 全能逐項成績（combined_event_sessions，見 migration_v6_20）。
// 每改一格先存這台裝置，再傳雲端；沒網路或資料表還沒建時留在裝置上，之後自動補傳。
// 用 updated_at 判斷別台裝置有沒有改過：不同項目各自保留，同一項不同成績才問教練。
import { mergeSessions } from '../engine/combinedSession';
import { makeUuid } from '../features/results/competitionRecordModel';
import { isSchemaMissingError, isUuid, supabase as defaultClient } from './supabase/core';

export const STORE_KEY = 'mdjh_combined_sessions_v1';
const TABLE = 'combined_event_sessions';
const COLUMNS = ['id', 'athlete_id', 'meet_name', 'start_date', 'division_id', 'marks', 'target', 'total_only', 'status', 'finished_at', 'deleted_at'];
const SAVE_DELAY = 700;
const RETRY_DELAY = 20000;

const pickColumns = (row) => Object.fromEntries(COLUMNS.map((k) => [k, row[k] ?? null]));

export function createCombinedStore({ client = defaultClient, storage = () => window.localStorage, delay = SAVE_DELAY } = {}) {
  // rows：畫面用；base：上次和雲端一致的內容；dirty：還沒傳的；conflicts：等教練選
  let state = { rows: {}, base: {}, dirty: {}, conflicts: {}, sync: client ? 'idle' : 'local', syncedAt: null };
  const listeners = new Set();
  let timer = null;
  let running = null;
  let started = false;
  let retry = null;
  const pushed = new Set(); // 讀雲端的途中剛傳上去的，讀回來的可能是舊的

  const persist = () => {
    try {
      const { rows, base, dirty, conflicts } = state;
      storage().setItem(STORE_KEY, JSON.stringify({ rows, base, dirty, conflicts }));
      return true;
    } catch {
      return false; // 無痕模式：這次開著的時候還在
    }
  };
  const set = (patch) => {
    state = { ...state, ...patch };
    persist();
    listeners.forEach((fn) => fn());
  };
  const readDisk = () => {
    try {
      return JSON.parse(storage().getItem(STORE_KEY) || 'null');
    } catch {
      return null;
    }
  };
  const load = () => {
    const saved = readDisk();
    if (saved?.rows) state = { ...state, rows: saved.rows, base: saved.base || {}, dirty: saved.dirty || {}, conflicts: saved.conflicts || {} };
  };
  const omit = (obj, id) => {
    const { [id]: _gone, ...rest } = obj;
    return rest;
  };

  const schedule = () => {
    if (!client) return;
    clearTimeout(timer);
    timer = setTimeout(() => flush(), delay);
  };

  const upsert = (row) => {
    set({ rows: { ...state.rows, [row.id]: row }, dirty: { ...state.dirty, [row.id]: Date.now() + Math.random() } });
    schedule();
    return row;
  };

  /** 和雲端那一份合併；沒有衝突就回傳 true，可以接著傳 */
  const reconcile = (id, theirs) => {
    const mine = state.rows[id];
    const { merged, conflicts } = mergeSessions(state.base[id], mine, theirs);
    const targetId = theirs.id;
    let { rows, base, dirty } = state;
    if (targetId !== id) {
      rows = omit(rows, id);
      base = omit(base, id);
      dirty = omit(dirty, id);
    }
    set({
      rows: { ...rows, [targetId]: merged },
      base: { ...base, [targetId]: theirs },
      dirty: { ...dirty, [targetId]: Date.now() + Math.random() },
      conflicts: conflicts.length ? { ...state.conflicts, [targetId]: conflicts } : omit(state.conflicts, targetId),
    });
    return conflicts.length === 0;
  };

  const pushOne = async (id, attempt = 0) => {
    const row = state.rows[id];
    const stamp = state.dirty[id];
    if (!row || !stamp || state.conflicts[id]?.length || !isUuid(row.athlete_id)) return;
    const base = state.base[id];
    const payload = pickColumns(row);
    const { data, error } = base
      ? await client.from(TABLE).update(payload).eq('id', id).eq('updated_at', base.updated_at).select('*')
      : await client.from(TABLE).insert(payload).select('*');

    if (error && String(error.code) === '23505' && attempt < 3) {
      // 別台裝置已經開了同一位選手的同一場
      const found = await client.from(TABLE).select('*').eq('athlete_id', row.athlete_id).eq('start_date', row.start_date)
        .eq('division_id', row.division_id).eq('meet_name', row.meet_name).is('deleted_at', null).maybeSingle();
      if (found.error) throw found.error;
      if (!found.data) throw error;
      if (reconcile(id, found.data)) await pushOne(found.data.id, attempt + 1);
      return;
    }
    if (error) throw error;
    if (base && !data?.length) {
      const latest = await client.from(TABLE).select('*').eq('id', id).maybeSingle();
      if (latest.error) throw latest.error;
      if (!latest.data || latest.data.updated_at === base.updated_at) throw Object.assign(new Error('沒有修改權限'), { code: '42501' });
      if (attempt < 3 && reconcile(id, latest.data)) await pushOne(id, attempt + 1);
      return;
    }
    const saved = data?.[0];
    if (!saved) throw new Error('雲端沒有回應');
    pushed.add(id);
    // 傳送途中又改了：留著 dirty，下一輪再傳
    const still = state.dirty[id] !== stamp;
    set({
      base: { ...state.base, [id]: saved },
      rows: still ? state.rows : { ...state.rows, [id]: saved },
      dirty: still ? state.dirty : omit(state.dirty, id),
    });
    if (still) schedule();
  };

  const failure = (err) => (isSchemaMissingError(err) ? 'missing' : String(err?.code) === '42501' ? 'denied' : 'offline');

  function flush() {
    if (!client) return Promise.resolve();
    if (running) return running.then(() => (Object.keys(state.dirty).length && state.sync === 'saved' ? flush() : undefined));
    clearTimeout(timer);
    running = (async () => {
      const ids = Object.keys(state.dirty).filter((id) => !state.conflicts[id]?.length);
      if (!ids.length) return;
      set({ sync: 'saving' });
      let problem = null;
      for (const id of ids) {
        try {
          await pushOne(id);
        } catch (err) {
          problem = failure(err);
          if (problem !== 'denied') break; // 沒網路或沒資料表，其他筆也不會成功
        }
      }
      clearTimeout(retry);
      if (problem === 'offline' && started) retry = setTimeout(() => flush(), RETRY_DELAY);
      set(problem ? { sync: problem } : { sync: 'saved', syncedAt: new Date().toISOString() });
    })().finally(() => {
      running = null;
    });
    return running;
  }

  /** 讀雲端。還沒傳的和正在選的不蓋掉 */
  const refresh = async () => {
    if (!client) return;
    await flush();
    pushed.clear();
    const { data, error } = await client.from(TABLE).select('*').is('deleted_at', null).order('start_date', { ascending: false }).limit(1000);
    if (error) {
      set({ sync: failure(error) });
      return;
    }
    const rows = {};
    const base = {};
    for (const row of data || []) {
      rows[row.id] = row;
      base[row.id] = row;
    }
    for (const id of new Set([...Object.keys(state.dirty), ...pushed])) {
      if (state.rows[id]) rows[id] = state.rows[id];
      if (state.base[id]) base[id] = state.base[id];
      else delete base[id];
    }
    const pending = Object.keys(state.dirty).length > 0;
    set({ rows, base, ...(pending ? {} : { sync: 'saved', syncedAt: new Date().toISOString() }) });
  };

  return {
    subscribe: (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    getState: () => state,
    load,
    flush,
    refresh,
    create: (fields) => {
      const key = (r) => [r.athlete_id, r.start_date, r.division_id, r.meet_name].join('|');
      const row = { target: null, total_only: null, status: 'live', finished_at: null, deleted_at: null, marks: {}, ...fields, id: makeUuid(), meet_name: String(fields.meet_name).trim().slice(0, 80) };
      const twin = Object.values(state.rows).find((r) => !r.deleted_at && key(r) === key(row));
      return twin || upsert(row);
    },
    patch: (id, change) => (state.rows[id] ? upsert({ ...state.rows[id], ...change }) : null),
    setMark: (id, eventId, change) => {
      const row = state.rows[id];
      if (!row) return null;
      return upsert({ ...row, marks: { ...row.marks, [eventId]: { ...(row.marks?.[eventId] || {}), ...change } } });
    },
    /** 同一項兩台填得不一樣：choice 是 mine 或 theirs */
    resolveConflict: (id, eventId, choice) => {
      const list = state.conflicts[id] || [];
      const hit = list.find((c) => c.id === eventId);
      const row = state.rows[id];
      if (!hit || !row) return;
      const marks = { ...row.marks };
      if (hit[choice]) marks[eventId] = hit[choice];
      else delete marks[eventId];
      const rest = list.filter((c) => c.id !== eventId);
      set({ conflicts: rest.length ? { ...state.conflicts, [id]: rest } : omit(state.conflicts, id) });
      upsert({ ...row, marks });
    },
    /** 教練登入後開始：讀裝置、讀雲端，之後連上網路或回到畫面時再同步 */
    start: () => {
      if (started) return;
      started = true;
      load();
      listeners.forEach((fn) => fn());
      refresh().catch(() => set({ sync: 'offline' }));
      const again = () => {
        if (typeof document === 'undefined' || document.visibilityState !== 'hidden') refresh().catch(() => set({ sync: 'offline' }));
      };
      window.addEventListener('online', again);
      document.addEventListener?.('visibilitychange', again);
      window.addEventListener('storage', (e) => {
        if (e.key !== STORE_KEY) return; // 同一台開了兩個分頁
        load();
        listeners.forEach((fn) => fn());
      });
      window.addEventListener('pagehide', () => flush());
    },
  };
}

export const combinedStore = createCombinedStore();
