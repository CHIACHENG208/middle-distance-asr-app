import { describe, expect, it } from 'vitest';
import { computeHooperIndex } from '../../../engine/loadEngine';
import { computeFullAthleteAnalytics } from '../../../engine/metricsEngine';
import { DEFAULT_ATHLETES } from '../../../data/defaultAthletes';
import { recoveryInputs } from '../dailyChecks';
import { resultDraft } from '../sessionResult';
import { firstPart, preCheckOn, weekReport } from '../weekReport';

const today = '2026-12-31'; // 星期四
const four = (n) => ({ sleep: n, fatigue: n, doms: n, stress: n });
const pre = (date, n = 2) => ({ date, timing: 'pre', ...four(n), hasPain: false });
const log = (date, over = {}) => ({ id: date, date, source: 'Manual', durationMin: 60, cr10: 5, ...over });
const session = { id: 's', blocks: [] };
const sheet = { payload: { days: [1, 1, 1, 1, 0, 1, 1].map((n) => ({ sessions: n ? [session] : [] })) } };

describe('一週的回報', () => {
  const athlete = { id: 'a', groupId: 'distance', todayCheck: null, preChecks: [pre('2026-12-28'), pre('2026-12-29')], trainingLog: [log('2026-12-28'), { ...log('2026-12-30'), source: 'Garmin', cr10: null }] };
  const week = weekReport({ athlete, sheet, at: today, today });
  it('練前、練後分開看；手錶同步的不算練後填了', () => {
    expect(week.map((d) => [d.dow, d.pre, d.post])).toEqual([['一', true, true], ['二', true, false], ['三', false, false], ['四', false, false], ['五', false, false], ['六', false, false], ['日', false, false]]);
    expect(week.filter((d) => d.owe).map((d) => d.date)).toEqual(['2026-12-29', '2026-12-30']);
  });
  it('還沒到和 60 天以前的不能點，沒排課的不算沒填', () => {
    expect(week.map((d) => d.canOpen)).toEqual([true, true, true, true, false, false, false]);
    expect(week[4].off).toBe('休');
    expect(weekReport({ athlete, sheet, at: '2026-10-20', today }).some((d) => d.canOpen)).toBe(false);
  });
  it('請假、停練不算沒填；請假還沒同意的照算', () => {
    const leave = (status) => [{ id: 'l', athleteId: 'a', leaveType: 'sick', startDate: '2026-12-29', endDate: '2026-12-29', status }];
    const stop = [{ type: 'stop_practice', startDate: '2026-12-30', endDate: '2026-12-30' }];
    const owe = (o) => weekReport({ athlete, sheet, at: today, today, ...o }).filter((d) => d.owe).length;
    expect(owe({ leaves: leave('approved'), teamEvents: stop })).toBe(0);
    expect(owe({ leaves: leave('pending') })).toBe(2);
  });
  it('沒有課表的那週，不寫休，也不說他沒填', () => {
    expect(weekReport({ athlete, sheet: null, at: today, today }).every((d) => !d.off && !d.owe)).toBe(true);
  });
  it('練後才答的四題不算練前', () => {
    expect(preCheckOn({ todayCheck: { date: today, timing: 'post', ...four(3) } }, today)).toBe(null);
  });
});

it('打開回報頁先給哪一邊', () => {
  const at = (o) => firstPart({ athlete: {}, date: today, today, hour: 7, ...o });
  expect(at({})).toBe('pre');
  expect(at({ hour: 17 })).toBe('post');
  expect(at({ trained: true })).toBe('post');
  expect(at({ athlete: { todayCheck: pre(today) } })).toBe('post');
  expect(at({ date: '2026-12-30' })).toBe('post');
});

describe('四題只在練前問之後，教練看到的身體恢復', () => {
  const read = (a) => { const r = recoveryInputs(a, today); return computeHooperIndex(r.direct, r.logs); };
  it('練後沒有四題，還是看得到練前答的', () => {
    expect(read({ todayCheck: pre(today, 4), trainingLog: [log(today)] })).toMatchObject({ total: 16, status: 'red' });
  });
  it('練前後來改過，用改過的，不用練後那筆裡的舊數字', () => {
    const old = log(today, { hooperSleep: 5, hooperFatigue: 5, hooperStress: 5, doms: 5 });
    expect(read({ hooper: { ...four(5), updatedAt: '2026-12-31T01:00:00Z' }, todayCheck: pre(today, 1), trainingLog: [old] }).total).toBe(4);
  });
  it('以前存在練後的四題照舊', () => {
    expect(read({ trainingLog: [log('2026-12-30', { hooperSleep: 3, hooperFatigue: 3, hooperStress: 3, doms: 3 })] }).total).toBe(12);
  });
  it('四題隔太久沒答，不拿舊的叫他今天減量；昨天答的還算', () => {
    const full = (date) => computeFullAthleteAnalytics({ ...DEFAULT_ATHLETES[1], hooper: {}, todayCheck: null, preChecks: [pre(date, 5)], trainingLog: [log('2026-12-30')] }, { endDate: today });
    expect(full('2026-12-26').hooper).toMatchObject({ hasData: false, total: null });
    expect(full('2026-12-26').hooper.history).toHaveLength(1);
    expect(full('2026-12-30').hooper.total).toBe(20);
  });
});

it('改以前的回報，趟數放得回去；沒填趟數就不帶', () => {
  expect(resultDraft({ title: '下午 6×1000m', completedReps: 4, plannedReps: 6, incompleteReason: 'tired' })).toEqual({ completedReps: 4, incompleteReason: 'tired', resultTitle: '下午 6×1000m' });
  expect(resultDraft({ completedReps: null })).toEqual({});
  expect(resultDraft(undefined)).toEqual({});
});
