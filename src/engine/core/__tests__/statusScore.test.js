import { describe, expect, it } from 'vitest';
import { ITEMS, scoreStatus } from '../statusScore';
import { buildStatusInput } from '../statusScoreInput';
import { readWatch } from '../watchSignals';
import { addDaysToDateKey } from '../../../utils/taipeiDate';

const usual = { days: 30, fatigue: 2, soreness: 2, sleep: 2, stress: 2 };
const good = { isToday: true, fatigue: 2, soreness: 2, sleep: 2, stress: 2 };
const okSession = { ageDays: 1, completionPct: 100, rpe: 7, expectedRpe: 7 };
const hardSession = { ageDays: 1, completionPct: 66.7, rpe: 9, expectedRpe: 7 };
const full = { pre: good, baseline: usual, session: okSession };

// 規範文件「測試結果」的案例：[名稱, 輸入, 分數, 等級]
const CASES = [
  ['完全沒資料', {}, null, 'UNKNOWN'],
  ['只有手錶', { device: { hrvIn7d: 5, hrvBaseN: 40, hrvZ: 0 } }, null, 'UNKNOWN'],
  ['一切正常', full, 94, 'A'],
  ['新選手第 5 天疲勞 3', { pre: { ...good, fatigue: 3 }, baseline: { days: 5 }, session: okSession }, 82, 'A'],
  ['疲勞 4 痠痛 3', { ...full, pre: { ...good, fatigue: 4, soreness: 3 } }, 72, 'B'],
  ['6 趟完成 4 趟又疲勞', { ...full, pre: { ...good, fatigue: 4, soreness: 4, sleep: 3 }, session: hardSession }, 47, 'C'],
  ['6 趟完成 4 趟但練前正常', { ...full, session: hardSession }, 83, 'A'],
  ['疼痛 5/10', { ...full, pain: { severity: 5 } }, 39, 'D'],
  ['疼痛 2/10', { ...full, pain: { severity: 2 } }, 59, 'C'],
  ['紅旗', { ...full, redFlag: true }, null, 'STOP'],
  ['考試週壓力 5 睡 5.5 小時', { ...full, pre: { ...good, fatigue: 3, sleep: 4, stress: 5, sleepHours: 5.5 } }, 59, 'C'],
  ['沒有晨報', { session: okSession, baseline: usual }, null, 'UNKNOWN'],
  ['漏答壓力', { ...full, pre: { ...good, stress: null } }, null, 'UNKNOWN'],
  ['漏答疼痛題', { ...full, painAnswered: false }, null, 'UNKNOWN'],
  ['四題都是 5', { ...full, pre: { isToday: true, fatigue: 5, soreness: 5, sleep: 5, stress: 5 } }, 18, 'D'],
  ['教練調整趟數', { ...full, session: { ...okSession, completionPct: 60, incompleteReason: 'coach' } }, 93, 'A'],
];

describe('今日狀態分：規範案例', () => {
  it.each(CASES)('%s', (_name, input, score, band) => {
    const r = scoreStatus({ painAnswered: true, ...input });
    expect(r.score).toBe(score);
    expect(r.band).toBe(band);
  });

  it('有疼痛一律改用替代課表；回歸中依階段；資料少的減量要教練確認', () => {
    expect(scoreStatus({ ...full, painAnswered: true, pain: { severity: 2 } }).action).toContain('替代課表');
    expect(scoreStatus({ ...full, painAnswered: true, rtpStage: 2 }).action).toContain('第 2 階段');
    const rookie = { pre: { ...good, fatigue: 5, soreness: 4, sleep: 4 }, baseline: { days: 3 }, painAnswered: true };
    expect(scoreStatus(rookie).action).toContain('先和選手確認');
    expect(scoreStatus({ ...rookie, session: hardSession }).action).toContain('由教練確認');
  });

  it('骨骼相關部位疼痛不給分，先確認；紅旗仍優先', () => {
    const r = scoreStatus({ ...full, painAnswered: true, bonePain: true, pain: { severity: 1 } });
    expect(r).toMatchObject({ score: null, band: 'BONE' });
    expect(scoreStatus({ ...full, painAnswered: true, bonePain: true, redFlag: true }).band).toBe('STOP');
  });

  it('負荷不再影響分數', () => {
    const base = scoreStatus({ ...full, painAnswered: true }).score;
    expect(scoreStatus({ ...full, painAnswered: true, load: { days: 40, coverage: 1, weekRatio: 2 } }).score).toBe(base);
  });

  it('練前狀態占 80 分，上一堂反應占 20 分', () => {
    const sum = (d) => Object.values(ITEMS).filter((i) => i.domain === d).reduce((t, i) => t + i.points, 0);
    expect([sum('A'), sum('B')]).toEqual([80, 20]);
  });

  it('上一堂不理想只提醒，不另外壓低分數', () => {
    const r = scoreStatus({ ...full, painAnswered: true, session: hardSession });
    expect(r.sessionPoor).toBe(true);
    expect(r.caps).toEqual([]);
  });

  it('手錶數值不影響分數', () => {
    const device = { hrvIn7d: 7, hrvBaseN: 40, hrvZ: -2, rhrToday: true, rhrBaseN: 30, rhrDelta: 12 };
    expect(scoreStatus({ ...full, painAnswered: true, device }).score).toBe(94);
  });

  it('差 1 級就會改變建議時標示臨界；狀態明確時不標', () => {
    expect(scoreStatus({ ...full, painAnswered: true }).borderline).toEqual([]);
    const near = scoreStatus({ painAnswered: true, pre: { ...good, fatigue: 4, soreness: 4 }, baseline: usual });
    expect(near.borderline.length).toBeGreaterThan(0);
  });

  it('任何一題答得更差，分數都不會變高', () => {
    for (let f = 1; f <= 4; f += 1) {
      for (let s = 1; s <= 5; s += 1) {
        const at = (fatigue) =>
          scoreStatus({ ...full, painAnswered: true, pre: { ...good, fatigue, sleep: s } }).score;
        expect(at(f + 1)).toBeLessThanOrEqual(at(f));
      }
    }
  });
});

describe('今日狀態分：由 App 資料組成輸入', () => {
  const today = '2026-12-16';
  const preCheck = (offset, over = {}) => ({
    date: addDaysToDateKey(today, -offset),
    timing: 'pre',
    doms: 2,
    sleep: 2,
    fatigue: 2,
    stress: 2,
    ...over,
  });
  const check = { date: today, timing: 'pre', sleep: 2, fatigue: 2, doms: 2, stress: 2, hasPain: false };
  const athlete = { todayCheck: check, trainingLog: [], preChecks: Array.from({ length: 35 }, (_, i) => preCheck(i + 1)) };
  const run = (over = {}, opts = {}) => {
    const built = buildStatusInput({ athlete: { ...athlete, ...over }, today, ...opts });
    return { ...built, result: scoreStatus(built.input) };
  };

  it('個人基線不含今天，並可累積超過 28 天', () => {
    const r = run();
    expect(r.input.baseline).toMatchObject({ days: 35, fatigue: 2 });
    expect(r.result.score).toBeGreaterThanOrEqual(80);
    expect(r.missing).toBe('');
  });

  it('沒有預定強度時不計上一堂反應，信心最高到中', () => {
    const r = run();
    expect(r.result.domains.B).toBeUndefined();
    expect(r.result.confidence).toBe('medium');
  });

  it('上一堂有預定與實際時計分，信心可到高；過期、當天或教練調整的不採用', () => {
    const log = (offset, result = {}, cr10 = 9) => ({
      date: addDaysToDateKey(today, -offset), cr10,
      sessionResult: { plannedReps: 6, completedReps: 4, expectedRpe: 7, incompleteReason: 'tired', ...result },
    });
    const r = run({ trainingLog: [log(3, { completedReps: 6 }, 7), log(1)] });
    expect(r.input.session).toMatchObject({ ageDays: 1, rpe: 9, expectedRpe: 7 });
    expect(r.result.domains.B.max).toBe(18);
    expect(r.result.sessionPoor).toBe(true);
    expect(r.result.confidence).toBe('high');
    expect(run({ trainingLog: [log(5)] }).result.domains.B).toBeUndefined();
    expect(run({ trainingLog: [log(0)] }).result.domains.B).toBeUndefined();
    expect(run({ trainingLog: [log(1, { incompleteReason: 'coach' })] }).result.items.map((i) => i.key)).not.toContain('completion');
    expect(run({ trainingLog: [log(1, { completedReps: null })] }).result.domains.B.max).toBe(10);
  });

  it('不能把「不知道」當成「不痛」', () => {
    expect(run({ todayCheck: null }).missing).toContain('還沒填練前問卷');
    expect(run({ todayCheck: undefined }).missing).toContain('讀取失敗');
    expect(run({}, { painLoaded: false }).result.score).toBeNull();
    expect(run({ todayCheck: { ...check, hasPain: null } }).result.score).toBeNull();
    const lost = run({ todayCheck: { ...check, hasPain: true } });
    expect(lost.result.score).toBeNull();
    expect(lost.missing).toContain('明細沒有送到');
  });

  it('練後才答的四題不計分，也不會混進個人平常值', () => {
    const r = run({ todayCheck: { ...check, timing: 'post' } });
    expect(r.result.score).toBeNull();
    expect(r.missing).toContain('只有練後回報');
    const log = { date: addDaysToDateKey(today, -1), source: 'Manual', doms: 5, hooperSleep: 5, hooperFatigue: 5, hooperStress: 5 };
    expect(run({ preChecks: [], trainingLog: [log] }).input.baseline.days).toBe(0);
  });

  it('小腿前側痛 1 分也要先確認', () => {
    const r = run({ todayCheck: { ...check, hasPain: true } }, { painEntries: [{ nrs: 1, siteCode: 'shin_front' }] });
    expect(r.result.band).toBe('BONE');
  });

  it('昨天的回報不能拿來算今天', () => {
    expect(run({ todayCheck: { ...check, date: addDaysToDateKey(today, -1) } }).result.score).toBeNull();
  });

  it('疼痛以當天最高分計算', () => {
    const r = run({ todayCheck: { ...check, hasPain: true } }, { painEntries: [{ nrs: 2 }, { nrs: 5 }] });
    expect(r.result.score).toBeLessThanOrEqual(39);
  });

  it('HRV 要看從今天往回 7 天，不是最後一次量測往回 7 天', () => {
    const old = Array.from({ length: 30 }, (_, i) => ({ date: addDaysToDateKey(today, -(i + 10)), hrv_ms: 60 + (i % 5) }));
    const r = run({ hrv: { wellnessHistory: old } });
    expect(r.watch.signals[0].status).toBeNull();
  });

  it('連續 7 天疲勞 4 分要提醒約談', () => {
    const tired = Array.from({ length: 35 }, (_, i) => preCheck(i + 1, { fatigue: 4 }));
    const r = run({ preChecks: tired, todayCheck: { ...check, fatigue: 4 } });
    expect(r.result.caps.map((c) => c.reason).join()).toContain('約談');
  });
});

describe('手錶：另外判讀', () => {
  const enough = { hrvIn7d: 5, hrvBaseN: 30, hrvZ: 0, rhrToday: true, rhrBaseN: 20, rhrDelta: 1 };
  const status = (over) => readWatch({ ...enough, ...over }).signals.map((x) => x.status);

  it('HRV 偏低與偏高都標示，安靜心率只標偏高', () => {
    expect(status({})).toEqual(['normal', 'normal']);
    expect(status({ hrvZ: -0.8 })[0]).toBe('low');
    expect(status({ hrvZ: 0.8 })[0]).toBe('high');
    expect(status({ rhrDelta: 5 })[1]).toBe('high');
    expect(status({ rhrDelta: -8 })[1]).toBe('normal');
  });

  it('筆數不足不判讀；完全沒有手錶就不顯示', () => {
    expect(status({ hrvIn7d: 2 })[0]).toBeNull();
    expect(status({ rhrToday: false })[1]).toBeNull();
    expect(readWatch({}).hasData).toBe(false);
  });
});
