import { describe, expect, it } from 'vitest';
import { FIELD_WORKOUT_SPECS } from '../../data/fieldWorkouts';
import { mergeBuiltinWorkouts } from '../../features/workouts/builtinWorkouts';
import { panelKeyAllowed, sorePartsOf, stepInOrder } from '../../features/athlete-panel/panelModel';
import { parseQuickEntry, QUICK_TEMPLATES } from '../../features/workouts/quickEntry';
import { formatV2WorkoutForLine } from '../../features/workouts/workoutFormatter';
import { createEmptyBlock } from '../../features/workouts/workoutModel';
import { DEFAULT_ATHLETES } from '../../data/defaultAthletes';
import { ALL_DEFAULT_WORKOUTS } from '../../data/defaultWorkouts';
import { FATIGUE_KINDS, fatigueOf, levelsOfType, overlapOf } from '../core/fatigueModel';
import { evaluateHrvTrend, formatHrvLatest } from '../core/hrvMonitor';
import { mergeWellness, todayMorning } from '../core/morningReading';
import { pacedRestSec, restMultiple, submaxFactor } from '../core/restModel';
import { analyzeBlock, analyzeRunBlock } from '../core/sessionInsight';
import { clockText, extraPerLap, lapPlan, normalizeTrackLength } from '../core/trackLaps';
import { computeWeeklyAnalytics } from '../analyticsEngine';
import { computeFullAthleteAnalytics } from '../metricsEngine';
import { addDaysToDateKey } from '../../utils/taipeiDate';

const run = (over) => ({ ...createEmptyBlock('run'), restAuto: true, ...over });
const rest = (distanceM, reps, mode, pct) => analyzeRunBlock(run({ distanceM, reps, intensityMode: mode, lowPct: pct, highPct: pct })).restSec;

describe('每圈秒數', () => {
  const v = 3000 / 620; // 3000m 10:20
  it('操場長度只收 200、300、400', () => expect([200, 300, 400, 250, undefined].map(normalizeTrackLength)).toEqual([200, 300, 400, 200, 200]));
  it('600m 三個過線時間；300m 先過 100m', () => {
    expect(lapPlan({ vLo: v, vHi: v, distanceM: 600, trackM: 200 }).crossings.map((c) => c.text)).toEqual(['41.3', '1:23', '2:04']);
    expect(lapPlan({ vLo: v, vHi: v, distanceM: 300, trackM: 200 }).crossings).toEqual([{ atM: 100, text: '20.7' }, { atM: 300, text: '1:02' }]);
  });
  it('換成 400m 操場、時間課給大約圈數', () => {
    expect(lapPlan({ vLo: v, vHi: v, distanceM: 1000, trackM: 400 }).crossings.map((c) => c.atM)).toEqual([200, 600, 1000]);
    expect(lapPlan({ vLo: v, vHi: v, durationSec: 360, trackM: 200 })).toMatchObject({ laps: 8.5, about: true });
  });
  it('不到一圈、沒有速度不顯示；不會出現 0:60', () => {
    expect(lapPlan({ vLo: v, vHi: v, distanceM: 150, trackM: 200 })).toBeNull();
    expect(lapPlan({ vLo: null, vHi: null, distanceM: 600 })).toBeNull();
    expect(clockText(59.97)).toBe('1:00');
    expect(extraPerLap(2)).toBeCloseTo(7.04, 1);
  });
  it('LINE 文字照設定的操場長度，不是固定 200m', () => {
    const w = { id: 'x', name: '測試', schemaVersion: 2, groupIds: ['distance'], blocks: [run({ id: 'b', distanceM: 1000, reps: 3, intensityMode: 'PB_3000m', lowPct: 100, highPct: 100 })] };
    const ath = { ...DEFAULT_ATHLETES[0], personalBests: [{ id: 'p', event: '3000m', mark: '10:20.0' }] };
    expect(formatV2WorkoutForLine(w, ath, { trackM: 400 })).toContain('每圈 400m');
    expect(formatV2WorkoutForLine(w, ath, { trackM: 200 })).toContain('每圈 200m');
  });
});

describe('休息時間', () => {
  it('倍數和接近全力時的加長', () => {
    expect([400, 800, 1500, 3000, 7000].map((x) => Math.round(restMultiple(x) * 10) / 10)).toEqual([7, 2, 1, 1, 0.5]);
    expect(pacedRestSec({ workSec: 60, raceM: 800, rel: 0.9 })).toBeCloseTo(120, 0);
    expect(submaxFactor(0.96)).toBeCloseTo(1);
    expect(submaxFactor(0.88)).toBeCloseTo(0.4);
  });
  it('長間歇不會變成十幾分鐘；差 1% 不會跳一倍', () => {
    expect(rest(1000, 5, 'PB_3000m', 100)).toBeLessThanOrEqual(240);
    for (let pct = 90; pct < 125; pct += 1) {
      const [a, b] = [rest(300, 3, 'PB_800m', pct), rest(300, 3, 'PB_800m', pct + 1)];
      expect(Math.max(a, b) / Math.min(a, b)).toBeLessThan(1.4);
    }
  });
  it('系統自己建議的休息，不會又被自己警告太短', () => {
    for (const mode of ['PB_800m', 'PB_1500m', 'PB_3000m']) for (const d of [200, 300, 400, 600, 800, 1000]) for (const pct of [95, 100, 105, 110]) {
      const block = run({ distanceM: d, reps: 3, intensityMode: mode, lowPct: pct, highPct: pct });
      const auto = analyzeRunBlock(block).restSec;
      const again = analyzeRunBlock({ ...block, restAuto: false, repRestSec: auto });
      expect(again.warnings.filter((w) => w.includes('休息比')), `${d}m ${mode} ${pct}%`).toEqual([]);
    }
  });
  it('有成績的選手各算一次，給中間值和快慢兩端', () => {
    const team = ['9:40.0', '10:30.0', '12:30.0'].map((mark, i) => ({ ...DEFAULT_ATHLETES[0], id: `t${i}`, groupId: 'distance', personalBests: [{ id: 'a', event: '3000m', mark }, { id: 'b', event: '1500m', mark: ['4:30.0', '4:55.0', '5:50.0'][i] }] }));
    const r = analyzeBlock(run({ distanceM: 1000, reps: 4, intensityMode: 'PB_3000m', lowPct: 95, highPct: 95 }), { groupIds: ['distance'], athletes: team });
    expect(r.restRange.count).toBe(3);
    expect(r.restRange.min).toBeLessThanOrEqual(r.restSec);
    expect(r.restRange.max).toBeGreaterThanOrEqual(r.restSec);
  });
});

describe('四種疲勞', () => {
  const byId = new Map(mergeBuiltinWorkouts(ALL_DEFAULT_WORKOUTS).map((w) => [w.id, w]));
  const f = (id, group) => fatigueOf(byId.get(id), group);
  it('耐力間歇算重的課，累的是心肺；一週五堂就是五天', () => {
    expect(FATIGUE_KINDS).toHaveLength(4);
    expect(f('fm06', 'distance')).toMatchObject({ heavy: true, lead: { id: 'cardio' } });
    const day = (dayKey) => ({ dayKey, sessionCount: 1, sessions: [{ id: dayKey, periodLabel: '下午', blocks: [{ id: `${dayKey}b`, category: 'main', mode: 'workout', workoutId: 'fm06' }] }] });
    const a = computeWeeklyAnalytics({ title: 't', days: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'].map((d, i) => (i < 5 ? day(d) : { dayKey: d, sessionCount: 0, sessions: [] })) }, DEFAULT_ATHLETES[0], [...byId.values()]);
    expect(a.highCnsDays).toBe(5);
    expect(a.dailyBreakdown[0].fatigue[2]).toBeGreaterThanOrEqual(3);
  });
  it('全速接棒和全速跨欄是重的課，原地接棒和分解動作不是', () => {
    for (const id of ['fr02', 'fr03', 'fu01', 'fu02', 'fu05', 'fu06']) expect(f(id, 'sprint').heavy, id).toBe(true);
    for (const id of ['fr01', 'fu04']) expect(f(id, 'sprint').heavy, id).toBe(false);
    expect(byId.get('fr02').nextHardHours).toBe(48);
  });
  it('賽前一天、考試週、比賽隔天的課不是重的課', () => {
    for (const id of ['fd01', 'fd03', 'fd04', 'fd05']) expect(f(id, 'sprint').heavy, id).toBe(false);
    expect(byId.get('fd04').nextHardHours).toBe(24);
  });
  it('累的地方不同就沒有重疊', () => {
    expect(overlapOf({ levels: levelsOfType('vo2max') }, { levels: levelsOfType('max_velocity') })).toEqual([]);
    expect(overlapOf({ levels: levelsOfType('vo2max') }, { levels: levelsOfType('lactate_tolerance') }).map((k) => k.id)).toEqual(['cardio']);
  });
});

describe('打字新增課表', () => {
  const block = (text, opt) => parseQuickEntry(text, opt).block;
  it('組數、趟休、組休分得清楚', () => {
    const want = { sets: 2, reps: 4, distanceM: 200, intensityMode: 'PB_800m', repRestSec: 75, setRestSec: 180, restAuto: false };
    expect(block('2x(4x200) 800配速 休75秒 組休3分')).toMatchObject(want);
    expect(block('2x4x200 800配速 休75秒 組休3分')).toMatchObject(want);
    expect(block('2x4x200 800配速')).toMatchObject({ sets: 2, reps: 4, restAuto: true });
  });
  it('時間課是分鐘不是公尺', () => {
    expect(block('3x10分 閾值')).toMatchObject({ unit: 'time', durationSec: 600, reps: 3, intensityMode: 'MAS' });
    expect(block('30分 輕鬆跑')).toMatchObject({ unit: 'time', durationSec: 1800, reps: 1, repRestSec: 0 });
  });
  it('Flying Run 各種寫法', () => {
    for (const t of ['Flying 20m x 5', 'fly 20m x 5', '5x20m flying run', '5x20m 飛躍跑']) expect(block(t), t).toMatchObject({ fly: true, distanceM: 20, reps: 5, intensityMode: 'MSS' });
  });
  it('缺強度就問，不自己猜', () => {
    expect(parseQuickEntry('5x600')).toMatchObject({ ok: true, needsPace: true });
    expect(parseQuickEntry('6x200m @85% 休2分')).toMatchObject({ ok: true, needsBase: true });
    expect(parseQuickEntry('6x200m @85% 休2分', { base: 'PB_200m' })).toMatchObject({ needsBase: false, groupIds: ['sprint'], block: { intensityMode: 'PB_200m', lowPct: 85, repRestSec: 120 } });
  });
  it('分段課、看不懂的', () => {
    expect(block('200-400-600-400-200 1500配速')).toMatchObject({ runMode: 'compound', intensityMode: 'PB_1500m' });
    expect(block('200-400-600-400-200 1500配速').steps).toHaveLength(5);
    expect(block('600+200 800配速').steps.map((s) => s.distanceM)).toEqual([600, 200]);
    for (const t of ['', '今天跑開心', '5x', '800配速']) expect(parseQuickEntry(t).ok, t).toBe(false);
  });
  it('常用範本每一個都能直接用', () => {
    for (const t of QUICK_TEMPLATES) expect(parseQuickEntry(t.text), t.text).toMatchObject({ ok: true, needsBase: false, needsPace: false });
  });
});

describe('預設課表', () => {
  it('34 份都進課表庫，J01–J16 還在，出處不亂掛', () => {
    expect(FIELD_WORKOUT_SPECS).toHaveLength(34);
    const list = mergeBuiltinWorkouts([]);
    for (const w of FIELD_WORKOUT_SPECS) {
      const built = list.find((x) => x.id === w.id);
      expect(built, w.id).toBeTruthy();
      expect(built.benefits, w.id).toBeTruthy();
      if (/^f[rujd]/.test(w.id)) expect(built.sourceRef.url, w.id).toBe('');
    }
    expect(list.some((w) => w.id === 'j01')).toBe(true);
  });
  it('畫面上看不到舊的說法', () => {
    for (const w of mergeBuiltinWorkouts(ALL_DEFAULT_WORKOUTS)) expect([w.name, w.cues, w.benefits, w.structure?.standardText, w.structure?.unitDesc, ...(w.segments || []).map((x) => x.label)].join(' '), w.id).not.toMatch(/飛躍|標誌盤|巡航|喚醒|決戰|指揮/);
  });
});

describe('選手側欄', () => {
  it('部位清單只挑有狀況的，不會把物件丟給畫面', () => {
    expect(sorePartsOf(DEFAULT_ATHLETES[0].injuryStatus)).toEqual([]);
    expect(sorePartsOf([{ part: '膝蓋', level: 'pain', note: '' }, { part: '小腿', level: 'normal' }])).toEqual([{ part: '膝蓋', level: 'pain', text: '膝蓋會痛' }]);
    expect(sorePartsOf(undefined)).toEqual([]);
  });
  it('開著視窗或正在打字時，方向鍵不換人', () => {
    const doc = (open) => ({ activeElement: null, querySelector: () => (open ? {} : null) });
    expect(panelKeyAllowed({ tagName: 'BUTTON' }, doc(true))).toBe(false);
    expect(panelKeyAllowed({ tagName: 'INPUT' }, doc(false))).toBe(false);
    expect(panelKeyAllowed({ tagName: 'BUTTON' }, doc(false))).toBe(true);
  });
  it('照名單順序換人，頭尾相接', () => {
    expect(stepInOrder(['a', 'b', 'c'], 'c', 1)).toBe('a');
    expect(stepInOrder(['a', 'b', 'c'], 'a', -1)).toBe('c');
    expect(stepInOrder(['a', 'b'], 'x', 1)).toBe('x');
  });
});

describe('手錶資料', () => {
  const END = '2026-12-21';
  const runs = (over = () => ({})) => Array.from({ length: 30 }, (_, i) => ({ id: `r${i}`, date: addDaysToDateKey('2026-11-22', i), source: 'Garmin', activityType: 'Run', durationMin: 40, distanceKm: 7, avgHr: 150, ...over(i) }));
  const pmcOf = (trainingLog, loadMode) => computeFullAthleteAnalytics({ id: 'g', name: 'g', groupId: 'distance', trainingLog }, { loadMode, endDate: END }).pmc;
  it('自動模式：每堂都有心率才判讀，用同一套 7／28 天公式', () => {
    expect(pmcOf(runs(), 'srpe').loadUnreadable).toBe(true);
    const auto = pmcOf(runs(), 'auto');
    expect(auto.loadUnreadable).toBe(false);
    expect(auto.acwr).toBeCloseTo(1, 1);
  });
  it('20 堂課只有 1 堂有心率，不能說負荷平穩', () => {
    const one = pmcOf(runs((i) => (i === 10 ? {} : { avgHr: 0 })), 'auto');
    expect(one.loadUnreadable).toBe(true);
    expect(one.acwrLabel).toContain('暫不判讀');
  });
  it('長途單車的上限，每週總量也要照上限算', () => {
    const log = [...runs(), { id: 'ride', date: '2026-12-20', source: 'Garmin', activityType: 'Ride', durationMin: 300, distanceKm: 114, avgHr: 160 }];
    const p = pmcOf(log, 'auto');
    expect(p.history.find((h) => h.id === 'ride').effectiveLoad).toBe(180);
    expect(p.weekLoad).toBeLessThan(180 + p.history[0].trimp * 8);
    expect(p.history.find((h) => h.id === 'ride').sessionEf).toBeNull();
  });
  it('不是今天量的，不當成今天', () => {
    const old = { hrv: { todayRmssd: 70, todayRhr: 50 }, sleep: { hours: 8 }, today: END };
    expect(todayMorning(old)).toMatchObject({ hrv: { todayRmssd: null, todayRhr: null }, sleep: { hours: null } });
    expect(todayMorning({ ...old, hrv: { ...old.hrv, measuredOn: END } }).hrv.todayRmssd).toBe(70);
    expect(todayMorning({ ...old, logs: [{ date: END, hrvMs: 66 }] }).hrv.todayRmssd).toBe(66);
  });
  it('同步時歷史合併；今天沒量到 HRV，不留昨天的', () => {
    const before = { hrv: { todayRmssd: 70, measuredOn: '2026-12-20', wellnessHistory: [{ date: '2026-10-01', hrv_ms: 60 }, { date: '2026-12-20', hrv_ms: 70 }] }, sleep: {} };
    const { hrv } = mergeWellness(before, { date: END, hrvMs: null, rhrBpm: 48, hrvHistory: [{ date: END, rhr_bpm: 48 }] });
    expect(hrv.wellnessHistory.map((x) => x.date)).toEqual(['2026-10-01', '2026-12-20', END]);
    expect(hrv).toMatchObject({ todayRmssd: null, todayRhr: 48, measuredOn: END });
  });
  it('兩個月前的 HRV 不能說「正常」，而且要寫日期', () => {
    const readings = Array.from({ length: 30 }, (_, i) => [addDaysToDateKey('2026-09-20', i), 60 + (i % 5)]);
    const r = evaluateHrvTrend(readings, { todayKey: END });
    expect(r.hrvStatus).toBe('pending');
    expect(formatHrvLatest(r)).toContain('10/19 量的');
  });
});
