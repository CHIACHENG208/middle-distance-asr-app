/**
 * 黃金測試（二）：四位虛構選手的分析結果、週課表統計、雲端資料列往返、系統設定預設值。
 * 說明與更新方式同 goldenWorkouts.test.js：
 *   npx vitest run src/__tests__/golden -u
 *
 * 不記的欄位
 * - appAthleteToDb 的 updated_at：就是呼叫當下的時間，只確認它等於測試設定的時間。
 * - 週課表範本的段落 id：含時間和亂數，先換成固定的 id 再算。
 * - analytics.athlete.trainingLog：就是輸入的訓練紀錄，記在 trainingLog.txt。
 * - analytics.sessions：手錶和回報合併後的紀錄，四位選手都一樣，只在 sessions.txt 記一次。
 * - 週統計每段的 workout、prescription：每份課的結果已記在 workouts/ 底下。
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { ALL_DEFAULT_WORKOUTS } from '../../data/defaultWorkouts';
import { buildWeeklyTemplate } from '../../data/defaultWeeklyPlan';
import { computeWeeklyAnalytics } from '../../engine/analyticsEngine';
import { mergeTrainingSessions } from '../../engine/core/sessionMerge';
import { readWeek } from '../../engine/core/periodization/planReader';
import { computeFullAthleteAnalytics, normalizeAthleteTelemetry } from '../../engine/metricsEngine';
import { calculateWorkoutPrescription } from '../../engine/paceCalculator';
import { computeAthleteMetrics } from '../../engine/physiology';
import { mergeBuiltinWorkouts } from '../../features/workouts/builtinWorkouts';
import { dayPlansOf } from '../../features/workouts/planBlocks';
import { appAthleteToDb, appLogToDb, dbAthleteToApp, dbLogToApp } from '../../services/supabaseClient';
import { loadAppState, normalizeAppConfig } from '../../utils/storage';
import { FILE_NAMES, FIXED_NOW, RAW_ATHLETES, SHORT_NAMES, TODAY, buildTrainingLog } from './goldenAthletes';
import { linesOf, matchGolden } from './goldenFormat';

const workouts = mergeBuiltinWorkouts(ALL_DEFAULT_WORKOUTS);
const workoutMap = new Map(workouts.map((w) => [w.id, w]));
const trainingLog = buildTrainingLog();
const people = RAW_ATHLETES.map((raw, i) => [SHORT_NAMES[i], raw, FILE_NAMES[i]]);
const uuidOfLog = (i) => `10000000-0000-4000-8000-${String(i).padStart(12, '0')}`;

/** 一般準備期範本，把含時間和亂數的 id 換成固定的 */
function fixedWeek() {
  const plan = buildWeeklyTemplate('gpp_pyramidal');
  return {
    ...plan,
    days: plan.days.map((d) => ({
      ...d,
      sessions: d.sessions.map((s, si) => ({ ...s, id: `${d.dayKey}-${si}`, blocks: s.blocks.map((b, bi) => ({ ...b, id: `${d.dayKey}-${si}-${bi}` })) })),
    })),
  };
}

describe('選手分析與資料往返', () => {
  beforeAll(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(FIXED_NOW);
  });
  afterAll(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it.each(people)('%s：配速基準與完整分析', async (_name, raw, file) => {
    const athlete = { ...raw, trainingLog };
    const analysis = computeFullAthleteAnalytics(athlete, { endDate: TODAY });
    expect(analysis.sessions).toEqual(mergeTrainingSessions(trainingLog));
    const skip = (path) => ['分析.athlete.trainingLog', '分析.sessions'].includes(path);
    const lines = [
      '## 配速基準 computeAthleteMetrics', ...linesOf(computeAthleteMetrics(normalizeAthleteTelemetry(raw)), '基準'),
      '', '## 完整分析 computeFullAthleteAnalytics（60 天紀錄，只看課表強度回報）', ...linesOf(analysis, '分析', skip),
    ];
    // 不傳 endDate 時要自己用台北的今天，結果相同
    expect(computeFullAthleteAnalytics(athlete)).toEqual(analysis);
    await matchGolden(lines, `athletes/${file}-analytics.txt`);
  });

  it('手錶紀錄和選手回報合併成同一堂課', async () => {
    await matchGolden(linesOf(mergeTrainingSessions(trainingLog), '合併後'), 'sessions.txt');
  });

  it('負荷改用心率（auto）時，和預設不同的地方；以及完全沒有紀錄的選手', async () => {
    const [, runner] = RAW_ATHLETES;
    const auto = computeFullAthleteAnalytics({ ...runner, trainingLog }, { endDate: TODAY, loadMode: 'auto' });
    const { history, ...pmc } = auto.pmc;
    const empty = computeFullAthleteAnalytics(RAW_ATHLETES[3], { endDate: TODAY });
    await matchGolden([
      '## 乙・心率模式', ...linesOf(pmc, 'pmc'), ...linesOf(history.slice(-14), 'pmc.history最後14筆'), ...linesOf(auto.readinessEval, 'readinessEval'), ...linesOf(auto.dailyAction, 'dailyAction'),
      '', '## 丁・沒有任何訓練紀錄', ...linesOf(empty, '分析'),
    ], 'athletes/other-modes.txt');
  });

  it.each(people)('%s：一般準備期週課表的統計與每天預定趟數', async (_name, raw, file) => {
    const athlete = normalizeAthleteTelemetry(raw);
    const plan = fixedWeek();
    const { athlete: used, metrics, ...week } = computeWeeklyAnalytics(plan, athlete, workouts);
    expect(used).toBe(athlete);
    expect(metrics).toEqual(computeAthleteMetrics(athlete));
    const skip = (path) => /\.blocks\[\d+\]\.(workout|prescription)$/.test(path);
    await matchGolden([
      '## 週統計 computeWeeklyAnalytics', ...linesOf(week, '週', skip),
      '', '## 每天預定 dayPlansOf', ...linesOf(plan.days.map((d) => dayPlansOf(d, workoutMap, athlete)), '每天'),
    ], `athletes/${file}-week.txt`);
  });

  it('排課引擎讀到的一般準備期週課表', async () => {
    const { slots, contents } = readWeek(fixedWeek(), workoutMap);
    await matchGolden([...linesOf(slots, '時段'), ...linesOf(contents, '內容', (path) => /\]\.blocks$/.test(path))], 'planReaderWeek.txt');
  });

  it('有傷痛時的處方：依部位減量或改替代課表', async () => {
    const [, runner] = RAW_ATHLETES;
    const cases = [['膕繩肌 (腿後)', 'tight'], ['膕繩肌 (腿後)', 'pain'], ['脛骨內側 / 小腿', 'tight'], ['脛骨內側 / 小腿', 'pain']];
    const lines = cases.flatMap(([part, level]) => ['w01', 'w07', 'w12', 'w14'].flatMap((id) => {
      const rx = calculateWorkoutPrescription(normalizeAthleteTelemetry({ ...runner, injuryStatus: [{ part, level, note: '' }] }), workoutMap.get(id), 'normal');
      return linesOf({ structureInfo: rx.structureInfo, tissue: rx.tissue, fatigueWarning: rx.fatigueWarning }, `${part} ${level}·${id}`);
    }));
    await matchGolden(lines, 'injury.txt');
  });

  it('訓練紀錄：原始 → 資料庫 → App', async () => {
    const lines = trainingLog.flatMap((log, i) => {
      const db = appLogToDb(RAW_ATHLETES[0].id, log);
      return [...linesOf(log, `[${i}]原始`), ...linesOf(db, `[${i}]資料庫`), ...linesOf(dbLogToApp({ id: uuidOfLog(i), ...db }), `[${i}]讀回`)];
    });
    const [first] = trainingLog;
    await matchGolden([
      ...lines,
      '', '## 舊資料庫欄位（includeV3Columns、includeSessionResult 關閉）', ...linesOf(appLogToDb('athlete', first, { includeV3Columns: false, includeSessionResult: false }), '舊欄位'),
      '', '## 空的紀錄', ...linesOf(appLogToDb('athlete', {}), '空紀錄'),
    ], 'trainingLog.txt');
  });

  it.each(people)('%s：選手資料 → 資料庫 → App', async (_name, raw, file) => {
    const { updated_at: updatedAt, ...db } = appAthleteToDb(raw);
    expect(updatedAt).toBe(FIXED_NOW.toISOString());
    const logRows = trainingLog.map((log, i) => ({ id: uuidOfLog(i), ...appLogToDb(raw.id, log) }));
    const { trainingLog: backLogs, ...back } = dbAthleteToApp(db, logRows);
    expect(backLogs).toEqual(logRows.map(dbLogToApp));
    const { updated_at: again, ...second } = appAthleteToDb({ ...back, trainingLog: backLogs });
    expect(again).toBe(updatedAt);
    const { group_id: _g, specialty_metrics: _s, updated_at: _u, ...withoutV21 } = appAthleteToDb(raw);
    expect((({ updated_at: _x, ...rest }) => rest)(appAthleteToDb(raw, { includeV21Columns: false }))).toEqual(withoutV21);
    await matchGolden([
      '## 存進資料庫', ...linesOf(db, '資料庫'),
      '', '## 從資料庫讀回（帶 60 天紀錄）', ...linesOf(back, '讀回'),
      '', '## 讀回後再存一次，和第一次不同的欄位',
      ...(() => { const before = new Set(linesOf(db, '再存')); const diff = linesOf(second, '再存').filter((l) => !before.has(l)); return diff.length ? diff : ['（沒有不同）']; })(),
    ], `athletes/${file}-roundtrip.txt`);
  });
});

describe('系統設定與初始狀態', () => {
  beforeAll(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(FIXED_NOW);
    vi.stubGlobal('window', { localStorage: { getItem: () => null } });
  });
  afterAll(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('normalizeAppConfig({}) 的預設值', async () => {
    await matchGolden(linesOf(normalizeAppConfig({}), '設定'), 'appConfig.txt');
  });

  it('loadAppState：這台裝置還沒有存檔時', async () => {
    const { workouts: list, appConfig, ...state } = loadAppState();
    // 課表內容記在 workouts/，設定記在 appConfig.txt，這裡只確認一樣
    expect(list).toEqual(workouts);
    expect(appConfig).toEqual(normalizeAppConfig({}));
    await matchGolden(linesOf(state, '狀態'), 'appState.txt');
  });
});
