import { describe, expect, it } from 'vitest';
import { scoreStatus } from '../statusScore';
import { buildStatusInput } from '../statusScoreInput';
import { addDaysToDateKey } from '../../../utils/taipeiDate';

const usual = { days: 30, fatigue: 2, soreness: 2, sleep: 2, stress: 2 };
const good = { isToday: true, fatigue: 2, soreness: 2, sleep: 2, stress: 2 };
const okSession = { ageDays: 1, completionPct: 100, rpe: 7, expectedRpe: 7 };
const hardSession = { ageDays: 1, completionPct: 66.7, rpe: 9, expectedRpe: 7 };
const okLoad = { days: 40, coverage: 0.85, weekRatio: 1.05 };
const full = { morning: good, baseline: usual, session: okSession, load: okLoad };

// 規範文件「測試結果」的案例：[名稱, 輸入, 分數, 等級]
const CASES = [
  ['完全沒資料', {}, null, 'UNKNOWN'],
  ['只有手錶', { load: { days: 40, coverage: 0, weekRatio: null } }, null, 'UNKNOWN'],
  ['一切正常', full, 96, 'A'],
  ['新選手第 5 天疲勞 3', { morning: { ...good, fatigue: 3 }, baseline: { days: 5 }, session: okSession }, 87, 'A'],
  ['疲勞 4 痠痛 3', { ...full, morning: { ...good, fatigue: 4, soreness: 3 } }, 79, 'B'],
  ['6 趟完成 4 趟又疲勞', { ...full, morning: { ...good, fatigue: 4, soreness: 4, sleep: 3 }, session: hardSession }, 51, 'C'],
  ['6 趟完成 4 趟但晨間正常', { ...full, session: hardSession }, 75, 'B'],
  ['疼痛 5/10', { ...full, pain: { severity: 5 } }, 39, 'D'],
  ['疼痛 2/10', { ...full, pain: { severity: 2 } }, 59, 'C'],
  ['紅旗', { ...full, redFlag: true }, null, 'STOP'],
  ['HRV 過期不採用', { ...full, device: { hrvIn7d: 0, hrvBaseN: 40, hrvZ: -2 } }, 96, 'A'],
  ['HRV 低且心率高', { ...full, device: { hrvIn7d: 5, hrvBaseN: 40, hrvZ: -1.5, rhrToday: true, rhrBaseN: 30, rhrDelta: 6 } }, 79, 'B'],
  ['考試週壓力 5 睡 5.5 小時', { ...full, morning: { ...good, fatigue: 3, sleep: 4, stress: 5, sleepHours: 5.5 } }, 74, 'B'],
  ['沒有晨報', { session: okSession, load: okLoad, baseline: usual }, null, 'UNKNOWN'],
  ['漏答壓力', { ...full, morning: { ...good, stress: null } }, null, 'UNKNOWN'],
  ['漏答疼痛題', { ...full, painAnswered: false }, null, 'UNKNOWN'],
  ['四題都是 5', { ...full, morning: { isToday: true, fatigue: 5, soreness: 5, sleep: 5, stress: 5 } }, 39, 'D'],
  ['教練調整趟數', { ...full, session: { ...okSession, completionPct: 60, incompleteReason: 'coach' } }, 95, 'A'],
  ['負荷 1.8 倍只計分', { ...full, load: { ...okLoad, weekRatio: 1.8 } }, 86, 'A'],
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
    const rookie = { morning: { ...good, fatigue: 5, soreness: 4, sleep: 4 }, baseline: { days: 3 }, painAnswered: true };
    expect(scoreStatus(rookie).action).toContain('由教練確認');
  });

  it('任何一題答得更差，分數都不會變高', () => {
    for (let f = 1; f <= 4; f += 1) {
      for (let s = 1; s <= 5; s += 1) {
        const at = (fatigue) =>
          scoreStatus({ ...full, painAnswered: true, morning: { ...good, fatigue, sleep: s } }).score;
        expect(at(f + 1)).toBeLessThanOrEqual(at(f));
      }
    }
  });
});

describe('今日狀態分：由 App 資料組成輸入', () => {
  const today = '2026-12-16';
  const report = (offset, over = {}) => ({
    id: `r${offset}`,
    date: addDaysToDateKey(today, -offset),
    source: 'Manual',
    durationMin: 60,
    cr10: 5,
    doms: 2,
    hooperSleep: 2,
    hooperFatigue: 2,
    hooperStress: 2,
    ...over,
  });
  const check = { date: today, sleep: 2, fatigue: 2, doms: 2, stress: 2, hasPain: false };
  const athlete = { todayCheck: check, trainingLog: Array.from({ length: 35 }, (_, i) => report(i + 1)) };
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

  it('沒有預定強度時不計上一堂反應，信心為低', () => {
    const r = run();
    expect(r.result.domains.B).toBeUndefined();
    expect(r.result.confidence).toBe('low');
  });

  it('不能把「不知道」當成「不痛」', () => {
    expect(run({ todayCheck: null }).missing).toContain('還沒回報');
    expect(run({ todayCheck: undefined }).missing).toContain('讀取失敗');
    expect(run({}, { painLoaded: false }).result.score).toBeNull();
    expect(run({ todayCheck: { ...check, hasPain: null } }).result.score).toBeNull();
    const lost = run({ todayCheck: { ...check, hasPain: true } });
    expect(lost.result.score).toBeNull();
    expect(lost.missing).toContain('明細沒有送到');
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
    expect(r.input.device.hrvIn7d).toBe(0);
    expect(r.result.domains.D).toBeUndefined();
  });

  it('連續 7 天疲勞 4 分要提醒約談', () => {
    const tired = Array.from({ length: 35 }, (_, i) => report(i + 1, { hooperFatigue: 4 }));
    const r = run({ trainingLog: tired, todayCheck: { ...check, fatigue: 4 } });
    expect(r.result.caps.map((c) => c.reason).join()).toContain('約談');
  });
});
