/**
 * 黃金測試（三）：本機存檔（src/utils/storage.js）的讀、寫、升級、備份。
 * 說明與更新方式同 goldenWorkouts.test.js：npx vitest run src/__tests__/golden -u
 *
 * 不重複記：workouts 只記存檔裡自己有的那幾份；後面補上的內建課表只確認等於 mergeBuiltinWorkouts 的結果。
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildWeeklyTemplate } from '../../data/defaultWeeklyPlan';
import { ALL_DEFAULT_WORKOUTS } from '../../data/defaultWorkouts';
import { mergeBuiltinWorkouts } from '../../features/workouts/builtinWorkouts';
import * as storage from '../../utils/storage';
import { FIXED_NOW, RAW_ATHLETES } from './goldenAthletes';
import { fullAthlete, fullConfig, fullLog } from './goldenFullData';
import { linesOf, matchGolden } from './goldenFormat';

const { DEFAULT_APP_CONFIG, SCHEMA_VERSION, STORAGE_KEY, exportBackupJson, loadAppState, normalizeAppConfig, normalizeExamWeeks, normalizeTeamCalendarEvents, saveAppState, stripDemoDataFromAthlete, validateBackupPayload } = storage;

const customWorkout = {
  id: 'my-1', code: '自1', name: '虛構自訂課', goal: 'speed', phases: ['GPP'], schemaVersion: 2,
  blocks: [{ id: 'my-1-b1', type: 'run', title: '虛構主課', fatigueRule: 'reduce', unit: 'dist', distanceM: 150, sets: 2, reps: 3, repRestSec: 100, setRestSec: 200, intensityMode: 'MSS', lowPct: 90, highPct: 95 }],
  segments: [{ label: '虛構主課', mode: 'MSS', lowPct: 0.9, highPct: 0.95, unitType: 'dist', unitVal: 150 }],
  structure: { sets: 2, reps: 3 },
};
const editedBuiltin = { ...ALL_DEFAULT_WORKOUTS[0], name: '教練改過名字的內建課' };

/** 一週課表：段落都帶固定 id，才不會補上亂數 */
function weekOf(tag, title, phaseNote = `${tag} 備註`) {
  const empty = buildWeeklyTemplate('clean_empty');
  return {
    title, targetPhase: 'COMP', phaseNote,
    days: empty.days.map((d, i) => (i !== 1 ? d : {
      dayKey: d.dayKey, sessionCount: 1, restNote: `${tag} 休息說明`,
      sessions: [{
        id: `${tag}-slot`, periodLabel: '晨練', startTime: '06:40', lenMin: 75, auto: true,
        blocks: [
          { id: `${tag}-b1`, category: 'warmup', mode: 'custom', customTitle: `${tag} 熱身`, distanceM: 800, durationMin: 11, intensityType: 'low' },
          { id: `${tag}-b2`, category: 'main', mode: 'workout', workoutId: 'my-1', readiness: 'fatigued', note: `${tag} 提醒`, plannedReps: 5, expectedRpe: 7 },
        ],
      }],
    })),
  };
}

/** 一份什麼都有的存檔；裡面混了舊版示範資料，看得出哪個版本會清掉 */
const savedState = (schemaVersion) => ({
  schemaVersion,
  updatedAt: '2026-01-01T00:00:00.000Z',
  trainingGroups: [
    { id: 'sprint', name: '改名短跑組', shortName: '短', color: 'cyan', defaultEvents: ['100m'], primaryMetrics: ['GCT'], sortOrder: 7 },
    { id: 'throws', name: '投擲組', color: '不存在的顏色' },
  ],
  athletes: [
    { ...fullAthlete, gear: [...fullAthlete.gear, { id: 'shoe-1', name: '示範鞋' }], trainingLog: [fullLog, { id: 'hzc-l1', date: '2026-01-02', note: '示範紀錄' }] },
    { id: 'a2', name: '測試庚', gear: [], trainingLog: [], pmcInitial: { ctl: 66, atl: 64 } },
  ],
  workouts: [customWorkout, editedBuiltin],
  selectedAthleteId: 'a2',
  weeklyPlan: weekOf('wp', '專項準備期 (SPP) 標準週課表', '主課間隔 48 小時安排，兼顧最大攝氧功率與專項速度耐力'),
  weeklyHistory: [
    { id: 'hist-w1', savedAt: '2025-12-01', plan: weekOf('hist-demo', '示範歷週') },
    { id: 'hist-mine', savedAt: '2026-02-01', plan: weekOf('hist', '我的歷週') },
  ],
  weeklySheets: [{ id: 'sheet-1', weekStart: '2026-03-16', name: '虛構分頁', status: 'published', payload: weekOf('sheet', '虛構分頁課表') }],
  weeklyAssignments: [{ athleteId: 'a2', weekStart: '2026-03-16', sheetId: 'sheet-1', assignedAt: '2026-03-15T00:00:00.000Z' }],
  appConfig: fullConfig,
  completedSessions: {
    'a2:2026-03-16:mon:s1': { done: true, rpe: 6 },
    'a2:tue:s2': { done: true, weekStart: '2026-03-09' },
    'a2:wed:s3': { done: true },
  },
});

/** 讀出來的狀態：課表確認過就換成存檔自己那幾份 */
function stateLines(state, savedWorkouts) {
  const { workouts, ...rest } = state;
  expect(workouts).toEqual(mergeBuiltinWorkouts(savedWorkouts));
  return linesOf({ ...rest, 存檔自己的課表: workouts.slice(0, savedWorkouts === ALL_DEFAULT_WORKOUTS ? 0 : savedWorkouts.length), 課表總數: workouts.length }, '狀態');
}

let store;
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(FIXED_NOW);
  store = new Map();
  vi.stubGlobal('window', { localStorage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) } });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
const put = (value) => store.set(STORAGE_KEY, typeof value === 'string' ? value : JSON.stringify(value));

describe('讀回本機存檔', () => {
  it('存檔的 key 和版本', async () => {
    await matchGolden(linesOf({ STORAGE_KEY, SCHEMA_VERSION }), 'storage/keys.txt');
  });

  it.each([['第5版', 5], ['第7版', 7], ['現行版', SCHEMA_VERSION]])('%s 的完整存檔', async (_name, version) => {
    const saved = savedState(version);
    put(saved);
    await matchGolden(stateLines(loadAppState(), saved.workouts), `storage/load-schema-${version === SCHEMA_VERSION ? 'current' : version}.txt`);
  });

  it('只有舊示範選手：第 5 版換成現在的示範選手，第 6 版以後照留', async () => {
    const lines = [5, 6].flatMap((schemaVersion) => {
      put({ schemaVersion, athletes: [{ id: 'ath-chen-speed-800', name: '測試辛' }, { id: 'ath-lin-endur-1500', name: '測試壬' }] });
      const { athletes, selectedAthleteId } = loadAppState();
      return linesOf({ ids: athletes.map((a) => a.id), selectedAthleteId }, `第${schemaVersion}版`);
    });
    await matchGolden(lines, 'storage/load-demo-athletes.txt');
  });

  it('示範週課表只有標題、說明都一樣才清掉；第 8 版以後不清', async () => {
    const title = '專項準備期 (SPP) 標準週課表';
    const note = '主課間隔 48 小時安排，兼顧最大攝氧功率與專項速度耐力';
    const cases = [[7, title, note], [7, title, '教練改過'], [7, '教練改過', note], [8, title, note]];
    await matchGolden(cases.map(([schemaVersion, t, n]) => {
      put({ schemaVersion, weeklyPlan: weekOf('wp', t, n) });
      const plan = loadAppState().weeklyPlan;
      return `第${schemaVersion}版｜${t}｜${n} → ${plan.title}｜星期二 ${plan.days[1].sessionCount} 堂`;
    }), 'storage/load-demo-plan.txt');
  });

  it('第 8 版的存檔不再清示範資料；第 7 版三筆示範歷週都清掉', async () => {
    const lines = [7, 8].flatMap((schemaVersion) => {
      put({ schemaVersion, athletes: [{ id: 'a', name: '測試甲', gear: [{ id: 'shoe-1' }] }], weeklyHistory: ['hist-w1', 'hist-w2', 'hist-w3', 'hist-w4'].map((id) => ({ id, plan: weekOf('h', '歷週') })) });
      const { athletes, weeklyHistory } = loadAppState();
      return linesOf({ 鞋: athletes[0].gear.map((g) => g.id), 歷週: weeklyHistory.map((h) => h.id) }, `第${schemaVersion}版`);
    });
    await matchGolden(lines, 'storage/load-demo-by-version.txt');
  });

  it('只有一位選手、一份課、一個組別也照讀照存；選手欄位壞掉換成示範選手', async () => {
    const pick = ({ athletes, workouts, trainingGroups }) => ({ 選手: athletes.map((a) => a.id), 第一份課: workouts[0].id, 組別: trainingGroups.map((g) => g.id) });
    const one = { schemaVersion: SCHEMA_VERSION, athletes: [{ id: 'a', name: '測試甲' }], workouts: [customWorkout], trainingGroups: [{ id: 'g', name: '唯一一組' }] };
    put(one);
    const single = pick(loadAppState());
    saveAppState(one);
    const written = JSON.parse(store.get(STORAGE_KEY)).trainingGroups;
    const others = { workouts: [customWorkout], trainingGroups: [{ id: 'g', name: '唯一一組' }] }; // 選手沒有了，其他資料要留著
    put({ schemaVersion: 5, athletes: 'x', ...others });
    const broken = pick(loadAppState());
    put({ schemaVersion: SCHEMA_VERSION, athletes: [], ...others });
    await matchGolden(linesOf({ 讀回: single, 寫出的組別: written, 選手壞掉: broken, 選手是空的: pick(loadAppState()) }), 'storage/load-single-items.txt');
  });

  it('存檔缺東西或型別不對時補預設', async () => {
    put({ schemaVersion: SCHEMA_VERSION, trainingGroups: [], athletes: [], workouts: [], selectedAthleteId: '不存在', weeklyPlan: { days: [] }, weeklyHistory: 'x', weeklySheets: null, weeklyAssignments: {}, completedSessions: 'x' });
    const { appConfig, ...rest } = loadAppState();
    expect(appConfig).toEqual(normalizeAppConfig({}));
    await matchGolden(stateLines(rest, ALL_DEFAULT_WORKOUTS), 'storage/load-empty-parts.txt');
  });

  it('壞掉的 JSON、空字串、讀不到 localStorage：都等於全新的狀態', () => {
    const fresh = loadAppState();
    for (const bad of ['{"schemaVersion":9,"athletes":[', 'null', '']) {
      put(bad);
      expect(loadAppState(), bad).toEqual(fresh);
    }
    vi.stubGlobal('window', { localStorage: { getItem: () => { throw new Error('不能讀'); } } });
    expect(loadAppState()).toEqual(fresh);
  });
});

describe('寫出本機存檔', () => {
  it('完整狀態、缺欄位時寫出的內容', async () => {
    const { schemaVersion: _v, updatedAt: _u, ...state } = savedState(SCHEMA_VERSION);
    saveAppState({ ...state, 不該存的欄位: 1 });
    expect([...store.keys()]).toEqual([STORAGE_KEY]);
    const full = JSON.parse(store.get(STORAGE_KEY));
    saveAppState({ athletes: [], workouts: [], selectedAthleteId: null, weeklyPlan: null, weeklyHistory: [], trainingGroups: [], weeklySheets: 'x', weeklyAssignments: null });
    const { appConfig, ...bare } = JSON.parse(store.get(STORAGE_KEY));
    expect(appConfig).toEqual(JSON.parse(JSON.stringify(normalizeAppConfig({}))));
    await matchGolden(['## 完整', ...linesOf(full, '存檔'), '', '## 缺欄位（appConfig 等於預設）', ...linesOf(bare, '存檔')], 'storage/save.txt');
  });

  it('存了再讀，內容不變', () => {
    put(savedState(SCHEMA_VERSION));
    const first = loadAppState();
    saveAppState(first);
    expect(loadAppState()).toEqual(first);
  });

  it('容量滿了不會丟錯', () => {
    vi.stubGlobal('window', { localStorage: { setItem: () => { throw new Error('滿了'); } } });
    expect(() => saveAppState({ athletes: [] })).not.toThrow();
  });
});

describe('後台設定', () => {
  it('每個 key 都給非預設值', async () => {
    const defaults = normalizeAppConfig({});
    const out = normalizeAppConfig(fullConfig);
    // 自己檢查有沒有漏：以後新增設定，這裡會提醒把 goldenFullData.js 補上
    const nested = ['athlete_ui', 'thresholds', 'watch_sync_rules', 'coach_ui_layout', 'chart_presets', 'font_scale'];
    const same = Object.keys(defaults).flatMap((k) => (nested.includes(k)
      ? Object.keys(defaults[k]).filter((x) => JSON.stringify(defaults[k][x]) === JSON.stringify(out[k][x])).map((x) => `${k}.${x}`)
      : JSON.stringify(defaults[k]) === JSON.stringify(out[k]) ? [k] : []));
    expect(same, '這些設定和預設值一樣，請給不同的值').toEqual(['qualifying_standards_version']);
    await matchGolden(linesOf(out, '設定'), 'storage/config-full.txt');
  });

  it('預設值常數本身', async () => {
    const { qualifying_standards, qualifying_standards_116, qualifying_standards_115, ...rest } = DEFAULT_APP_CONFIG;
    expect(normalizeAppConfig({})).toMatchObject({ qualifying_standards, qualifying_standards_116, qualifying_standards_115 }); // 內容已記在 appConfig.txt
    expect([qualifying_standards, qualifying_standards_116, qualifying_standards_115].every(Boolean)).toBe(true);
    await matchGolden(linesOf(rest, '預設'), 'storage/config-default-constant.txt');
  });

  it('不合理的值、邊界值、舊標籤', async () => {
    const cases = {
      門檻太小: { thresholds: { readiness_alert: 19, acwr_warning: 0, acwr_danger: -1, dew_point_alert: 'x', hrv_sd_multiplier: 0, hrv_min_pct_band: 0, hrv_window_days: 6 } },
      門檻剛好: { thresholds: { readiness_alert: 20, acwr_warning: '1.1', dew_point_alert: 0, hrv_window_days: 7 } },
      版面亂填: { coach_ui_layout: { sidebarMode: 'x', headerDensity: 'x', tableDensity: 'x', fontPreset: 'x', workoutViewMode: 'x', gridColumns: 5, visibleWorkoutColumns: [], dashboardWidgets: 'x' } },
      手錶亂填: { watch_sync_rules: { allowed_activity_types: [], default_sync_days: 0, auto_show_audit_drawer: 0 } },
      門檻小於一: { thresholds: { readiness_alert: Infinity, acwr_warning: 0.8, acwr_danger: 0.9, hrv_sd_multiplier: 0.5 } },
      門檻是零: { thresholds: { acwr_danger: 0 } },
      只選一項: { watch_sync_rules: { allowed_activity_types: ['Run'], default_sync_days: 1 }, shoe_options: ['只有一雙'], coach_ui_layout: { visibleWorkoutColumns: ['name'] } },
      版面第一種: { coach_ui_layout: { sidebarMode: 'expanded', headerDensity: 'full', tableDensity: 'ultra_compact', fontPreset: 'editorial', workoutViewMode: 'table', gridColumns: 2 } },
      版面第二種: { coach_ui_layout: { sidebarMode: 'collapsed', headerDensity: 'hidden', tableDensity: 'compact', fontPreset: 'precision', gridColumns: 3 } },
      應該是物件卻是文字: { team_records: 'xy', custom_labels: 'xy', race_day_cues: 'xy', chart_presets: 'xy', qualifying_standards_116: 'xy', qualifying_standards_115: 'xy' },
      應該是物件卻是數字: { team_records: 7, custom_labels: 7, qualifying_standards_116: 0, qualifying_standards_115: 0 },
      標準是null: { qualifying_standards_116: null, qualifying_standards_115: null },
      標準是空的: { qualifying_standards_version: fullConfig.qualifying_standards_version, qualifying_standards: [] },
      標準不是清單: { qualifying_standards_version: fullConfig.qualifying_standards_version, qualifying_standards: 'xy' },
      很長的測驗項目: { test_day_items: [{ id: 'i'.repeat(90), name: '名'.repeat(70), unit: 'u'.repeat(30) }] },
      型別不對: { site_brand: { title: '  ' }, track_length_m: 250, shoe_options: [], competitions: {}, team_records: [], qualifying_standards_116: [], qualifying_standards_115: [], custom_labels: [], font_scale: 'x', ui_mode: 'x', test_day_items: 'x', custom_markers: 'x', custom_marker_drills: 'x', feature_flags: 'x', consent_template: 'x' },
      舊標籤搬過來: { custom_labels: { nav_workouts: '舊標籤', nav_overview: '舊名單', 不認得: 'x' } },
      標準版本不同: { qualifying_standards_version: '舊版', qualifying_standards: [{ event: '800m', mark: '2:01.00' }] },
    };
    const base = new Set(linesOf(normalizeAppConfig({}), '設定'));
    const lines = Object.entries(cases).flatMap(([name, raw]) => {
      const diff = linesOf(normalizeAppConfig(raw), '設定').filter((l) => !base.has(l));
      return [`## ${name}（只列和預設不同的欄位）`, ...(diff.length ? diff : ['（全部等於預設）']), ''];
    });
    lines.push(`測驗項目最多 ${normalizeAppConfig({ test_day_items: Array.from({ length: 120 }, (_, i) => ({ name: `第${i}項` })) }).test_day_items.length} 項`);
    for (const raw of [undefined, null, 'x']) expect(normalizeAppConfig(raw)).toEqual(normalizeAppConfig({}));
    await matchGolden(lines, 'storage/config-odd-values.txt');
  });
});

describe('整理資料的小函式', () => {
  it('考試週', async () => {
    const day = (i) => new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10);
    const many = normalizeExamWeeks(Array.from({ length: 35 }, (_, i) => ({ start: day(34 - i) })));
    await matchGolden([
      ...linesOf(normalizeExamWeeks([
        { start: '2026-06-01T08:00', end: '2026-06-03', label: '  段考  ' }, { start: '2026-05-01' }, { start: '2026-04-10', end: '2026-04-09' },
        { start: '壞日期' }, null, { start: '2026-07-01', end: '2026-07-02T08:00', label: '  ' }, { start: '2026-03-01', end: '2026-03-02', label: '一二三四五六七八九十一二三四五六七八九十超過' },
      ]), '考試週'),
      ...linesOf({ 筆數: many.length, 第一筆: many[0], 最後一筆: many.at(-1), 不是陣列: normalizeExamWeeks('x') }, '35筆'),
    ], 'storage/exam-weeks.txt');
  });

  it('隊務行事曆', async () => {
    const types = ['stop_practice', 'camp', 'time_trial', 'physio', 'personal_task', 'meeting', 'note', '不存在'];
    const groups = ['all', 'sprint', 'distance', 'jumps', '不存在'];
    const many = normalizeTeamCalendarEvents(Array.from({ length: 305 }, (_, i) => ({ date: '2026-01-01', title: `第${i}筆` })));
    await matchGolden([
      ...linesOf(normalizeTeamCalendarEvents(types.map((type, i) => ({ id: `t${i}`, type, title: `虛構${i}`, startDate: `2026-04-0${8 - i}` }))), '類型'),
      ...linesOf(normalizeTeamCalendarEvents(groups.map((groupId, i) => ({ id: `g${i}`, groupId, date: '2026-04-01' }))), '組別'),
      ...linesOf(normalizeTeamCalendarEvents([
        { date: '2026-05-05', title: ' ', athleteIds: [' a1 ', 'a1', null, 2], note: ` ${'長'.repeat(170)}` },
        { startDate: '2026-05-09', endDate: '2026-05-01', title: '字'.repeat(45) }, { startDate: '壞' }, { startDate: '2026-05-08', endDate: '壞' }, { startDate: '壞', endDate: '2026-05-08' }, null, { startDate: '2026-05-06T10:00', endDate: '2026-05-07T10:00' },
      ]), '邊界'),
      ...linesOf({ 筆數: many.length, 最後一筆: many.at(-1), 不是陣列: normalizeTeamCalendarEvents('x') }, '305筆'),
    ], 'storage/calendar-events.txt');
  });

  it('清掉舊示範資料', async () => {
    const pairs = [[66, 64], [54, 52], [46, 45], [48, 46], [44, 43], [42, 41], [38, 37], [66, 52], [50, 50], ...[66, 54, 46, 48, 44, 42, 38].map((ctl) => [ctl, 1])];
    const demoIds = ['shoe-1', 'shoe-2', 'shoe-3', 'hzc-shoe-1', 'hzc-shoe-2', 'hzh-shoe-1', 'hzh-shoe-2', 'hyr-shoe-1', 'hyr-shoe-2', 'cxy-shoe-1', 'cxy-shoe-2', 'yyj-shoe-1', 'yyj-shoe-2', 'shoe-4'];
    const logIds = ['hzc-l1', 'hzc-l2', 'hzc-l3', 'hzh-l1', 'hzh-l2', 'hzh-l3', 'hyr-l1', 'hyr-l2', 'cxy-l1', 'cxy-l2', 'yyj-l1', 'yyj-l2', 'yyj-l3'];
    const toRows = (ids) => ids.map((id) => ({ id }));
    await matchGolden([
      ...pairs.map(([ctl, atl]) => `體能初值 ${ctl}/${atl} → ${JSON.stringify(stripDemoDataFromAthlete({ id: 'a', pmcInitial: { ctl, atl } }).pmcInitial)}`),
      `有自己的紀錄時 66/64 → ${JSON.stringify(stripDemoDataFromAthlete({ id: 'a', pmcInitial: { ctl: 66, atl: 64 }, trainingLog: [{ id: 'mine' }] }).pmcInitial)}`,
      ...linesOf(stripDemoDataFromAthlete({ id: 'a', name: '測試甲', gear: [...toRows(demoIds), null], trainingLog: [...toRows(logIds), null] }), '清掉後'),
      ...linesOf([stripDemoDataFromAthlete(null), stripDemoDataFromAthlete('x'), stripDemoDataFromAthlete({})], '特殊輸入'),
    ], 'storage/strip-demo.txt');
  });
});

describe('備份檔', () => {
  const okAthlete = { id: 'a', name: '測試甲', masMethod: '3000m', mssMethod: '30m_fly' };
  const okWorkout = { id: 'w', name: '虛構課', goal: 'speed', segments: [{ label: 'x' }] };
  const ok = { athletes: [okAthlete], workouts: [okWorkout] };

  it('檢查備份檔：哪些會被擋、訊息是什麼', async () => {
    const without = (obj, key) => Object.fromEntries(Object.entries(obj).filter(([k]) => k !== key));
    const cases = {
      空的: null, 文字: 'x', 沒有選手: { ...ok, athletes: [] }, 選手不是陣列: { ...ok, athletes: {} }, 沒有課表: { ...ok, workouts: [] }, 課表不是陣列: { ...ok, workouts: 'x' },
      ...Object.fromEntries(Object.keys(okAthlete).map((k) => [`選手缺 ${k}`, { ...ok, athletes: [okAthlete, without(okAthlete, k)] }])),
      ...Object.fromEntries(Object.keys(okWorkout).map((k) => [`課表缺 ${k}`, { ...ok, workouts: [okWorkout, without(okWorkout, k)] }])),
      課表段落是空的: { ...ok, workouts: [{ ...okWorkout, segments: [] }] },
      週課表是空的: { ...ok, weeklyPlan: null }, 週課表沒有天: { ...ok, weeklyPlan: {} }, 週課表六天: { ...ok, weeklyPlan: { days: Array(6).fill({}) } },
      週課表七天: { ...ok, weeklyPlan: { days: Array(7).fill({}) } }, 沒有週課表: ok,
    };
    await matchGolden(Object.entries(cases).map(([name, data]) => {
      const { ok: pass, error } = validateBackupPayload(data);
      return `${name} → ${pass ? '通過' : `擋下：${error}`}`;
    }), 'storage/backup-validate.txt');
  });

  it('通過的備份：選手補齊欄位、設定整理過、其他照原樣', async () => {
    const result = validateBackupPayload({ ...ok, schemaVersion: 8, selectedAthleteId: 'a', athletes: [okAthlete, RAW_ATHLETES[0]], appConfig: fullConfig, completedSessions: { k: 1 }, weeklyHistory: [{ id: 'h' }] });
    const { appConfig, ...rest } = result.data;
    expect(appConfig).toEqual(normalizeAppConfig(fullConfig));
    await matchGolden(linesOf(rest, '備份'), 'storage/backup-ok.txt');
  });

  it('匯出備份：檔名、內容、下載步驟', async () => {
    const steps = [];
    const blobs = [];
    vi.stubGlobal('Blob', class { constructor(parts, options) { blobs.push({ parts, options }); } });
    vi.stubGlobal('URL', { createObjectURL: () => { steps.push('建立網址'); return 'blob:test'; }, revokeObjectURL: (u) => steps.push(`釋放 ${u}`) });
    vi.stubGlobal('document', { createElement: (tag) => { const el = { click: () => steps.push(`點 ${tag} href=${el.href} download=${el.download}`) }; return el; } });
    const { schemaVersion: _v, updatedAt: _u, ...state } = savedState(SCHEMA_VERSION);
    exportBackupJson(state);
    exportBackupJson({ athletes: [], workouts: [] });
    vi.unstubAllGlobals();
    expect(blobs[0].parts[0]).toBe(JSON.stringify(JSON.parse(blobs[0].parts[0]), null, 2)); // 兩格縮排
    const { appConfig, ...full } = JSON.parse(blobs[0].parts[0]);
    expect(appConfig).toEqual(JSON.parse(JSON.stringify(normalizeAppConfig(fullConfig))));
    const { appConfig: _c, ...bare } = JSON.parse(blobs[1].parts[0]);
    await matchGolden([...steps, `檔案類型 ${JSON.stringify(blobs[0].options)}`, ...linesOf(full, '備份'), '', '## 缺欄位', ...linesOf(bare, '備份')], 'storage/backup-export.txt');
  });
});
