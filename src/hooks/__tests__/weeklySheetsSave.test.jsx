/**
 * 週課表存檔：存成功才改畫面、沒存成功只說沒有存到、不再寫第二份。
 * 用記憶體裡的假資料庫，從 useWeeklySheets 一路跑到真正送出的請求。
 */
import { renderToString } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { readLegacyWeekly } from '../../utils/weeklyLegacy';
import { applySheetChange } from '../../services/weeklySheetStore';
import { useWeeklySheets } from '../useWeeklySheets';

const db = vi.hoisted(() => {
  const state = { tables: {}, writes: [], fail: [], denied: false };
  const from = (table) => {
    const q = { table, op: 'select', filters: [], one: false };
    const rows = () => (state.tables[table] ||= []);
    const run = () => {
      const isWrite = q.op !== 'select';
      if (isWrite) state.writes.push(`${q.op} ${table}`);
      const at = state.fail.findIndex((f) => f.op === q.op && f.table === table);
      if (at >= 0) {
        const [f] = state.fail[at].times === 1 ? state.fail.splice(at, 1) : [state.fail[at]];
        return { data: null, error: f.error };
      }
      const hit = (r) => q.filters.every((f) => f(r));
      let out = [];
      if (q.op === 'select') out = rows().filter(hit);
      if (q.op === 'update') {
        out = state.denied ? [] : rows().filter(hit); // 權限不足時，資料庫不報錯，只改到 0 筆
        out.forEach((r) => Object.assign(r, q.body));
      }
      if (q.op === 'delete') {
        out = rows().filter(hit);
        state.tables[table] = rows().filter((r) => !hit(r));
      }
      if (q.op === 'upsert') {
        if (state.denied) return { data: null, error: { code: '42501', message: 'row-level security' } };
        const keys = q.conflict.split(',');
        for (const x of [q.body].flat()) {
          const old = rows().find((r) => keys.every((k) => r[k] === x[k]));
          if (old) Object.assign(old, x);
          else rows().push({ ...(table === 'weekly_plan_sheets' ? { deleted_at: null } : {}), ...x });
          out.push(old || rows().at(-1));
        }
      }
      out = JSON.parse(JSON.stringify(out));
      return { data: q.one ? out[0] : out, error: null };
    };
    const api = {
      select: () => api,
      order: () => api,
      limit: () => api,
      single: () => ((q.one = true), api),
      eq: (k, v) => (q.filters.push((r) => r[k] === v), api),
      is: (k, v) => (q.filters.push((r) => (r[k] ?? null) === v), api),
      in: (k, v) => (q.filters.push((r) => v.includes(r[k])), api),
      update: (body) => (Object.assign(q, { op: 'update', body }), api),
      delete: () => (Object.assign(q, { op: 'delete' }), api),
      upsert: (body, { onConflict }) => (Object.assign(q, { op: 'upsert', body, conflict: onConflict }), api),
      then: (ok, bad) => Promise.resolve().then(run).then(ok, bad),
    };
    return api;
  };
  return { state, from };
});
vi.mock('../../services/supabase/core', async (load) => ({ ...(await load()), isSupabaseConfigured: true, supabase: { from: db.from } }));

const id = (kind, n) => `${kind}0000000-0000-4000-8000-00000000000${n}`;
const [甲, 乙, 丙] = [1, 2, 3].map((n) => id('a', n));
const [S1, S2, NEW] = [1, 2, 9].map((n) => id('b', n));
const WEEK = '2026-12-28';
const people = [[甲, '測試甲'], [乙, '測試乙'], [丙, '測試丙']].map(([i, name]) => ({ id: i, name, groupId: 'distance' }));
const sheet = (i, title) => ({ id: i, weekStart: WEEK, title });
const row = (i, title) => ({ id: i, week_start: WEEK, title, payload: null, deleted_at: null });
const seat = (athlete, sheetId) => ({ athlete_id: athlete, week_start: WEEK, sheet_id: sheetId });
const local = (athleteId, sheetId) => ({ athleteId, weekStart: WEEK, sheetId });
const who = (sheetId) => (db.state.tables.weekly_plan_assignments || []).filter((r) => r.sheet_id === sheetId).map((r) => r.athlete_id).sort();
const cloud = (i) => db.state.tables.weekly_plan_sheets.find((r) => r.id === i);
const NET = { message: 'TypeError: Failed to fetch' };
const failOn = (op, table, error = NET, times = Infinity) => db.state.fail.push({ op, table, error, times });

let api;
let calls;
let apiRef;
function mount(over = {}) {
  calls = Object.fromEntries(['pushUndo', 'addToTrash', 'removeFromTrash', 'showToast'].map((n) => [n, vi.fn()]));
  calls.addToTrash.mockReturnValue({ trashKey: 'k' });
  apiRef = { current: null };
  function Probe() {
    api = useWeeklySheets({
      initialSheets: [sheet(S1, '課表一'), sheet(S2, '課表二')],
      initialAssignments: [local(甲, S1), local(乙, S1), local(丙, S2)],
      weeklyPlan: null, weeklyHistory: [], athletes: people, apiRef, ...calls, ...over,
    });
    return null;
  }
  renderToString(<Probe />);
}
beforeEach(() => {
  Object.assign(db.state, {
    writes: [], fail: [], denied: false,
    tables: {
      weekly_plan_sheets: [row(S1, '課表一'), row(S2, '課表二')],
      weekly_plan_assignments: [seat(甲, S1), seat(乙, S1), seat(丙, S2)],
      app_config: [],
    },
  });
  mount();
});
const toasts = () => calls.showToast.mock.calls;
const undo = () => calls.pushUndo.mock.calls.at(-1)[0];
const LOST = [['沒有存到，請再試一次', 'error']];

describe('發布', () => {
  it('成功：寫進正本、可以復原，不再寫第二份', async () => {
    const saved = await api.saveWeeklySheetAndAssignments({ sheet: sheet(S1, '新名稱'), athleteIds: [甲, 丙] });
    expect(saved.title).toBe('新名稱');
    expect(cloud(S1).title).toBe('新名稱');
    expect([who(S1), who(S2)]).toEqual([[甲, 丙], []]);
    expect(db.state.tables.app_config).toEqual([]);
    expect(toasts()).toEqual([]);

    await undo().undoFn();
    expect(cloud(S1).title).toBe('課表一');
    expect([who(S1), who(S2)]).toEqual([[甲, 乙], [丙]]);
    await undo().redoFn();
    expect([cloud(S1).title, who(S1), who(S2)]).toEqual(['新名稱', [甲, 丙], []]);
  });

  it.each([
    ['斷線', NET, '沒有存到，請再試一次'],
    ['伺服器 500', { code: 'XX000', message: 'x' }, '沒有存到，請再試一次'],
    ['沒有權限', { code: '42501', message: 'x' }, '沒有存到：這個帳號不能改週課表'],
    ['資料表不見', { code: 'PGRST205', message: 'x' }, '沒有存到，請再試一次'],
  ])('%s：只說一次沒有存到，沒有成功提示，也不能復原', async (_n, error, text) => {
    failOn('upsert', 'weekly_plan_sheets', error);
    expect(await api.saveWeeklySheetAndAssignments({ sheet: sheet(S1, '新名稱'), athleteIds: [甲] })).toBeNull();
    expect(toasts()).toEqual([[text, 'error']]);
    expect(calls.pushUndo).not.toHaveBeenCalled();
    expect([cloud(S1).title, who(S1)]).toEqual(['課表一', [甲, 乙]]);
  });

  it('內容寫進去、名單沒寫進去：改回原本的內容，算沒存到', async () => {
    failOn('upsert', 'weekly_plan_assignments', NET, 1);
    expect(await api.saveWeeklySheetAndAssignments({ sheet: sheet(S1, '新名稱'), athleteIds: [甲, 乙, 丙] })).toBeNull();
    expect(toasts()).toEqual(LOST);
    expect([cloud(S1).title, who(S1), who(S2)]).toEqual(['課表一', [甲, 乙], [丙]]);
  });

  it('新課表第一次沒存成功，再按一次：雲端只有一份，而且看得到', async () => {
    failOn('upsert', 'weekly_plan_assignments', NET, 1);
    expect(await api.saveWeeklySheetAndAssignments({ sheet: { weekStart: WEEK, title: '全新' }, athleteIds: [丙] })).toBeNull();
    const saved = await api.saveWeeklySheetAndAssignments({ sheet: { weekStart: WEEK, title: '全新' }, athleteIds: [丙] });
    const rows = db.state.tables.weekly_plan_sheets.filter((r) => r.title === '全新');
    expect(rows).toHaveLength(1);
    expect([rows[0].id, rows[0].deleted_at]).toEqual([saved.id, null]);
    expect(who(saved.id)).toEqual([丙]);
    // 下一份新課表要是新的一份，不能蓋掉剛剛那份
    const next = await api.saveWeeklySheetAndAssignments({ sheet: { weekStart: WEEK, title: '再一份' }, athleteIds: [乙] });
    expect(next.id).not.toBe(saved.id);
  });

  it('復原新發布的一份：移到別份的人回到原本那份', async () => {
    await api.saveWeeklySheetAndAssignments({ sheet: sheet(NEW, '全新'), athleteIds: [乙, 丙] });
    expect([who(S1), who(S2), who(NEW)]).toEqual([[甲], [], [乙, 丙]]);
    await undo().undoFn();
    expect([who(S1), who(S2)]).toEqual([[甲, 乙], [丙]]);
    expect(cloud(NEW).deleted_at).toBeTruthy();
  });

  it('復原時沒存成功：丟出錯誤，讓復原留著可以再按', async () => {
    await api.saveWeeklySheetAndAssignments({ sheet: sheet(S1, '新名稱'), athleteIds: [甲, 乙] });
    failOn('upsert', 'weekly_plan_sheets', NET, 1);
    await expect(undo().undoFn()).rejects.toThrow('沒有存到，請再試一次');
    await undo().undoFn();
    expect(cloud(S1).title).toBe('課表一');
  });
});

describe('刪除和還原', () => {
  it('成功：進垃圾桶，復原後課表和名單都回來', async () => {
    expect(await api.deleteWeeklySheet(S1)).toBe(true);
    expect(cloud(S1).deleted_at).toBeTruthy();
    expect(calls.addToTrash).toHaveBeenCalledTimes(1);
    await undo().undoFn();
    expect([cloud(S1).deleted_at, who(S1)]).toEqual([null, [甲, 乙]]);
    expect(calls.removeFromTrash).toHaveBeenCalledWith('k');
    expect(db.state.tables.app_config).toEqual([]);
  });

  it.each([
    ['斷線', () => failOn('update', 'weekly_plan_sheets'), '沒有存到，請再試一次'],
    ['沒有權限（資料庫不報錯，只改到 0 筆）', () => { db.state.denied = true; }, '沒有存到：這個帳號不能改週課表'],
  ])('%s：不進垃圾桶、不能復原', async (_n, arrange, text) => {
    arrange();
    expect(await api.deleteWeeklySheet(S1)).toBe(false);
    expect(toasts()).toEqual([[text, 'error']]);
    expect([calls.addToTrash, calls.pushUndo].map((f) => f.mock.calls.length)).toEqual([0, 0]);
  });

  it('雲端早就沒有這一份：當作刪好了，不會卡住', async () => {
    db.state.tables.weekly_plan_sheets.shift();
    expect(await api.deleteWeeklySheet(S1)).toBe(true);
  });

  it('連按兩下只刪一次', async () => {
    expect((await Promise.all([api.deleteWeeklySheet(S1), api.deleteWeeklySheet(S1)])).sort()).toEqual([false, true]);
    expect(calls.addToTrash).toHaveBeenCalledTimes(1);
  });

  it('從垃圾桶還原：沒存成功會丟出錯誤；雲端已經沒有那份就整份寫回去', async () => {
    failOn('update', 'weekly_plan_sheets', NET, 1);
    await expect(apiRef.current.restoreWeeklySheet(sheet(NEW, '舊的'), [local(丙, NEW)])).rejects.toThrow('沒有存到');
    await apiRef.current.restoreWeeklySheet(sheet(NEW, '舊的'), [local(丙, NEW)]);
    expect([cloud(NEW).title, who(NEW)]).toEqual(['舊的', [丙]]);
  });
});

describe('單獨排、從課表庫排入', () => {
  it('單獨排沒存成功：回傳 null，原本那份的名單不變', async () => {
    failOn('upsert', 'weekly_plan_sheets');
    expect(await api.splitAthleteFromWeeklySheet(S1, 甲)).toBeNull();
    expect(toasts()).toEqual(LOST);
    expect(who(S1)).toEqual([甲, 乙]);
  });

  it('單獨排成功：只有他換到新的一份', async () => {
    const saved = await api.splitAthleteFromWeeklySheet(S1, 甲);
    expect([who(saved.id), who(S1)]).toEqual([[甲], [乙]]);
  });

  it.each([['排進現有的一份', { targetSheetId: S1 }], ['幫選手開新的一份', { targetAthleteIds: [丙] }]])('%s，沒存成功：不說已排入', async (_n, target) => {
    failOn('upsert', 'weekly_plan_sheets');
    expect(await api.assignWorkoutToSheetOrAthletes({ workoutId: 'w', workoutName: '虛構課', weekStart: WEEK, ...target })).toBeNull();
    expect(toasts()).toEqual(LOST);
  });
});

describe('讀雲端', () => {
  const backup = { weekly_plan_state: { sheets: [sheet(NEW, '備份那份')], assignments: [local(甲, NEW)] } };
  // 讀進來的東西畫面才看得到，這裡直接看最後設定成什麼
  const load = async (over) => {
    const got = {};
    vi.resetModules();
    vi.doMock('react', async (orig) => {
      const React = await orig();
      let n = 0;
      return { ...React, useState: (init) => { const name = ['sheets', 'assignments'][n++]; return [typeof init === 'function' ? init() : init, (v) => { if (name) got[name] = v; }]; }, useRef: (v) => ({ current: v }), useCallback: (f) => f };
    });
    const { useWeeklySheets: hook } = await import('../useWeeklySheets');
    await hook({ athletes: people, ...over }).hydrateWeeklySheetsFromCloud({ cloudConfig: backup, loadedAthletes: people });
    vi.doUnmock('react');
    vi.resetModules();
    return got.sheets?.map((s) => s.title);
  };

  it('正本有東西就只看正本', async () => expect(await load()).toEqual(['課表一', '課表二']));
  it('正本從來沒存過：教練讀舊備份', async () => {
    db.state.tables.weekly_plan_sheets = [];
    expect(await load()).toEqual(['備份那份']);
  });
  it('正本全部刪掉了：是空的，刪掉的課表不會從舊備份跑回來', async () => {
    db.state.tables.weekly_plan_sheets.forEach((r) => { r.deleted_at = '2026-12-30'; });
    expect(await load()).toEqual([]);
  });
  it('選手讀到空的：就是還沒排，不看舊備份', async () => {
    db.state.tables.weekly_plan_sheets = [];
    expect(await load({ isAthleteSession: true })).toEqual([]);
  });
  it('還沒有這兩張表：讀舊備份，發布也存在那裡', async () => {
    failOn('select', 'weekly_plan_sheets', { code: 'PGRST205', message: 'x' });
    expect(await load()).toEqual(['備份那份']);
    await api.hydrateWeeklySheetsFromCloud({ cloudConfig: {}, loadedAthletes: people });
    expect(await api.saveWeeklySheetAndAssignments({ sheet: sheet(S1, '新名稱'), athleteIds: [甲] })).toBeTruthy();
    expect(db.state.tables.app_config[0].key).toBe('weekly_plan_state');
    expect(db.state.tables.app_config[0].value.sheets.map((s) => s.title)).toEqual(['新名稱', '課表二']);
  });
});

describe('舊版單張課表和歷史週', () => {
  it('先讀新的，沒有才讀舊的，兩樣分開判斷', () => {
    const old = { weeklyPlan: { title: '舊' }, weeklyHistory: [{ id: 'h1' }] };
    expect(readLegacyWeekly({ weekly_plan_state: old })).toEqual(old);
    expect(readLegacyWeekly({ weekly_plan_state: old, weekly_plan_legacy: { weeklyPlan: { title: '新' }, weeklyHistory: [] } })).toEqual({ weeklyPlan: { title: '新' }, weeklyHistory: [] });
    expect(readLegacyWeekly({ weekly_plan_state: old, weekly_plan_legacy: { weeklyPlan: { title: '新' } } }).weeklyHistory).toEqual([{ id: 'h1' }]);
    expect(readLegacyWeekly(undefined)).toEqual({ weeklyPlan: null, weeklyHistory: null });
  });
});

it('套用變更不會改到原本的資料，也不會動到別週', () => {
  const other = { athleteId: 甲, weekStart: '2026-12-21', sheetId: S2 };
  const now = Object.freeze({ sheets: Object.freeze([sheet(S1, 'x')]), assignments: Object.freeze([local(甲, S1), other]) });
  const next = applySheetChange(now, { remove: [S1] });
  expect(next).toEqual({ sheets: [], assignments: [other] });
});
