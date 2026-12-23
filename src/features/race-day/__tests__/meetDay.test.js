import { describe, expect, it } from 'vitest';
import { parseScheduleRows } from '../excelNoticeParser';
import { syncCompetitions, unlinkCompetition } from '../meetCalendarSync';
import { advanceTo, athleteDay, backPlan, clearDelay, dayBoard, delayOf, meetDays, setCells, setGather, setResult, setTiming } from '../meetDayModel';
import { leaveText, schoolNotice, tripNotice, wholeNotice } from '../meetNotices';
import { nextMeetOf, seasonSchedule } from '../raceCountdown';
import { shiftMeetEntryTimes } from '../raceDayModel';
import { mergePersonalRaceEntries } from '../personalRaceTimeline';
import { myDay, needsResult, nextStep, pickMyMeet, todaySteps, untilText } from '../athlete/raceTodayModel';
import { normalizeAppConfig } from '../../../utils/storage';

const D = '2027-03-02';
const people = ['a', 'b', 'c', 'd'].map((id, i) => ({ id, name: `選手${id}`, classSeat: `80${i + 1}-01`, mainEvent: '100m' }));
// 場次用實際存檔的格式：時間在 timeSlots，不是 raceTime
const entry = (id, eventName, time, athleteIds, over = {}) => ({ id, date: D, eventName, round: '預賽', category: 'track', timeSlots: time ? [].concat(time).map((t) => ({ label: '起賽', time: t })) : [], checkinBeforeMin: null, athleteIds, delayMins: 0, ...over });
const meet = (entries, over = {}) => ({ id: 'm1', name: '市中運', status: 'published', start_date: D, end_date: '2027-03-04', default_checkin_mins: { track: 45, field: 60, relay: 45, combined: 60 }, assemblies: [], notices: [], entries, ...over });
const rowOf = (board, id) => board.rows.find((r) => r.athlete.id === id).day;

describe('多日比賽：日期和集合時間', () => {
  it('列出每一天；落在期間外的場次也看得到；沒填日期不會當', () => {
    expect(meetDays(meet([]))).toEqual([D, '2027-03-03', '2027-03-04']);
    expect(meetDays(meet([entry('x', '100m', '09:00', ['a'], { date: '2027-03-06' })]))).toContain('2027-03-06');
    expect(meetDays({ entries: [] })).toEqual([]);
    expect(meetDays(meet([], { start_date: null }))).toEqual([]);
  });
  it('從檢錄往回推；車程填 0 就是 0', () => {
    expect(backPlan('08:45')).toEqual({ gather: '06:45', depart: '06:55', arrive: '07:35', warmup: '07:55', checkin: '08:45' });
    expect(backPlan('08:45', { travelMin: 0, boardMin: 0 }).gather).toBe('07:35');
    expect(backPlan('')).toBeNull();
  });
  it('Excel 匯入的賽程直接能算，不會出現 undefined', () => {
    const rows = parseScheduleRows([['日期', '項目', '賽別', '起賽時間', '選手'], ['2027/3/2', '100m', '預賽', '09:30', '選手a']], people, '2027');
    const day = athleteDay(meet(rows), 'a', D);
    expect(day.am).toMatchObject({ kind: 'race', text: '100m 09:30' });
    expect(day.pm.kind).toBe('class');
  });
  it('時間差太多分兩車，差不多就同一車；門檻可以改', () => {
    const m = meet([entry('1', '100m', '09:30', ['a']), entry('2', '200m', '10:30', ['b']), entry('3', '1500m', '14:20', ['c'])]);
    const board = dayBoard(m, D, people);
    expect(board.trips.map((t) => [t.gather, t.people.map((p) => p.id)])).toEqual([['06:45', ['a', 'b']], ['11:35', ['c']]]);
    expect(dayBoard(setTiming(m, { tripGapMin: 30 }), D, people).trips).toHaveLength(3);
    expect([board.away.length, board.stay.length]).toEqual([3, 1]);
  });
  it('檢錄提早多久沿用賽程的設定，包含單一場次和個人調整', () => {
    const m = meet([entry('1', '100m', '09:30', ['a'], { checkinBeforeMin: 30 })]);
    expect(dayBoard(m, D, people).trips[0].gather).toBe('07:00');
    const plans = [{ entry_id: '1', athlete_id: 'a', custom_checkin_time: '08:30' }];
    expect(dayBoard(m, D, people, plans).trips[0].gather).toBe('06:30');
  });
  it('通知單有寫集合時間就照通知單', () => {
    const m = meet([entry('1', '100m', '09:30', ['a', 'b'])], { assemblies: [{ id: 's', date: '03/02', dateLabel: '3/2', time: '06:20', location: '校門口', uniform: '比賽服', athleteIds: ['a'] }] });
    expect(dayBoard(m, D, people).trips.map((t) => [t.gather, t.place, t.fromSheet])).toEqual([['06:20', '校門口', true], ['06:45', '', false]]);
  });
  it('手動改集合時間、還原；賽程一變，舊的手動時間不會誤用', () => {
    const m = meet([entry('1', '100m', '09:30', ['a'])]);
    const edited = setGather(m, D, '06:45', '06:30');
    expect(dayBoard(edited, D, people).trips[0]).toMatchObject({ gather: '06:30', arrive: '07:20', edited: true });
    expect(dayBoard(setGather(edited, D, '06:45', ''), D, people).trips[0].gather).toBe('06:45');
    const later = { ...edited, entries: shiftMeetEntryTimes(edited.entries, { date: D, deltaMins: 30 }) };
    expect(dayBoard(later, D, people).trips[0].gather).toBe('07:15');
  });
});

describe('多日比賽：公假', () => {
  const span = (m, id) => rowOf(dayBoard(m, D, people), id).leave;
  it('上午、下午、從幾點起、全天', () => {
    const m = meet([entry('1', '100m', '09:30', ['a']), entry('2', '1500m', '14:20', ['b']), entry('3', '跳高', '17:30', ['c'], { category: 'field' })]);
    expect(span(m, 'a')).toBe('上午');
    expect(span(m, 'b')).toBe('11:35 起');
    expect(span(m, 'c')).toBe('下午');
    expect(span(m, 'd')).toBe('');
  });
  it('分不清在哪一組就全天；時間沒公布也先全天，不會漏請假', () => {
    expect(span(meet([entry('1', '100m', ['09:30', '15:00'], ['a'])]), 'a')).toBe('全天');
    const tbd = dayBoard(meet([entry('1', '100m', '', ['a'])]), D, people);
    expect(rowOf(tbd, 'a').leave).toBe('全天');
    expect(tbd.unscheduled.map((p) => p.id)).toEqual(['a']);
  });
  it('下午比賽但跟早車走，要請全天', () => {
    const m = setTiming(meet([entry('1', '100m', '09:00', ['a']), entry('2', '200m', '13:30', ['b'])]), { tripGapMin: 300 });
    expect(rowOf(dayBoard(m, D, people), 'b')).toMatchObject({ leave: '全天', am: { kind: 'watch' } });
  });
  it('名單和通知讀得出來', () => {
    const m = setCells(meet([entry('1', '100m', '09:30', ['a']), entry('2', '1500m', '14:20', ['b'])], { notices: ['帶學生證'] }), D, ['c'], 'pm', { kind: 'school_train', chaperone: '陳老師' });
    const board = dayBoard(m, D, people);
    expect(leaveText(m, [board])).toContain('1. 801-01 選手a　上午\n2. 802-01 選手b　11:35 起');
    expect(tripNotice(m, board, board.trips[0])).toContain('06:45 集合');
    expect(schoolNotice(m, board)).toContain('選手c：上午上課；下午在校練（陳老師）');
    expect(wholeNotice(m, board, () => '')).toMatch(/第 1 車[\s\S]*第 2 車[\s\S]*在校[\s\S]*帶學生證/);
    expect(wholeNotice(m, board, () => '')).not.toMatch(/undefined|null/);
  });
});

describe('多日比賽：修改', () => {
  const m = meet([entry('1', '100m', '09:30', ['a', 'b'])]);
  it('手動改過優先，拿掉就回到自動，資料不留垃圾', () => {
    const edited = setCells(m, '2027-03-03', ['a', 'b'], 'pm', { kind: 'school_train', note: '' });
    expect(athleteDay(edited, 'b', '2027-03-03').pm).toMatchObject({ kind: 'school_train', manual: true });
    const back = setCells(edited, '2027-03-03', ['a', 'b'], 'pm', null);
    expect(athleteDay(back, 'a', '2027-03-03').pm).toMatchObject({ kind: 'class', manual: false });
    expect(back.day_plan.cells).toEqual({});
  });
  it('只改狀態不會把時間寫死：之後賽程改時間，格子跟著變', () => {
    const edited = setCells(m, D, ['a'], 'am', { kind: 'race', chaperone: '陳老師' });
    const moved = { ...edited, entries: shiftMeetEntryTimes(edited.entries, { date: D, deltaMins: 20 }) };
    expect(athleteDay(moved, 'a', D).am.text).toBe('100m 09:50');
  });
  it('棄賽改成上課，就不在車上、不請公假', () => {
    const board = dayBoard(setCells(m, D, ['a'], 'am', { kind: 'class' }), D, people);
    expect(rowOf(board, 'a').away).toBe(false);
    expect(board.trips[0].people.map((p) => p.id)).toEqual(['b']);
  });
  it('延後可以取消，回到原本時間；別天不受影響', () => {
    const two = meet([entry('1', '100m', '09:30', ['a']), entry('2', '200m', '10:00', ['a'], { date: '2027-03-03' })]);
    const late = { ...two, entries: shiftMeetEntryTimes(two.entries, { date: D, deltaMins: 20 }) };
    expect(delayOf(late, D)).toBe(20);
    expect(delayOf(late, '2027-03-03')).toBe(0);
    expect(clearDelay(late, D).entries).toEqual(two.entries);
  });
  it('記成績、進決賽：多一場，集合和公假跟著變；同一場決賽不會重複新增', () => {
    const done = setResult(m, '1', ['a'], '12.35');
    expect(athleteDay(done, 'a', D).am.races[0].result).toBe('12.35');
    const next = advanceTo(done, '1', ['a'], { date: D, time: '15:00' });
    expect(rowOf(dayBoard(next, D, people), 'a').leave).toBe('全天');
    expect(next.entries[1].results).toBeUndefined();
    const both = advanceTo(next, '1', ['b'], { date: D, time: '15:00' });
    expect(both.entries).toHaveLength(2);
    expect(both.entries[1].athleteIds).toEqual(['a', 'b']);
  });
});

describe('比賽帶進行事曆', () => {
  const m = meet([]);
  it('進得去、讀得到、倒數得出來', () => {
    const list = syncCompetitions([], m);
    const kept = normalizeAppConfig({ competitions: list }).competitions;
    expect(kept).toHaveLength(1);
    expect(nextMeetOf(kept, '2026-12-24')).toMatchObject({ name: '市中運', daysLeft: 68 });
    expect(JSON.stringify(list)).not.toContain('athleteIds');
  });
  it('再存一次不會重複；改日期就更新同一筆；接手教練原本填的那一筆', () => {
    const list = syncCompetitions([], m);
    expect(syncCompetitions(list, m)).toBeNull();
    expect(syncCompetitions(list, { ...m, start_date: '2027-03-01' })).toHaveLength(1);
    const mine = [{ id: 'old', name: '市中運', date: D, priority: 'A', location: '市立田徑場' }];
    expect(syncCompetitions(mine, m)).toEqual([{ ...mine[0], raceMeetId: 'm1', endDate: '2027-03-04' }]);
  });
  it('還沒取名、草稿不進行事曆；刪掉比賽時教練自己填的留著', () => {
    expect(syncCompetitions([], { ...m, name: '新賽會' })).toBeNull();
    expect(syncCompetitions([], { ...m, status: 'draft' })).toBeNull();
    expect(unlinkCompetition(syncCompetitions([], m), 'm1')).toEqual([]);
    expect(unlinkCompetition([{ id: 'old', name: '市中運', date: D, raceMeetId: 'm1' }], 'm1')).toHaveLength(1);
  });
});

describe('選手比賽當天', () => {
  const m = meet([entry('1', '100m', '09:30', ['a']), entry('2', '200m', '14:20', ['a'], { round: '決賽' }), entry('3', '跳高', '13:00', ['b'], { date: '2027-03-03' })]);
  const mine = (id, date) => mergePersonalRaceEntries({ officialMeet: m, athleteId: id }).filter((e) => e.date === date);
  const steps = todaySteps(mine('a', D), myDay(m, D, 'a'));
  const at = (hhmm) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3));
  it('第一件是集合，每一件都有名稱和時間', () => {
    expect(steps[0]).toMatchObject({ kind: 'gather', time: '06:45' });
    expect(steps.every((s) => s.label && s.time && Number.isFinite(s.minutes))).toBe(true);
    expect(steps.map((s) => s.kind)).toContain('race');
  });
  it('下一件事照時間走，做完就換下一件；還有多久寫得出來', () => {
    expect(nextStep(steps, at('06:30')).kind).toBe('gather');
    expect(nextStep(steps, at('08:00')).kind).toBe('warmup');
    expect(nextStep(steps, at('06:30'), { gather: true }).kind).not.toBe('gather');
    expect(nextStep(steps, at('18:00'))).toBeNull();
    expect([untilText(at('10:50'), at('10:25')), untilText(at('12:00'), at('10:25')), untilText(at('10:00'), at('10:00')), untilText(9999, 0)]).toEqual(['還有 25 分', '還有 1 小時 35 分', '就是現在', '時間還沒公布']);
  });
  it('比完才提醒填成績，填了就不再提醒', () => {
    const race = steps.find((s) => s.kind === 'race');
    expect(needsResult(race, at('09:20'))).toBe(false);
    expect(needsResult(race, at('09:45'))).toBe(true);
    expect(needsResult({ ...race, entry: { ...race.entry, resultMark: '12.35' } }, at('09:45'))).toBe(false);
  });
  it('多日賽中沒賽程的那天在學校', () => {
    expect(myDay(m, '2027-03-03', 'a')).toMatchObject({ away: false, am: { kind: 'class' } });
    expect(myDay(m, '2027-04-01', 'a')).toBeNull();
  });
  it('打開的是正在比或最近的下一場，不是最遠的那場', () => {
    const far = { ...m, id: 'far', start_date: '2027-05-01', end_date: '2027-05-02' };
    const past = { ...m, id: 'past', start_date: '2026-11-01', end_date: '2026-11-02' };
    expect(pickMyMeet([far, m, past], 'a', '2027-03-03').id).toBe('m1');
    expect(pickMyMeet([far, m, past], 'a', '2027-03-10').id).toBe('far');
    expect(pickMyMeet([past], 'a', '2027-03-10').id).toBe('past');
    expect(pickMyMeet([{ ...m, status: 'draft' }], 'a', D)).toBeNull();
  });
  it('多日賽的第二天還算這一場，不會跳到下一場', () => {
    const comps = [{ id: 'c1', name: '市中運', date: D, endDate: '2027-03-04' }, { id: 'c2', name: '全中運', date: '2027-04-20' }];
    expect(nextMeetOf(comps, '2027-03-03').id).toBe('c1');
    expect(seasonSchedule(comps, '2027-03-03')[0].daysLeft).toBe(0);
  });
});
