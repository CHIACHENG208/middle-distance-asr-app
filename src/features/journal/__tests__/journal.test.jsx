import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { makeSessionSlot, makeTrainingBlock } from '../../../data/defaultWeeklyPlan';
import { readAllPages } from '../../../services/journalService';
import { buildAthleteCheckinMutation } from '../../checkin/checkinPayloadBuilder';
import { journalTables } from '../journalExcel';
import { buildDay, buildJournalContext, buildMonth, buildSeason, buildTeamAnalysis, buildTeamWeek, buildWeek, canBackfill, compareWithUsual, lateReports, marksOf, seasonStart } from '../journalModel';
import { teamHeadline, weekHeadline } from '../journalText';
import { PersonReport, TeamReport, exportDates, rangeOf, shiftAt } from '../reportKinds';
import { splitRows } from '../sheets/TeamWeek';
import { addDaysToDateKey, todayTaipei } from '../../../utils/taipeiDate';

// 都是虛構的選手和數字
const A = { id: 'a', name: '選手甲', groupId: 'distance', mainEvent: '1500m' };
const B = { id: 'b', name: '選手乙', groupId: 'sprint', mainEvent: '100m' };
const groups = [{ id: 'distance', name: '中長跑' }, { id: 'sprint', name: '短跑' }];
const WEEK = '2026-12-21';
const day = (n, w = WEEK) => addDaysToDateKey(w, n);
const log = (date, durationMin, cr10, more = {}) => ({ id: `${date}-${durationMin}`, date, source: 'Manual', durationMin, cr10, ...more });
const slot = (title) => makeSessionSlot({ id: `s-${title}`, blocks: [makeTrainingBlock({ id: `b-${title}`, mode: 'custom', category: 'main', customTitle: title })] });
const sheet = { id: 'sheet', payload: { days: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'].map((dayKey, i) => ({ dayKey, sessions: i < 5 ? [slot(`課 ${i + 1}`)] : [] })) } };
const weeksBack = [0, 1, 2, 3, 4].map((n) => day(-7 * n));
const assignments = weeksBack.flatMap((weekStart) => [A, B].map((a) => ({ weekStart, athleteId: a.id, sheetId: 'sheet' })));
const context = (more = {}) => buildJournalContext({ sheets: [sheet], assignments, today: '2026-12-28', ...more });
const fullWeek = (w, cr10 = 4) => [0, 1, 2, 3, 4].map((n) => log(day(n, w), 50, cr10));

describe('一天', () => {
  it('有課沒寫是沒回報；請假、停練、沒排課都不算', () => {
    const ctx = context({ leaves: [{ athlete_id: 'a', start_date: day(1), end_date: day(1), status: 'approved' }], teamEvents: [{ type: 'stop_practice', startDate: day(2), endDate: day(2) }] });
    expect([0, 1, 2, 5].map((n) => buildDay(ctx, A, day(n)).status)).toEqual(['missing', 'leave', 'rest', 'rest']);
    expect(buildWeek(ctx, A, WEEK)).toMatchObject({ due: 3, answered: 0, missing: 3 });
  });
  it('還沒批准的請假不算請假', () => {
    const ctx = context({ leaves: [{ athlete_id: 'a', start_date: day(1), end_date: day(1), status: 'pending' }] });
    expect(buildDay(ctx, A, day(1)).status).toBe('missing');
  });
  it('只有手錶不算回報，也沒有訓練量', () => {
    const ctx = context({ logs: new Map([['a', [{ id: 'g', date: day(0), source: 'Garmin', durationMin: 40 }]]]) });
    expect(buildDay(ctx, A, day(0))).toMatchObject({ status: 'logged', byWatch: true, load: null, minutes: 40 });
  });
  it('一天兩堂加起來；沒填吃力的那堂不混進去', () => {
    const ctx = context({ logs: new Map([['a', [log(day(0), 60, 5), log(day(0), 30, 8), log(day(0), 20, null)]]]) });
    expect(buildDay(ctx, A, day(0))).toMatchObject({ load: 540, minutes: 110, rpe: 6 });
  });
  it('補寫看得到是哪一天寫的，用台灣的日期算', () => {
    const at = (iso) => buildDay(context({ checkins: [{ athleteId: 'a', date: day(0), postAt: iso, filledBy: 'athlete' }] }), A, day(0)).wroteOn;
    expect(at('2026-12-21T15:59:00Z')).toBe(''); // 當天 23:59
    expect(at('2026-12-21T16:01:00Z')).toBe('2026-12-22'); // 隔天 00:01
  });
  it('能補寫的是 60 天內、已經過去、還沒寫的日子', () => {
    const d = (date, status = 'missing') => canBackfill({ date, status }, '2026-12-28');
    expect([d('2026-12-27'), d('2026-10-29'), d('2026-10-28'), d('2026-12-28', 'today'), d('2026-12-27', 'reported'), d('2026-12-27', 'leave')]).toEqual([true, true, false, false, false, false]);
  });
  it('後來才寫的列出來，新的在前', () => {
    const list = lateReports([{ athleteId: 'a', date: day(0), postAt: '2026-12-23T03:00:00Z' }, { athleteId: 'a', date: day(1), postAt: '2026-12-22T03:00:00Z' }, { athleteId: 'b', date: day(2), postAt: '2026-12-26T03:00:00Z', filledBy: 'coach' }], [A, B]);
    expect(list.map((x) => [x.athlete.id, x.wroteOn, x.byCoach])).toEqual([['b', '2026-12-26', true], ['a', '2026-12-23', false]]);
  });
});

describe('和自己平常比', () => {
  const logs = (last) => new Map([['a', [...weeksBack.slice(1).flatMap((w) => fullWeek(w)), ...last]]]);
  it('夠資料才比，差 20% 以上標出來', () => {
    const ctx = context({ logs: logs(fullWeek(WEEK, 5)) });
    expect(compareWithUsual(ctx, A, WEEK)).toMatchObject({ average: 1000, pct: 25, big: true, why: '' });
  });
  it('缺兩天、這週還沒結束、以前沒資料都不比', () => {
    expect(compareWithUsual(context({ logs: logs(fullWeek(WEEK).slice(0, 3)) }), A, WEEK)).toMatchObject({ pct: null, why: '缺 2 天，不比' });
    expect(compareWithUsual(context({ logs: logs(fullWeek(WEEK)), today: '2026-12-26' }), A, WEEK).pct).toBe(null);
    expect(compareWithUsual(context({ logs: new Map([['a', fullWeek(WEEK)]]) }), A, WEEK).why).toBe('前幾週的回報還不夠');
  });
});

describe('一句重點', () => {
  const logs = new Map([['a', fullWeek(WEEK).map((l, i) => (i === 3 ? { ...l, sessionResult: { plannedReps: 3, completedReps: 2, unit: '趟', incompleteReason: 'pain' } } : l))]]);
  const pains = [{ id: 'p', athleteId: 'a', date: day(3), siteLabel: '小腿', side: 'right', nrs: 5, painTypes: [], timing: 'during' }];
  const ctx = context({ logs, pains });
  const week = buildWeek(ctx, A, WEEK);
  const usual = compareWithUsual(ctx, A, WEEK);
  it('先寫哪裡痛', () => expect(weekHeadline(week, usual).title).toBe('週四右小腿痛 5 分'));
  it('關掉身體狀況，整份都找不到痛和不舒服', () => {
    expect(JSON.stringify(weekHeadline(week, usual, { body: false }))).not.toMatch(/痛|不舒服/);
    for (const kind of ['week', 'month', 'season']) {
      const html = renderToStaticMarkup(<PersonReport kind={kind} ctx={ctx} athlete={A} at={WEEK} groups={groups} results={[]} words={false} body={false} paper />);
      expect(html, kind).not.toMatch(/小腿|不舒服|睡眠|痠痛/);
    }
    const team = { ...buildTeamWeek(ctx, [A, B], WEEK) };
    expect(JSON.stringify([teamHeadline(team, { body: false }).title])).not.toMatch(/痛/);
    for (const kind of ['team', 'analysis']) expect(renderToStaticMarkup(<TeamReport kind={kind} ctx={ctx} athletes={[A, B]} at={WEEK} groups={groups} title="全隊" body={false} paper />), kind).not.toMatch(/小腿|不舒服/);
  });
});

describe('畫面和 PDF', () => {
  const ctx = context({ logs: new Map([['a', fullWeek(WEEK)]]), checkins: [{ athleteId: 'a', date: day(0), postAt: '2026-12-24T03:00:00Z', filledBy: 'athlete', note: '有點累' }], replies: [{ id: 'r', athleteId: 'a', date: day(0), body: '早點睡', coachName: '教練' }] });
  const show = (props) => renderToStaticMarkup(<PersonReport kind="week" ctx={ctx} athlete={A} at={WEEK} groups={groups} results={[]} {...props} />);
  it('網頁上教練看得到哪天補寫的，PDF 沒有', () => {
    expect(show({ showWrote: true })).toContain('12/24 補寫');
    expect(show({ showWrote: true, paper: true })).not.toContain('補寫');
    expect(show({ paper: true })).not.toContain('補寫');
  });
  it('關掉選手的話就都不放', () => {
    expect(show({ paper: true })).toMatch(/有點累[\s\S]*早點睡/);
    expect(show({ paper: true, words: false })).not.toMatch(/有點累|早點睡/);
  });
  it('選手沒寫的日子有「補寫」，寫過的沒有', () => {
    const html = renderToStaticMarkup(<PersonReport kind="week" ctx={context({ logs: new Map([['a', fullWeek(WEEK).slice(0, 4)]]) })} athlete={A} at={WEEK} groups={groups} results={[]} onBackfill={() => {}} />);
    expect([...new Set([...html.matchAll(/aria-label="補寫 ([\d/]+)"/g)].map((m) => m[1]))]).toEqual(['12/25']);
  });
  it('全隊人多會分頁，一個都不少', () => {
    const rows = Array.from({ length: 49 }, (_, i) => i);
    expect(splitRows(rows).flat()).toEqual(rows);
    expect(splitRows(rows).length).toBe(3);
  });
});

describe('月、賽季、團隊分析', () => {
  it('月只算那個月的日子，成績和上一次比', () => {
    const athlete = { ...A, specialtyMetrics: { assessmentHistory: [{ date: '2026-12-05', testType: 'mas3000m', raw: '10:52' }, { date: '2026-12-19', testType: 'mas3000m', raw: '10:35' }, { date: '2026-12-19', testType: 'heightCm', raw: '170' }] } };
    const marks = marksOf(athlete);
    expect(marks.map((m) => [m.event, m.gain])).toEqual([['3000m', ''], ['3000m', '快了 17 秒']]);
    const m = buildMonth(context({ logs: new Map([['a', [log('2026-11-30', 60, 5), log('2026-12-01', 60, 5)]]]) }), athlete, '2026-12', marks);
    expect([m.load, m.days.length, m.weeks.length, m.marks.length]).toEqual([300, 31, 5, 2]);
  });
  it('學年從 8 月開始，還沒到的月份不列', () => {
    expect([seasonStart('2026-08-01'), seasonStart('2027-03-05')]).toEqual(['2026-08-01', '2026-08-01']);
    expect(buildSeason(context(), A, '2026-12-28').months.map((m) => m.month)).toEqual(['2026-08', '2026-09', '2026-10', '2026-11', '2026-12']);
  });
  it('預定和回報的吃力要同一種課 3 次以上才算', () => {
    const make = (n) => new Map([['a', fullWeek(WEEK).slice(0, n).map((l) => ({ ...l, cr10: 7, sessionResult: { plannedReps: 3, completedReps: 3, expectedRpe: 6 } }))]]);
    const typed = { ...sheet, payload: { days: sheet.payload.days.map((d) => ({ ...d, sessions: d.sessions.length ? [slot('')].map((s) => ({ ...s, blocks: [{ ...s.blocks[0], mode: 'workout', workoutId: 'w' }] })) : [] })) } };
    const workouts = [{ id: 'w', name: '間歇', typeLabel: '間歇跑', segments: [], phases: [] }];
    const of = (n) => buildTeamAnalysis(context({ logs: make(n), sheets: [typed], workouts }), [A], WEEK, groups).effort;
    expect(of(2)).toEqual([]);
    expect(of(3)).toMatchObject([{ type: '間歇跑', count: 3, planned: 6, felt: 7, gap: 1 }]);
  });
  it('換期和讀取範圍', () => {
    expect([shiftAt('week', '2026-12-27', -1), shiftAt('month', '2026-12-27', 1), shiftAt('season', '2026-12-27', -1)]).toEqual(['2026-12-14', '2027-01-01', '2025-08-01']);
    expect(rangeOf('week', '2026-12-24')).toEqual({ from: '2026-11-23', to: '2026-12-27' });
    expect(rangeOf('season', '2026-12-24')).toEqual({ from: '2026-08-01', to: '2027-07-31' });
  });
});

describe('Excel', () => {
  const ctx = context({ logs: new Map([['a', fullWeek(WEEK).map((l) => ({ ...l, hooperSleep: 2 }))]]), checkins: [{ athleteId: 'a', date: day(0), postAt: '2026-12-24T03:00:00Z', note: '有點累' }] });
  const make = (options) => journalTables({ ctx, athletes: [A, B], dates: exportDates('week', WEEK, '2026-12-28'), kind: 'week', at: WEEK, groups, options, name: (a) => (a.id === 'a' ? '選手 01' : '選手 02') });
  it('每一列欄位數和標題一樣，兩人各 5 天', () => {
    const [daily, weekly] = make({ words: true, body: true });
    expect(new Set(daily.rows.map((r) => r.length)).size).toBe(1);
    expect(daily.rows.length).toBe(11);
    expect(weekly.rows[1].slice(0, 9)).toEqual([WEEK, '選手 01', '中長跑', 1000, 250, 0, 5, 5, 0]);
  });
  it('關掉的不放；換代號後沒有名字；從來不放哪天寫的', () => {
    expect(JSON.stringify(make({ words: false, body: false }))).not.toMatch(/有點累|睡眠|哪裡痛|選手甲/);
    expect(JSON.stringify(make({ words: true, body: true }))).not.toMatch(/2026-12-24T|補寫/);
  });
});

describe('讀資料', () => {
  it('超過一頁會繼續讀，不會少', async () => {
    const all = Array.from({ length: 25 }, (_, i) => i);
    const { rows } = await readAllPages(async (a, b) => ({ data: all.slice(a, b + 1), error: null }), 10);
    expect(rows).toEqual(all);
  });
  it('讀失敗就報錯，不拿一半的資料當全部', async () => {
    await expect(readAllPages(async (a) => (a ? { data: null, error: new Error('斷線') } : { data: [1], error: null }), 1)).rejects.toThrow('斷線');
  });
});

describe('補寫前幾天', () => {
  it('不會改到今天的身體狀況', () => {
    const target = { ...A, trainingLog: [], hooper: { sleep: 1 }, hrv: { todayRhr: 50 }, subjective: { cr10: 2 } };
    const payload = { durationMin: 50, cr10: 9, hooperSleep: 5, hooperFatigue: 5, hooperStress: 5, doms: 5, rhrBpm: 80, sleepHours: 4, hasPain: false };
    const late = buildAthleteCheckinMutation(target, { ...payload, date: addDaysToDateKey(todayTaipei(), -3) });
    expect(late.updated.hooper.sleep).toBe(1);
    expect(late.updated.subjective.cr10).toBe(2);
    expect(late.wellnessSnapshot).toEqual({ hrvMs: null, rhrBpm: null, sleepHours: null });
    expect(late.updated.trainingLog.length).toBe(1);
    const now = buildAthleteCheckinMutation(target, { ...payload, date: todayTaipei() });
    expect(now.wellnessSnapshot.rhrBpm).toBe(80);
  });
});
