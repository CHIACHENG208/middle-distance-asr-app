import { describe, expect, it } from 'vitest';
import { groupProgress } from '../../../components/coach/DailyAttendanceCard';
import { DEFAULT_WORKOUTS } from '../../../data/defaultWorkouts';
import { buildWeeklyTemplate, makeSessionSlot, makeTrainingBlock } from '../../../data/defaultWeeklyPlan';
import { normalizeAppConfig } from '../../../utils/storage';
import { buildCalendarWindow } from '../calendarWindow';
import { rangeText } from '../dateText';
import { buildFeedback, painFollowUps } from '../feedbackModel';
import { HOME_BLOCKS, forVisible, hiddenGroupIds, normalizeHomeSettings, toggleBlock, toggleGroup } from '../homeSettings';
import { STRIP, buildSeasonStrip, buildSeasonStrips, mergeStrips } from '../seasonStrip';
import { upcomingRaces } from '../upcomingRaces';
import { MAX_ROWS, buildWeekGlance } from '../weekGlance';

const today = '2026-12-28'; // 週一
const groups = [
  { id: 'distance', name: '中長跑組', short_name: '中長跑' },
  { id: 'sprint', name: '短跑組', short_name: '短跑' },
  { id: 'grp-9', name: '投擲組', short_name: '投擲' },
];
const athletes = [
  { id: 'a', name: '甲', groupId: 'distance', mainEvent: '1500m' },
  { id: 'b', name: '乙', groupId: 'sprint', mainEvent: '100m' },
  { id: 'c', name: '丙', groupId: 'sprint', mainEvent: '100m' },
  { id: 'd', name: '丁', groupId: 'grp-9', mainEvent: '鉛球' },
];

describe('首頁顯示：選組別和區塊', () => {
  it('沒設定過時，投擲先不放；設定過就照設定', () => {
    expect([...hiddenGroupIds(null, groups)]).toEqual(['grp-9']);
    expect([...hiddenGroupIds({ hiddenGroups: [] }, groups)]).toEqual([]);
    expect([...hiddenGroupIds({ hiddenGroups: ['sprint', '已刪除的組'] }, groups)]).toEqual(['sprint']);
  });
  it('打開投擲會記住，不會又變回預設', () => {
    const next = toggleGroup(null, groups, 'grp-9');
    expect(next.hiddenGroups).toEqual([]);
    expect(hiddenGroupIds(JSON.parse(JSON.stringify(next)), groups).size).toBe(0);
  });
  it('最後一組不能關；資料壞掉全關時，當作沒關', () => {
    const one = { hiddenGroups: ['sprint', 'grp-9'] };
    expect(toggleGroup(one, groups, 'distance').hiddenGroups).toEqual(['sprint', 'grp-9']);
    expect(hiddenGroupIds({ hiddenGroups: groups.map((g) => g.id) }, groups).size).toBe(0);
    expect(hiddenGroupIds(null, [groups[2]]).size).toBe(0); // 只帶投擲的教練
  });
  it('區塊可以關掉再打開；不認得的不留', () => {
    const off = toggleBlock(null, 'calendar');
    expect(off.hiddenBlocks).toEqual(['calendar']);
    expect(toggleBlock(off, 'calendar').hiddenBlocks).toEqual([]);
    expect(normalizeHomeSettings({ hiddenBlocks: ['week', 'week', 'xx', null] }).hiddenBlocks).toEqual(['week']);
    expect(new Set(HOME_BLOCKS.map((b) => b.id)).size).toBe(HOME_BLOCKS.length);
  });
  it('設定跟著系統設定一起存；以前存的設定沒有這一項也能讀', () => {
    expect(normalizeAppConfig({}).coach_ui_layout.home).toEqual({ hiddenGroups: null, hiddenBlocks: [] });
    const home = { hiddenGroups: ['sprint'], hiddenBlocks: ['races'] };
    expect(normalizeAppConfig({ coach_ui_layout: { sidebarMode: 'collapsed', home } }).coach_ui_layout).toMatchObject({ sidebarMode: 'collapsed', home });
  });
  it('只屬於沒顯示組別的比賽不列；全隊的和有指定人的照列', () => {
    const list = [{ id: 1, groupId: 'all' }, { id: 2, groupId: 'grp-9' }, { id: 3, athleteIds: ['d'] }, { id: 4, groupId: 'grp-9', athleteIds: ['a', 'd'] }, { id: 5 }, null];
    expect(forVisible(list, new Set(['grp-9']), athletes.slice(0, 3)).map((x) => x.id)).toEqual([1, 4, 5]);
  });
});

describe('整季進度', () => {
  const race = [{ id: 'r', name: '春季賽', date: '2027-02-17', endDate: '2027-02-19', groupId: 'all' }];
  it('照比賽日期推算：第幾週和總週數，跟進度條畫的一樣長', () => {
    const s = buildSeasonStrip({ today, competitions: race });
    expect(s.weeks).toHaveLength(STRIP.weeks);
    expect(s.weeks[STRIP.back]).toMatchObject({ weekStart: today, isNow: true });
    expect(s.segments.reduce((n, x) => n + x.span, 0)).toBe(s.weeks.length);
    expect(s.current).toMatchObject({ code: 'SPP', label: '練專項', from: 'race', weekInPhase: 2, totalWeeks: 5 });
    expect(s.segments.find((x) => x.code === 'SPP').span).toBe(s.current.totalWeeks);
    expect(s.weeksToNext).toBe(7);
    expect(s.weeks.filter((w) => w.meets.length).map((w) => w.weekStart)).toEqual(['2027-02-15']);
  });
  it('比賽還很遠：找不到這個階段從哪一週開始，就不寫第幾週', () => {
    const s = buildSeasonStrip({ today, competitions: [{ id: 'r', name: '遠的', date: '2027-10-20' }] });
    expect(s.current).toMatchObject({ code: 'GPP', weekInPhase: null, totalWeeks: null });
    expect(s.weeks).toHaveLength(STRIP.max);
  });
  it('沒有比賽、也沒設定週期：不編一個階段出來', () => {
    const s = buildSeasonStrip({ today, competitions: [] });
    expect([s.current, s.next, s.weeksToNext]).toEqual([null, null, null]);
    expect(buildSeasonStrip({ today, competitions: [{ id: 'o', name: '半年前', date: '2026-06-01' }] }).current).toBe(null);
  });
  it('教練自己分的週期優先', () => {
    const periodSettings = { phaseMode: 'custom', customBlocks: [{ id: 'x', phase: 'GPP', label: '冬訓', startDate: '2026-12-14', endDate: '2027-01-17', groupId: 'all' }] };
    expect(buildSeasonStrip({ today, competitions: race, periodSettings }).current).toMatchObject({ label: '冬訓', weekInPhase: 3, totalWeeks: 5, from: 'block' });
  });
  it('週課表裡教練寫了第幾週，就照教練寫的', () => {
    const sheets = [{ id: 's', weekStart: today, payload: { periodization: { phase: 'SPP', weekInPhase: 4 } } }];
    const s = buildSeasonStrip({ today, competitions: race, groupId: 'distance', athletes, sheets, assignments: [{ athleteId: 'a', sheetId: 's', weekStart: today }] });
    expect(s.current).toMatchObject({ code: 'SPP', weekInPhase: 4, from: 'sheet' });
  });
  it('每一組都一樣只留全隊；有一組不同才分開', () => {
    const same = buildSeasonStrips({ today, competitions: race, groups: groups.slice(0, 2), athletes });
    expect(same.map((x) => x.label)).toEqual(['全隊']);
    const own = [...race, { id: 'r2', name: '短跑賽', date: '2027-01-09', groupId: 'sprint' }];
    expect(buildSeasonStrips({ today, competitions: own, groups: groups.slice(0, 2), athletes }).map((x) => x.next.name)).toEqual(['春季賽', '短跑賽']);
    expect(buildSeasonStrips({ today, competitions: own, groups, athletes, groupId: 'sprint' })).toHaveLength(1);
  });
  it('手機一組一行：進度一樣的合成一行，不一樣的分開', () => {
    const block = (id, groupId, startDate, endDate) => ({ id, phase: 'GPP', label: '打基礎', startDate, endDate, groupId });
    const strips = (customBlocks) => mergeStrips(buildSeasonStrips({ today, competitions: [...race, { id: 'r2', name: '短跑賽', date: '2027-02-18', groupId: 'sprint' }], groups, athletes, periodSettings: { phaseMode: 'custom', customBlocks } }));
    expect(strips([block('x', 'all', '2026-12-14', '2027-01-17')]).map((s) => [s.label, s.current.weekInPhase])).toEqual([['全隊', 3]]);
    const rows = strips([block('x', 'distance', '2026-12-14', '2027-01-17'), block('y', 'sprint', '2026-12-21', '2027-01-17'), block('z', 'grp-9', '2026-12-14', '2027-01-17')]);
    expect(rows.find((s) => s.label === '短跑').current.weekInPhase).toBe(2);
    expect(rows.reduce((n, s) => n + s.label.split('、').length, 0)).toBe(3);
  });
});

describe('這週的課', () => {
  const slot = (label, blocks) => ({ ...makeSessionSlot({ periodLabel: label }, 0, 1), blocks });
  const custom = (title, intensityType) => makeTrainingBlock({ category: 'main', mode: 'custom', customTitle: title, durationMin: 30, intensityType });
  const plan = () => {
    const p = buildWeeklyTemplate('clean_empty');
    p.days = p.days.map((d) => ({ ...d, sessions: [], sessionCount: 0 }));
    p.days[0].sessions = [slot('晨練', [custom('輕鬆跑', 'low')]), slot('下午', [custom('30m 加速', 'high')])];
    p.days[1].sessions = [slot('晨練', [custom('輕鬆跑', 'low')])];
    return p;
  };
  const sheet = (id, over = {}) => ({ id, weekStart: today, title: id, payload: plan(), ...over });
  const give = (athleteId, sheetId, weekStart = today) => ({ athleteId, sheetId, weekStart });
  const base = { weekStart: today, today, athletes, groups, workouts: DEFAULT_WORKOUTS };

  it('一份一列，照組別排；兩堂以上才寫晨練、下午；高強度另外標', () => {
    const g = buildWeekGlance({ ...base, sheets: [sheet('短'), sheet('長')], assignments: [give('b', '短'), give('c', '短'), give('a', '長')] });
    expect(g.rows.map((r) => [r.id, r.count])).toEqual([['長', 1], ['短', 2]]);
    const [mon, tue, wed] = g.rows[1].cells;
    expect(mon.sessions.map((s) => s.when)).toEqual(['晨練', '下午']);
    expect([mon.hard, tue.hard, wed.hard]).toEqual([true, false, false]);
    expect(tue.sessions[0]).toMatchObject({ when: '', names: ['輕鬆跑'] });
    expect(wed.sessions).toEqual([]);
    expect(g.days[0]).toMatchObject({ isToday: true, short: expect.any(String) });
  });
  it('停練的組別那天標停練，別組不受影響', () => {
    const teamEvents = [{ id: 'e', type: 'stop_practice', title: '停練', startDate: '2026-12-29', endDate: '2026-12-29', groupId: 'sprint' }];
    const g = buildWeekGlance({ ...base, teamEvents, sheets: [sheet('短'), sheet('長')], assignments: [give('b', '短'), give('a', '長')] });
    expect(g.rows.map((r) => r.cells[1].stop)).toEqual([false, true]);
  });
  it('沒有人用的課表不列；沒課表的人照組別數；別週的不算', () => {
    const g = buildWeekGlance({ ...base, sheets: [sheet('短'), sheet('空'), sheet('下週', { weekStart: '2027-01-04' })], assignments: [give('b', '短'), give('a', '下週', '2027-01-04')] });
    expect(g.rows.map((r) => r.id)).toEqual(['短']);
    expect(g.without).toEqual([{ id: 'distance', name: '中長跑', count: 1 }, { id: 'sprint', name: '短跑', count: 1 }, { id: 'grp-9', name: '投擲', count: 1 }]);
    expect(g.withoutCount).toBe(3);
  });
  it('份數太多只列前幾列，寫還有幾份', () => {
    const many = Array.from({ length: MAX_ROWS + 2 }, (_, i) => ({ id: `p${i}`, name: `選手${i}`, groupId: 'distance' }));
    const g = buildWeekGlance({ ...base, athletes: many, sheets: many.map((a) => sheet(a.id)), assignments: many.map((a) => give(a.id, a.id)) });
    expect([g.rows.length, g.more]).toEqual([MAX_ROWS, 2]);
  });
  it('只讀不改：課表資料前後一樣', () => {
    const input = { ...base, sheets: [sheet('短')], assignments: [give('b', '短')] };
    const before = JSON.stringify(input);
    buildWeekGlance(input);
    buildSeasonStrips(input);
    expect(JSON.stringify(input)).toBe(before);
  });
});

describe('行事曆和賽事倒數', () => {
  it('從這週排 5 週，跨月也連著；同一天比賽優先', () => {
    const w = buildCalendarWindow({
      from: today, today,
      competitions: [{ name: '市賽', date: '2027-01-09', endDate: '2027-01-10' }],
      examWeeks: [{ start: '2027-01-09', end: '2027-01-09', label: '段考' }, { start: '2027-03-01', end: '2027-03-02' }],
      teamEvents: [{ type: 'stop_practice', title: '元旦停練', startDate: '2027-01-01' }, { type: 'time_trial', title: '測驗', startDate: '2027-01-16' }],
    });
    expect([w.days.length, w.to]).toEqual([35, '2027-01-31']);
    expect(w.days.find((d) => d.iso === '2027-01-09')).toMatchObject({ kind: 'meet', labels: ['市賽', '段考'] });
    expect(w.days.filter((d) => d.kind).map((d) => d.kind)).toEqual(['stop', 'meet', 'meet', 'test']);
    expect(w.items.map((x) => x.label)).toEqual(['元旦停練', '市賽', '段考', '測驗']);
  });
  it('比完的事不列在旁邊，往前翻時照列', () => {
    const teamEvents = [{ type: 'memo', title: '上週的事', startDate: '2026-12-22' }];
    expect(buildCalendarWindow({ from: '2026-12-21', today, teamEvents }).items).toEqual([]);
    expect(buildCalendarWindow({ from: '2026-12-21', today, teamEvents }).days[1].kind).toBe('other');
  });
  it('列出所有還沒比完的比賽，由近到遠；正在比的寫比賽中', () => {
    const list = upcomingRaces([
      { id: '1', name: '全國', date: '2027-04-17', endDate: '2027-04-22', location: '嘉義' },
      { id: '2', name: '比完了', date: '2026-12-20', endDate: '2026-12-21' },
      { id: '3', name: '短跑賽', date: '2027-01-09', groupId: 'sprint' },
      { id: '4', name: '正在比', date: '2026-12-27', endDate: '2026-12-29' },
      { id: '5', name: '兩個人去', date: '2027-01-10', athleteIds: ['a', 'b'] },
    ], today, groups);
    expect(list.map((r) => [r.name, r.daysLeft])).toEqual([['正在比', 0], ['短跑賽', 12], ['兩個人去', 13], ['全國', 110]]);
    expect(list[0].during).toBe(true);
    expect(list.map((r) => r.scope)).toEqual(['', '短跑', '2 人', '']);
    expect(list[3]).toMatchObject({ date: '4/17–22（六）', place: '嘉義' });
  });
  it('日期寫法：跨月、同一天、一年後', () => {
    expect([rangeText('2026-12-30', '2027-01-02', today), rangeText('2027-01-09', '2027-01-09', today), rangeText('2027-12-01', '', today)]).toEqual(['12/30–1/2', '1/9', '2027/12/1']);
  });
});

describe('選手回饋和回報進度', () => {
  const day = (date, note, waiting, replies = []) => ({ date, checkin: note ? { note, noteAt: `${date}T10:00:00Z` } : null, waiting, replies });
  it('沒看的排前面，新的在上；看過的附上教練回了什麼', () => {
    const f = buildFeedback([
      { athlete: athletes[0], days: [day('2026-12-27', '腳痠', true), day('2026-12-28', '很順', true)] },
      { athlete: athletes[1], days: [day('2026-12-26', '起跑慢', false, [{ body: '明天看你' }, { body: '' }]), day('2026-12-28', '', false)] },
    ]);
    expect(f.waiting.map((n) => n.note)).toEqual(['很順', '腳痠']);
    expect(f.seen.map((n) => [n.athlete.id, n.answer.body])).toEqual([['b', '明天看你']]);
  });
  it('昨天痛的人：4 分以上或骨骼部位才列，重的在前', () => {
    const at = (siteCode, nrs) => ({ siteCode, siteLabel: siteCode, side: 'left', nrs, painTypes: ['ache'], timing: 'during' });
    const map = new Map([['a', [at('hamstring', 3)]], ['b', [at('hamstring', 4)]], ['c', [at('hamstring', 6), at('calf', 1)]], ['d', [at('hamstring', 0)]]]);
    expect(painFollowUps(athletes, map).map((x) => [x.athlete.id, x.worst.nrs])).toEqual([['c', 6], ['b', 4]]);
  });
  it('各組回報幾人：沒有人的組別不列', () => {
    const summary = { checkedIn: [athletes[0], athletes[1]], missingCheckin: [athletes[2]] };
    expect(groupProgress(summary, groups)).toEqual([{ id: 'distance', name: '中長跑', done: 1, missing: 0 }, { id: 'sprint', name: '短跑', done: 1, missing: 1 }]);
  });
});
