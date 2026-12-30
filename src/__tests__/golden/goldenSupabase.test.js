/**
 * 黃金測試（四）：雲端資料的欄位對照，以及每個存取函式實際送出的查詢。不會連到任何資料庫。
 * 說明與更新方式同 goldenWorkouts.test.js：npx vitest run src/__tests__/golden -u
 *
 * 每個函式都跑五種情況：正常、第一次缺欄位（降級重試）、前兩次缺欄位、一直缺欄位、沒有權限（42501）。
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

const { createClient } = vi.hoisted(() => {
  vi.stubEnv('VITE_SUPABASE_URL', 'https://fake.invalid/rest/v1/');
  vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'fake-key-not-real');
  return { createClient: vi.fn() };
});
vi.mock('@supabase/supabase-js', async () => {
  const { fakeClient } = await import('./fakeSupabase');
  createClient.mockImplementation(() => fakeClient);
  return { createClient };
});

import * as api from '../../services/supabaseClient';
import { DENIED, SCHEMA_ERROR, callCount, callLines, opOf, startRecording } from './fakeSupabase';
import { FIXED_NOW, RAW_ATHLETES } from './goldenAthletes';
import { ATHLETE_ID, LOG_ID, OTHER_ID, fullAthlete, fullAthleteRow, fullLog, fullLogRow } from './goldenFullData';
import { linesOf, matchGolden } from './goldenFormat';

const { appAthleteToDb, appLogToDb, dbAthleteToApp, dbLogToApp } = api;

beforeAll(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(FIXED_NOW);
});
afterAll(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

const section = (title, value) => [`## ${title}`, ...linesOf(value, '結果'), ''];

/** 每個數字欄位都放同一個值，看門檻是「大於 0」還是「大於等於」 */
const numericRow = (n) => ({
  id: OTHER_ID, name: '測試癸', age: n, mas_value: n, mss_value: n, target_800_sec: n, target_1500_sec: n, vdot_ref: n,
  telemetry: { heightCm: n, weightKg: n, rhrBaseline: n, hrMaxMeasured: n, cpWatts: n },
});
const LOG_NUMBERS = ['distanceKm', 'durationMin', 'avgHr', 'cr10', 'doms', 'sleepHours', 'trimp', 'hooperSleep', 'hooperFatigue', 'hooperStress', 'plyoPvl', 'sprintHssd90', 'sprintSel'];
const numericLog = (n) => ({ date: '2026-03-01', ...Object.fromEntries(LOG_NUMBERS.map((k) => [k, n])) });

describe('欄位對照：每欄都有值且不同', () => {
  it('選手 App → 資料庫', async () => {
    const { masValue: _m, mssValue: _s, ...untested } = fullAthlete;
    await matchGolden([
      ...section('全部欄位', appAthleteToDb(fullAthlete)),
      ...section('includeV21Columns 關閉', appAthleteToDb(fullAthlete, { includeV21Columns: false })),
      ...section('測驗值沒帶（不寫這兩欄）', appAthleteToDb(untested)),
      ...section('測驗值清空（寫 null）、代號不是 UUID', appAthleteToDb({ ...fullAthlete, id: 'demo-1', masValue: null, mssValue: null })),
      ...section('測驗值是 1', appAthleteToDb({ name: '測試癸', masValue: 1, mssValue: 1 })),
      ...section('幾乎空白', appAthleteToDb({ name: '測試癸' })),
      ...section('2000mSC 寫法、安靜心率是估計值', appAthleteToDb({ name: '測試癸', rhrBaseline: 54, rhrBaselineMeasured: false, personalBests: [{ event: '2000mSC', mark: ' 7:50.0 ' }] })),
    ], 'supabase/athlete-to-db.txt');
  });

  it('選手 資料庫 → App', async () => {
    const { telemetry, group_id: _g, specialty_metrics: _s, ...oldRow } = fullAthleteRow;
    const { classSeat: _c, birthDate: _b, mssTimingSource: _t, ...oldTelemetry } = telemetry;
    const noPbList = { ...fullAthleteRow, target_800_sec: null, target_1500_sec: null, telemetry: { ...telemetry, personalBests: [] } };
    await matchGolden([
      ...section('全部欄位', dbAthleteToApp(fullAthleteRow, [])),
      ...section('舊資料列：沒有 group_id、specialty_metrics 時用 telemetry 的', dbAthleteToApp({ ...oldRow, telemetry }, [])),
      ...section('座號生日在 specialty_metrics、碼錶來源用 handTimedAdjust 判斷', dbAthleteToApp({ ...fullAthleteRow, telemetry: oldTelemetry }, [])),
      ...section('沒有 PB 清單、沒有目標：用 pb_800m、pb_1500m 等欄位補', dbAthleteToApp(noPbList, [])),
      ...section('PB 欄位是「-」', dbAthleteToApp({ ...noPbList, pb_800m: '-', pb_1500m: '-', pb_3000m: '-', pb_2000msc: '-' }, [])),
      ...section('只有代號和姓名', dbAthleteToApp({ id: OTHER_ID, name: '測試癸' })),
      ...section('數字欄位都是 0', dbAthleteToApp(numericRow(0))),
      ...section('數字欄位都是 1', dbAthleteToApp(numericRow(1))),
      ...section('最大心率 101、專項是空物件時用 telemetry 的', dbAthleteToApp({ id: OTHER_ID, name: '測試癸', specialty_metrics: {}, telemetry: { hrMaxMeasured: 101, specialtyMetrics: { takeoffFoot: 'left' }, hooper: 'x' } })),
      ...section('只有舊的手錶金鑰在 telemetry', dbAthleteToApp({ id: OTHER_ID, name: '測試癸', telemetry: { intervalsApiKey: 'fake', hrMaxMeasured: 100, handTimedAdjust: true } })),
    ], 'supabase/athlete-from-db.txt');
  });

  it('晨間數據、強度、痠痛從紀錄帶回來；痠痛只有 2 天有效', async () => {
    const row = (log_date, more) => ({ id: LOG_ID, log_date, duration_min: 41, avg_hr: 141, ...more });
    const pick = (logs) => {
      const { subjective, hrv, sleep } = dbAthleteToApp(fullAthleteRow, logs);
      return { subjective, hrv, sleep };
    };
    await matchGolden([
      ...section('今天的紀錄帶晨間數據', pick([row('2026-03-20', { hrv_ms: 66, rhr_bpm: 48, sleep_hours: 6.1, cr10: 9, doms: 5 })])),
      ...section('強度回報 0 分', pick([row('2026-03-20', { cr10: 0, doms: 1 })])),
      ...section('痠痛在 2 天前：還有效', pick([row('2026-03-18', { cr10: 2, doms: 3 })])),
      ...section('痠痛在 3 天前：不算現在的狀態', pick([row('2026-03-17', { cr10: 2, doms: 3 })])),
      ...section('較新的手錶紀錄沒有強度，不會蓋掉回報', pick([row('2026-03-18', { cr10: 10, doms: 4 }), row('2026-03-19', { avg_hr: 171 })])),
      ...section('晨間數據不是今天量的', (({ hrv, sleep }) => ({ hrv, sleep }))(dbAthleteToApp({ ...fullAthleteRow, telemetry: { ...fullAthleteRow.telemetry, hrv: { ...fullAthleteRow.telemetry.hrv, measuredOn: '2026-03-19' }, sleep: { score: 1, hours: 2, measuredOn: '2026-03-19' } } }))),
    ], 'supabase/athlete-latest-status.txt');
  });

  it('訓練紀錄雙向', async () => {
    const low = { date: '2026-03-01', title: '用 title', cr10: 11, doms: 0, hrvMs: 10, maxHr: 60, cadenceSpm: 40, powerW: 30, rhrBpm: 25, trimp: 0, srpeLoad: 0, effectiveLoad: 0, hooperSleep: 0, distanceKm: -1, plyoPvl: 0 };
    const justOver = { date: '2026-03-01', cr10: 0, doms: 6, hrvMs: 11, maxHr: 61, cadenceSpm: 41, powerW: 31, rhrBpm: 26, hooperSleep: 1 };
    await matchGolden([
      ...section('App → 資料庫：全部欄位', appLogToDb(ATHLETE_ID, fullLog)),
      ...section('includeV3Columns 關閉', appLogToDb(ATHLETE_ID, fullLog, { includeV3Columns: false })),
      ...section('includeSessionResult 關閉', appLogToDb(ATHLETE_ID, fullLog, { includeSessionResult: false })),
      ...section('數字都是 0', appLogToDb(ATHLETE_ID, numericLog(0))),
      ...section('數字都是 1', appLogToDb(ATHLETE_ID, numericLog(1))),
      ...section('剛好不到門檻', appLogToDb(ATHLETE_ID, low)),
      ...section('剛好超過門檻', appLogToDb(ATHLETE_ID, justOver)),
      ...section('資料庫 → App：全部欄位', dbLogToApp(fullLogRow)),
      ...section('全部是 null', dbLogToApp(Object.fromEntries(Object.keys(fullLogRow).map((k) => [k, null])))),
      ...section('全部是 0', dbLogToApp(Object.fromEntries(Object.keys(fullLogRow).map((k) => [k, 0])))),
    ], 'supabase/log-mapping.txt');
  });
});

/** 假資料庫：查詢給固定的列，寫入就把寫的內容加上 id 還回來 */
const TABLES = {
  athletes: [fullAthleteRow, { id: OTHER_ID, name: '測試癸', telemetry: null }, { id: '20000000-0000-4000-8000-000000000003', name: '測試子', telemetry: { groupId: 'jumps', classSeat: '輕量座號' } }],
  training_logs: [fullLogRow, { id: '30000000-0000-4000-8000-000000000002', athlete_id: OTHER_ID, log_date: '2026-03-10', title: '另一位的紀錄' }],
  training_groups: [{ id: 'sprint', name: '短跑組', short_name: '短跑', color: 'rose', default_events: ['100m'], primary_metrics: ['MSS'], sort_order: 4 }, { id: 'g2', name: '無順序' }],
  daily_redflag_logs: [{ athlete_id: ATHLETE_ID, log_date: '2026-03-19', hooper_raw: { timing: 'pre', sleep: 2 }, redflags: { a: true }, triage_level: 'yellow' }],
  'rpc:get_login_roster': [{ id: ATHLETE_ID, masked_name: '測○甲', group_id: 'jumps', has_pin: true, has_consent: true }, { id: OTHER_ID }],
};
const existingCheck = { hooper_raw: { timing: 'pre', sleep: 1, fatigue: 2, doms: 3, stress: 4 }, hooper_total: 10, redflags: { boneTender: true }, triage_level: 'red', override_action: 'STOP' };

function answer(call) {
  const written = opOf(call, 'upsert') || opOf(call, 'insert');
  if (written) {
    const withId = (row, i = 0) => ({ id: `40000000-0000-4000-8000-00000000000${i}`, ...row });
    return { data: Array.isArray(written[0]) ? written[0].map(withId) : withId(written[0]), error: null };
  }
  if (opOf(call, 'update') || opOf(call, 'delete')) return { data: null, error: null };
  if (opOf(call, 'maybeSingle')) return { data: existingCheck, error: null };
  return { data: TABLES[call.target] ?? [], error: null };
}
const SCENARIOS = [
  ['正常', answer],
  ['第一次缺欄位', (c) => (c.nth < 1 ? { data: null, error: SCHEMA_ERROR } : answer(c))],
  ['前兩次缺欄位', (c) => (c.nth < 2 ? { data: null, error: SCHEMA_ERROR } : answer(c))],
  ['一直缺欄位', () => ({ data: null, error: SCHEMA_ERROR })],
  ['沒有權限 42501', () => ({ data: null, error: DENIED })],
];

/** 跑一次，寫下送出的查詢，以及回傳值或丟出的錯誤 */
async function record(title, run, responder = answer) {
  startRecording(responder);
  const outcome = await run().then((v) => linesOf(v, '回傳'), (e) => linesOf({ code: e.code, message: e.message }, '丟出錯誤'));
  return [`## ${title}`, ...callLines(), ...(callCount() ? [] : ['（沒有送出查詢）']), ...(outcome.length ? outcome : ['回傳 = undefined']), ''];
}

const byId = { id: LOG_ID, externalId: '' };
const byExternal = { id: LOG_ID, externalId: 'ext-full-1' };
const patch = { note: '改過', distanceKm: 0, durationMin: 0, avgHr: 150.6 };
const { sessionResult: _r, externalId: _e, ...plainLog } = fullLog;
const check = { logDate: '2026-03-20', hooperRaw: { timing: 'post', sleep: 5, fatigue: 5, doms: 5, stress: 5, hasPain: true }, hooperTotal: '20', redflags: { limping: true }, triageLevel: 'yellow', overrideAction: 'REDUCE' };
const garminRow = {
  external_id: 'ext-g', log_date: '2026-03-11', source: 'Polar', title: '虛構同步', distance_km: 5.1, duration_min: 31, avg_hr: 142, trimp: 61, hrv_ms: 71, sleep_hours: 7.1, ctl: 41, atl: 42, tsb: -1, acwr: 1.02,
  activity_type: 'Swim', max_hr: 181, cadence_spm: 171, power_w: 201, rhr_bpm: 53, srpe_load: 211, effective_load: 212, load_source: 'hr', plyo_pvl: 13, sprint_hssd_90: 14, sprint_sel: 15,
};
const garminCamel = {
  externalId: 'ext-c', log_date: '2026-03-12', activityType: 'Hike', maxHr: 182, cadenceSpm: 172, powerW: 202, rhrBpm: 54, srpeLoad: 213, effectiveLoad: 214, loadSource: 'srpe', plyoPvl: 16, sprintHssd90: 17, sprintSel: 18,
};

/** [檔名, { 情況: 呼叫 }] */
const FUNCTIONS = [
  ['fetchLoginRoster', { 登入名單: () => api.fetchLoginRoster() }],
  ['fetchAthletes', {
    全隊: () => api.fetchAthletes(), '只看一人、30 天': () => api.fetchAthletes({ logDays: 30, athleteIdOnly: ATHLETE_ID }), 登入頁輕量版: () => api.fetchAthletes({ lightweightOnly: true }),
  }],
  ['fetchAthleteFullTrainingLogs', { 一位選手: () => api.fetchAthleteFullTrainingLogs(ATHLETE_ID) }],
  ['fetchTrainingLogs', { 一位選手: () => api.fetchTrainingLogs(ATHLETE_ID) }],
  ['fetchTrainingGroups', { 組別: () => api.fetchTrainingGroups() }],
  ['upsertTrainingGroup', { 新增或修改: () => api.upsertTrainingGroup({ id: 'g3', name: '虛構組', shortName: '虛', color: 'cyan', defaultEvents: ['800m'], primaryMetrics: ['MAS'], sortOrder: 8 }) }],
  ['upsertAthlete', {
    有編號: () => api.upsertAthlete(fullAthlete), 沒有編號就新增: () => api.upsertAthlete({ ...RAW_ATHLETES[0], id: 'new' }), 直接給資料庫欄位: () => api.upsertAthlete({ id: ATHLETE_ID, name: '測試甲', mas_method: '6min', group_id: 'sprint', specialty_metrics: { a: 1 } }),
  }],
  ['addTrainingLog', {
    有外部編號和完成結果: () => api.addTrainingLog(ATHLETE_ID, fullLog), 一般回報: () => api.addTrainingLog(ATHLETE_ID, plainLog), 直接給資料庫欄位: () => api.addTrainingLog(ATHLETE_ID, { athlete_id: ATHLETE_ID, log_date: '2026-03-05', session_result: { x: 1 } }),
  }],
  ['upsertTrainingLogsBatch', { 混合: () => api.upsertTrainingLogsBatch(ATHLETE_ID, [garminRow, garminCamel, { log_date: '2026-03-13' }, fullLog, plainLog]) }],
  ['updateTrainingLogByRef', {
    用外部編號: () => api.updateTrainingLogByRef(ATHLETE_ID, byExternal, patch), 用編號: () => api.updateTrainingLogByRef(ATHLETE_ID, byId, { title: '用 title', distanceKm: 3.2, durationMin: 25, avgHr: 0 }), 改成一: () => api.updateTrainingLogByRef(ATHLETE_ID, byId, { durationMin: 1, avgHr: 1 }), 沒有要改的: () => api.updateTrainingLogByRef(ATHLETE_ID, byId, { cr10: 3 }), 編號不是UUID: () => api.updateTrainingLogByRef(ATHLETE_ID, { id: 'log-1' }, patch),
  }],
  ['deleteTrainingLogByRef', { 用外部編號: () => api.deleteTrainingLogByRef(ATHLETE_ID, byExternal), 用編號: () => api.deleteTrainingLogByRef(ATHLETE_ID, byId), 編號不是UUID: () => api.deleteTrainingLogByRef(ATHLETE_ID, { id: 'log-1' }) }],
  ['saveDailyRedFlagLog', { 和練前的合併: () => api.saveDailyRedFlagLog(ATHLETE_ID, check), 全用預設: () => api.saveDailyRedFlagLog(ATHLETE_ID) }],
  ['fetchRecentDailyChecks', { 預設天數: () => api.fetchRecentDailyChecks(), '7 天': () => api.fetchRecentDailyChecks(7) }],
  ['deleteAthleteDb', { 刪除: () => api.deleteAthleteDb(ATHLETE_ID) }],
  ['deleteTrainingGroupDb', { 刪除: () => api.deleteTrainingGroupDb('g3') }],
];

describe('送出的查詢', () => {
  it('用整理過的網址建立連線', () => {
    expect(api.isSupabaseConfigured).toBe(true);
    expect(createClient.mock.calls).toEqual([['https://fake.invalid', 'fake-key-not-real']]);
  });

  it.each(FUNCTIONS)('%s', async (name, cases) => {
    const lines = [];
    for (const [caseName, run] of Object.entries(cases)) {
      const seen = new Map(); // 結果和前面某種情況一字不差時，只寫「同上」
      for (const [scenario, responder] of SCENARIOS) {
        const [title, ...body] = await record(`${caseName}｜${scenario}`, run, responder);
        const key = body.join('\n');
        lines.push(title, ...(seen.has(key) ? [`（和「${seen.get(key)}」完全相同）`, ''] : body));
        if (!seen.has(key)) seen.set(key, scenario);
      }
    }
    await matchGolden(lines, `supabase/queries/${name}.txt`);
  });

  it('代號不是 UUID 時不送查詢', async () => {
    const lines = [];
    for (const name of ['fetchAthleteFullTrainingLogs', 'fetchTrainingLogs', 'deleteAthleteDb', 'addTrainingLog', 'upsertTrainingLogsBatch', 'updateTrainingLogByRef', 'deleteTrainingLogByRef', 'saveDailyRedFlagLog']) {
      lines.push(...await record(name, () => api[name]('demo-1', name === 'upsertTrainingLogsBatch' ? [fullLog] : { ...fullLog, note: 'x' }, { note: 'x' })));
    }
    lines.push(...await record('upsertTrainingLogsBatch 空清單', () => api.upsertTrainingLogsBatch(ATHLETE_ID, [])));
    lines.push(...await record('fetchAthletes 只看一人但代號不是 UUID', () => api.fetchAthletes({ athleteIdOnly: 'demo-1' })));
    lines.push(...await record('同上，第一次缺欄位', () => api.fetchAthletes({ athleteIdOnly: 'demo-1' }), SCENARIOS[1][1]));
    lines.push(...await record('upsertTrainingLogsBatch 不是清單', () => api.upsertTrainingLogsBatch(ATHLETE_ID, { length: 1 })));
    await matchGolden(lines, 'supabase/queries/invalid-id.txt');
  });

  it('部分失敗與分頁', async () => {
    const rows = (n) => Array.from({ length: n }, () => ({ athlete_id: ATHLETE_ID, log_date: '2026-03-01' }));
    const logs = (fn) => (c) => (c.target === 'training_logs' ? fn(c) : { data: [fullAthleteRow], error: null });
    const pages = (sizes) => (c) => ({ data: rows(sizes[c.nth] ?? 0), error: null });
    const countLogs = async () => (await api.fetchAthletes()).map((a) => a.trainingLog.length);
    const countChecks = async () => (await api.fetchRecentDailyChecks()).length;
    const merged = (c, existing) => (opOf(c, 'maybeSingle') ? { data: existing, error: null } : answer(c));
    const writeFails = (error) => (c) => (opOf(c, 'upsert') ? { data: null, error } : answer(c));
    await matchGolden([
      ...await record('紀錄沒有權限：選手照樣回來', countLogs, logs(() => ({ data: null, error: DENIED }))),
      ...await record('紀錄滿 900 筆就抓下一頁', countLogs, logs(pages([900, 900, 3]))),
      ...await record('第二頁失敗：保留第一頁', countLogs, logs((c) => (c.nth === 1 ? { data: null, error: DENIED } : pages([900])(c)))),
      ...await record('第一頁缺欄位：後面各頁都不再加刪除條件', countLogs, logs((c) => (c.nth === 0 ? { data: null, error: SCHEMA_ERROR } : pages([0, 900, 5])(c)))),
      ...await record('最多 10 頁', countLogs, logs(() => ({ data: rows(900), error: null }))),
      ...await record('問卷分頁', countChecks, pages([900, 2])),
      ...await record('問卷第二頁失敗', countChecks, (c) => (c.nth ? { data: null, error: DENIED } : pages([900])(c))),
      ...await record('當天還沒有問卷', () => api.saveDailyRedFlagLog(ATHLETE_ID, check), (c) => merged(c, null)),
      ...await record('問卷讀得到、寫入缺欄位', () => api.saveDailyRedFlagLog(ATHLETE_ID, check), writeFails(SCHEMA_ERROR)),
      ...await record('問卷讀得到、寫入沒有權限', () => api.saveDailyRedFlagLog(ATHLETE_ID, check), writeFails(DENIED)),
      ...await record('登入名單回來的不是清單', () => api.fetchLoginRoster(), () => ({ data: null, error: null })),
      ...await record('批次：只有一筆、有外部編號', () => api.upsertTrainingLogsBatch(ATHLETE_ID, [{ date: '2026-03-04', externalId: 'ext-1' }])),
      ...await record('批次：只有一筆、沒有外部編號', () => api.upsertTrainingLogsBatch(ATHLETE_ID, [{ date: '2026-03-04' }])),
      ...await record('批次：前半寫入成功、後半沒有權限', () => api.upsertTrainingLogsBatch(ATHLETE_ID, [fullLog, plainLog]), (c) => (c.nth === 1 ? { data: null, error: DENIED } : answer(c))),
      ...await record('批次：回來的不是清單', () => api.upsertTrainingLogsBatch(ATHLETE_ID, [fullLog, plainLog]), () => ({ data: null, error: null })),
    ], 'supabase/queries/partial-and-paging.txt');
  });

  it('追溯起始日', async () => {
    await matchGolden([`預設天數 ${api.DEFAULT_TEAM_LOG_LOOKBACK_DAYS}`, ...[undefined, 7, 0, -5, 'x'].map((d) => `${d} 天 → ${api.getLookbackCutoffDate(d)}`)], 'supabase/lookback.txt');
  });

  it('沒有設定連線時：不送查詢，回傳固定的空結果', async () => {
    vi.resetModules();
    vi.stubEnv('VITE_SUPABASE_URL', '');
    const offline = await import('../../services/supabaseClient');
    expect(offline.supabase).toBe(null);
    const args = { fetchLoginRoster: [], fetchAthletes: [], fetchTrainingGroups: [], upsertTrainingGroup: [{ id: 'g' }], deleteTrainingGroupDb: ['g'], upsertAthlete: [fullAthlete], fetchRecentDailyChecks: [], upsertTrainingLogsBatch: [ATHLETE_ID, [fullLog]] };
    const names = [...Object.keys(args), 'fetchAthleteFullTrainingLogs', 'fetchTrainingLogs', 'deleteAthleteDb', 'addTrainingLog', 'updateTrainingLogByRef', 'deleteTrainingLogByRef', 'saveDailyRedFlagLog'];
    const lines = [];
    for (const name of names) lines.push(...await record(name, () => offline[name](...(args[name] || [ATHLETE_ID, fullLog, patch]))));
    await matchGolden(lines, 'supabase/queries/not-configured.txt');
  });
});
