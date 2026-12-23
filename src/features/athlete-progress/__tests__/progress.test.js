import { describe, expect, it } from 'vitest';
import { earnedText, eventProgress, gainText, headlineProgress, lastSame, lastSameText, sparkPoints, weekSessions } from '../progressModel';
import { recentBests } from '../../team-bests/teamBestsModel';
import { summarizeAthleteStatus, describePacingTone } from '../../athlete-today/todayViewModel';

const row = (event, mark, date, wind = null) => ({ id: `${event}${date}`, event, mark_raw: mark, meet_date: date, wind });
const log = (date, cr10, completedReps, extra = {}) => ({ date, source: 'Manual', cr10, sessionResult: { title: '下午 6×200m', plannedReps: 6, unit: '趟', completedReps, ...extra } });

describe('只跟自己以前比', () => {
  it('變好才有字：秒數、公分、公尺、全能分數', () => {
    expect(gainText('100m', 12.3, 12.9)).toBe('快了 0.60 秒');
    expect(gainText('100m', 12.9, 12.3)).toBe('');
    expect(gainText('跳遠', 5.31, 5.2)).toBe('多了 11 cm');
    expect(gainText('鐵餅', 31.5, 29.2)).toBe('多了 2.30 m');
    expect(gainText('全能運動', 1900, 1863)).toBe('多了 37 分');
    expect(gainText('100m', null, 12)).toBe('');
  });
  it('第一場到最好的一場；超風不算；沒進步就不說', () => {
    const r = [row('100m', '12.90', '2026-09-20'), row('100m', '12.10', '2026-10-01', 2.6), row('100m', '12.55', '2026-10-18'), row('100m', '12.70', '2026-12-01')];
    const p = eventProgress(r, '100m');
    expect(p.series).toHaveLength(3);
    expect(p.best.mark).toBe('12.55');
    expect(p.gain).toBe('快了 0.35 秒');
    expect(eventProgress([row('100m', '12.3', '2026-09-20'), row('100m', '12.9', '2026-10-20')], '100m').gain).toBe('');
    expect(eventProgress([], '100m')).toBeNull();
  });
  it('主項沒進步就改說有進步的那一項；沒成績就什麼都不放', () => {
    const r = [row('100m', '12.3', '2026-09-20'), row('200m', '26.0', '2026-09-20'), row('200m', '25.1', '2026-10-20')];
    expect(headlineProgress({ mainEvent: '100m' }, r)).toMatchObject({ event: '200m', gain: '快了 0.90 秒' });
    expect(headlineProgress({ mainEvent: '100m' }, r.slice(0, 1))).toMatchObject({ event: '100m', gain: '' });
    expect(headlineProgress({ mainEvent: '100m' }, [])).toBeNull();
  });
  it('折線往上就是變好，跑步和跳遠都一樣', () => {
    const [a, b] = sparkPoints('100m', [{ val: 12.9 }, { val: 12.3 }]);
    expect(b.y).toBeLessThan(a.y);
    const [c, d] = sparkPoints('跳遠', [{ val: 5.2 }, { val: 5.5 }]);
    expect(d.y).toBeLessThan(c.y);
    expect(sparkPoints('100m', [{ val: 12 }])).toEqual([]);
  });
});

describe('練完之後', () => {
  it('上次同一堂：時段不同也算，趟數不同或因為痛停下來的不算', () => {
    const logs = [log('2026-12-10', 7, 6), log('2026-12-17', 6, 3, { incompleteReason: 'pain' }), log('2026-12-24', 5, 6)];
    const last = lastSame(logs, { label: '晨操 6×200m', plannedReps: 6 }, '2026-12-24');
    expect(last.date).toBe('2026-12-10');
    expect(lastSameText(last)).toBe('上次 12/10　6 趟都做完，累 7/10');
    expect(lastSame(logs, { label: '6×200m', plannedReps: 8 }, '2026-12-24')).toBeNull();
    expect(lastSameText(null)).toBe('');
  });
  it('只說這次真的做到的；有痛、沒做完又沒比較多，就不說', () => {
    const before = log('2026-12-10', 7, 6);
    const say = (today, prev = before, hadPain = false) => earnedText({ logs: [prev, today].filter(Boolean), today: '2026-12-24', hadPain });
    expect(say(log('2026-12-24', 5, 6))).toBe('同一堂課，上次累 7，這次 5');
    expect(say(log('2026-12-24', 8, 6))).toBe('6 趟都做完了');
    expect(say(log('2026-12-24', 5, 6), before, true)).toBe('');
    expect(say(log('2026-12-24', 8, 4))).toBe('');
    expect(say(log('2026-12-24', 8, 5), log('2026-12-10', 8, 3))).toBe('比上次多做 2 趟');
    expect(say(log('2026-12-24', 8, null), null)).toBe('');
    expect(earnedText({ logs: [], today: '2026-12-24' })).toBe('');
  });
  it('這週的堂數', () => {
    const plan = { days: [{ dayKey: 'mon', sessions: [{ id: 'am' }, { id: 'pm' }] }, { dayKey: 'tue', sessions: [] }] };
    expect(weekSessions(plan, (d, s) => s === 'am')).toMatchObject({ total: 2, done: 1 });
    expect(weekSessions(null, () => true)).toMatchObject({ total: 0, done: 0 });
  });
});

it('最近創下最佳的隊友：同組在前、一人一次、太久以前的不列', () => {
  const e = (athleteKey, groupId, markDate, rank = 1) => ({ athleteKey, groupId, markDate, rank });
  const boards = [
    { event: '100m', entries: [e('a', 'sprint', '2026-12-20'), e('b', 'jumps', '2026-12-01', 2), e('c', 'sprint', '2026-09-01', 3), e('d', 'sprint', '', 4)] },
    { event: '200m', entries: [e('a', 'sprint', '2026-12-10')] },
    { event: '4x100m接力', isRelay: true, entries: [e('z', 'jumps', '2026-12-20')] },
  ];
  expect(recentBests(boards, { today: '2026-12-24', groupId: 'jumps' }).map((r) => r.athleteKey)).toEqual(['b', 'a']);
});

describe('今天頁不說讓人擔心又沒用的話', () => {
  it('照常練的日子不顯示給教練看的原因；要改課表才說', () => {
    expect(describePacingTone({ dailyAction: { action: 'watch', reasons: ['本週訓練強度變化太少'], note: '資料不足，僅供參考' } }).why).toBe('');
    expect(describePacingTone({ dailyAction: { action: 'reduce', reasons: ['這週練太多'] } }).why).toBe('這週練太多');
  });
  it('沒有資料的欄位標成 empty，畫面不放', () => {
    expect(summarizeAthleteStatus({}, { pmc: {}, hooper: {} }).every((s) => s.empty)).toBe(true);
  });
});
