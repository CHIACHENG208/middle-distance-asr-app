/**
 * 教練用備份檔還原：從檔案文字到畫面狀態。
 * 哪些欄位缺了會被擋、訊息全文，已記在 golden/goldenStorage.test.js 的快照，這裡看「被擋時什麼都不能動」和舊檔的升級。
 */
import { renderToString } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { buildWeeklyTemplate, normalizeWeeklyPlan } from '../../data/defaultWeeklyPlan';
import { DEFAULT_APP_CONFIG, normalizeAppConfig } from '../../utils/storage';
import { useTeamBackup } from '../useTeamBackup';

const SETTERS = ['setAthletes', 'setWorkouts', 'setSelectedAthleteId', 'setWeeklyPlanState', 'setWeeklyHistory', 'setAppConfig', 'setCompletedSessions', 'setReadiness'];
let calls;
let api;
beforeEach(() => {
  calls = Object.fromEntries([...SETTERS, 'showToast'].map((name) => [name, vi.fn()]));
  function Probe() {
    api = useTeamBackup({ athletes: [], workouts: [], ...calls });
    return null;
  }
  renderToString(<Probe />);
});

const athlete = (id, over = {}) => ({ id, name: `測試${id}`, masMethod: '3000m', mssMethod: '30m_fly', ...over });
const workout = { id: 'w', name: '虛構課', goal: 'speed', segments: [{ label: '虛構段落' }] };
const old = (over = {}) => ({ athletes: [athlete('甲'), athlete('乙')], workouts: [workout], ...over });
const load = (data) => api.handleImportBackupText(typeof data === 'string' ? data : JSON.stringify(data));
const got = (name) => calls[name].mock.calls[0]?.[0];
const changed = () => SETTERS.filter((name) => calls[name].mock.calls.length > 0);

describe('讀不了的檔案：只跳提示，現在的資料一個都不動', () => {
  it.each([
    ['空檔', ''],
    ['不是 JSON（試算表內容）', '姓名,年級\n測試甲,國二'],
    ['存到一半的 JSON', JSON.stringify(old()).slice(0, -20)],
    ['網頁檔', '<!doctype html><html></html>'],
  ])('%s', (_name, text) => {
    expect(load(text)).toBe(false);
    expect(changed()).toEqual([]);
    expect(calls.showToast.mock.calls).toEqual([['無法讀取備份檔案，請確認 JSON 格式', 'error']]);
  });

  it.each([
    ['null', 'null', '頂層必須為物件'],
    ['最外層是清單', [athlete('甲')], '選手名單'],
    ['缺選手名單', { workouts: [workout] }, '選手名單'],
    ['缺課表', { athletes: [athlete('甲')] }, '課表庫'],
    ['第二位選手缺姓名', old({ athletes: [athlete('甲'), athlete('乙', { name: '' })] }), '未命名選手'],
    ['週課表只有六天', old({ weeklyPlan: { days: Array(6).fill({}) } }), '7 天'],
  ])('%s：說明缺什麼', (_name, data, reason) => {
    expect(load(data)).toBe(false);
    expect(changed()).toEqual([]);
    expect(calls.showToast).toHaveBeenCalledTimes(1);
    expect(calls.showToast.mock.calls[0]).toEqual([expect.stringContaining(reason), 'error']);
  });

  it('選手清單裡混了空的一格：一樣當成讀不了，不會只匯入一半', () => {
    expect(load(old({ athletes: [athlete('甲'), null] }))).toBe(false);
    expect(changed()).toEqual([]);
    expect(calls.showToast.mock.calls[0][1]).toBe('error');
  });
});

describe('舊備份檔', () => {
  it('最早的檔只有選手和課表：其他設定維持現在的，不會被清掉', () => {
    expect(load(old())).toBe(true);
    expect(changed()).toEqual(['setAthletes', 'setWorkouts', 'setSelectedAthleteId']);
    expect(got('setAthletes').map((a) => [a.id, a.name, a.trainingLog, a.gear])).toEqual([['甲', '測試甲', [], []], ['乙', '測試乙', [], []]]);
    expect(got('setWorkouts')).toEqual([workout]);
    expect(calls.showToast.mock.calls).toEqual([['已匯入 2 位選手、1 組課表']]);
  });

  it('沒測過的欄位保持空的，不補假成績', () => {
    load(old({ athletes: [athlete('甲', { masValue: null, mssValue: null })] }));
    expect(got('setAthletes')[0]).toMatchObject({ masValue: null, mssValue: null });
  });

  it.each([['沒有版本', undefined], ['第 1 版', 1], ['比現在新', 999]])('%s 也照內容匯入，不看版本號', (_name, schemaVersion) => {
    expect(load(old({ schemaVersion }))).toBe(true);
    expect(got('setAthletes')).toHaveLength(2);
  });

  it('選到的選手：檔案裡有就用，沒有就選第一位', () => {
    load(old({ selectedAthleteId: '乙' }));
    load(old({ selectedAthleteId: '已經離隊' }));
    load(old());
    expect(calls.setSelectedAthleteId.mock.calls).toEqual([['乙'], ['甲'], ['甲']]);
  });

  it('舊的完成紀錄：查得到哪一週才升級，查不到的不要，新的照留', () => {
    const done = { completed: true, weekStart: '2026-12-07' };
    load(old({ completedSessions: { '甲:tue:s2': done, '甲:wed:s3': { completed: true }, '甲:thu:s4': true, '甲:2026-12-14:mon:s1': true } }));
    expect(got('setCompletedSessions')).toEqual({ '甲:2026-12-07:tue:s2': done, '甲:2026-12-14:mon:s1': true });
  });

  it('舊的系統設定：缺的項目補預設，教練改過的留著', () => {
    const appConfig = { site_brand: { title: '虛構隊' }, thresholds: { readiness_alert: 45 } };
    load(old({ appConfig }));
    expect(got('setAppConfig')).toEqual(normalizeAppConfig(appConfig));
    expect(got('setAppConfig').site_brand.title).toBe('虛構隊');
    expect(got('setAppConfig').thresholds).toEqual({ ...DEFAULT_APP_CONFIG.thresholds, readiness_alert: 45 });
  });

  it('週課表和歷週：標題、備註、天數都在；歷週不是清單就不動', () => {
    const plan = { ...normalizeWeeklyPlan(buildWeeklyTemplate('spp_standard')), title: '虛構舊課表', phaseNote: '虛構備註' };
    load(old({ weeklyPlan: plan, weeklyHistory: [{ id: 'h1', savedAt: '2026-11-01', plan }] }));
    expect(got('setWeeklyPlanState')).toEqual(plan);
    expect(got('setWeeklyHistory')).toEqual([{ id: 'h1', savedAt: '2026-11-01', plan }]);
    expect(got('setWeeklyPlanState').days.flatMap((d) => d.sessions).length).toBeGreaterThan(0);

    calls.setWeeklyHistory.mockClear();
    load(old({ weeklyHistory: 'x' }));
    expect(calls.setWeeklyHistory).not.toHaveBeenCalled();
  });
});
