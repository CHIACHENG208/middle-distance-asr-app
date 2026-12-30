// 訓練日誌的計算（純函式）。只整理已經有的回報、課表、請假和成績，不另外存資料，也不改任何一筆。
// 訓練量＝分鐘 × 吃力程度（Foster 2001）。和自己平常比只是提醒看一下，不能預測受傷（Impellizzeri 2020）。
import { groupIdsFor, profileFromAthletes } from '../../engine/core/periodization/periodContext';
import { readWeek } from '../../engine/core/periodization/planReader';
import { isKey } from '../../engine/core/periodization/weekPlanner';
import { mergeTrainingSessions } from '../../engine/core/sessionMerge';
import { parseAthleticMark } from '../../engine/seasonEngine';
import { toNumberOrNull } from '../../utils/nullableNumber';
import { addDaysToDateKey, getMondayDateKey, toTaipeiDateKey } from '../../utils/taipeiDate';
import { getAssignmentsForWeek } from '../../utils/weeklySheetsEngine';
import { gainText } from '../athlete-progress/progressModel';
import { mergeResults, resultRows } from '../athlete-records/recordsModel';
import { normalizeLeaveList } from '../calendar/leaveModel';
import { isReportedLog } from '../checkin/reportedLog';
import { INCOMPLETE_REASONS } from '../checkin/sessionResult';
import { coachAttentionReasons } from '../pain/painModel';
import { detectStopPracticeDays } from '../periodization/customPeriodBlocks';
import { sessionTitle } from '../workouts/dayTitles';
import { resolvePlanWorkout, workoutPlanOf } from '../../domain/workouts/planBlocks';
import { BACKFILL_DAYS, dowIndex } from './journalDates';

export * from './journalDates';

// 都是起始值，沒有研究直接給這些數字
export const RULES = {
  missDays: 2, // 一週缺幾天就請教練看一下，那一週也不拿來比
  minDays: 3, // 一週至少回報幾天才拿來比
  minWeeks: 2, // 前 4 週至少要有幾週能比
  bigPct: 20, // 和自己平常差多少標出來
  shades: [150, 250, 400], // 一天訓練量的顏色分界
  minCount: 3, // 同一種課至少幾次才算平均
};
export const BODY = [{ id: 'sleep', label: '睡眠' }, { id: 'fatigue', label: '疲勞' }, { id: 'doms', label: '痠痛' }, { id: 'stress', label: '壓力' }];

export const shadeOf = (load) => (!load ? 0 : 1 + RULES.shades.filter((x) => load > x).length);
export const groupOf = (a) => a?.groupId || 'distance';
const mean = (list) => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : null);
const byKey = (list, keyOf) => {
  const map = new Map();
  for (const x of list || []) {
    const k = keyOf(x);
    if (!map.has(k)) map.set(k, []);
    map.get(k).push(x);
  }
  return map;
};

/** 一份課表一天的樣子：上什麼、是不是高強度、哪一種課 */
function planDay(day, workoutMap, groupIds) {
  const sessions = day?.sessions || [];
  const types = sessions.map((s) => {
    const blocks = (s.blocks || []).map((b) => ({ b, w: resolvePlanWorkout(b, workoutMap) })).filter((x) => x.w);
    const main = blocks.find((x) => x.b.category === 'main') || blocks[0];
    return main ? workoutPlanOf(main.w).typeLabel || main.w.name : '';
  });
  return {
    has: sessions.length > 0,
    count: sessions.length,
    titles: sessions.map((s) => ({ when: sessions.length > 1 ? s.periodLabel || s.startTime || '' : '', name: sessionTitle(s, workoutMap) })),
    hard: sessions.length > 0 && readWeek({ days: [{ sessions }] }, workoutMap, { groupIds }).contents.flat().some(isKey),
    type: types.find(Boolean) || '',
  };
}

// 課表庫和課表內容都沒換時，沿用上次讀好的一天，離開再回來不用重算。內容一改就是新的物件，不會拿到舊的
const planCache = new WeakMap();
function planDayOf(workouts, workoutMap, payload, i, groupIds) {
  if (!planCache.has(workouts)) planCache.set(workouts, new WeakMap());
  const bySheet = planCache.get(workouts);
  if (!bySheet.has(payload)) bySheet.set(payload, new Map());
  const days = bySheet.get(payload);
  const key = `${groupIds.join()}|${i}`;
  if (!days.has(key)) days.set(key, planDay(payload.days?.[i], workoutMap, groupIds));
  return days.get(key);
}

/** 把要用的資料先排好，後面每個人每一天只查表 */
export function buildJournalContext({ logs = new Map(), checkins = [], replies = [], pains = [], leaves = [], sheets = [], assignments = [], workouts = [], teamEvents = [], today }) {
  const dayKey = (x) => `${x.athleteId}|${x.date}`;
  const workoutMap = new Map(workouts.map((w) => [w.id, w]));
  const sheetMap = new Map(sheets.map((s) => [s.id, s]));
  const checkOf = new Map(checkins.map((c) => [dayKey(c), c]));
  const replyOf = byKey(replies, dayKey);
  const painOf = byKey(pains, dayKey);
  const leaveOf = byKey(normalizeLeaveList(leaves).filter((l) => l.status === 'approved'), (l) => l.athleteId);
  const memo = new Map();
  const once = (key, make) => {
    if (!memo.has(key)) memo.set(key, make());
    return memo.get(key);
  };
  const logsOn = (athlete, date) => once(`log|${athlete.id}`, () => byKey(logs.get(athlete.id) || athlete.trainingLog || [], (l) => String(l?.date || '').slice(0, 10))).get(date) || [];
  const preOn = (athlete, date) => once(`pre|${athlete.id}`, () => new Map([...(athlete.preChecks || []), athlete.todayCheck].filter(Boolean).map((c) => [c.date, c]))).get(date) || null;
  const planOn = (athlete, date) => {
    const week = once(`monday|${date}`, () => getMondayDateKey(date));
    const sheet = sheetMap.get(once(`own|${week}`, () => getAssignmentsForWeek(assignments, week)).get(athlete.id));
    if (!sheet?.payload) return null;
    const i = dowIndex(date);
    const groupIds = once(`groups|${athlete.id}`, () => {
      const { profile } = profileFromAthletes([athlete]);
      return profile ? groupIdsFor(profile) : [groupOf(athlete)];
    });
    const plan = planDayOf(workouts, workoutMap, sheet.payload, i, groupIds);
    const stops = once(`stop|${week}|${athlete.id}`, () => detectStopPracticeDays(week, teamEvents, { groupId: groupOf(athlete), athleteIds: [athlete.id] }).daySet);
    return { ...plan, stop: stops.has(i) };
  };
  // 教練在「週期」裡定的階段；沒有定就不寫
  const phaseOn = (athlete, week) => {
    const p = sheetMap.get(getAssignmentsForWeek(assignments, week).get(athlete.id))?.payload?.periodization;
    const label = { GPP: '打基礎', SPP: '練專項', COMP: '比賽期' }[p?.phase];
    return label ? `${label}${Number(p.weekInPhase) > 0 ? `第 ${p.weekInPhase} 週` : ''}` : '';
  };
  return {
    today, logsOn, preOn, planOn, phaseOn, once,
    checkOn: (id, date) => checkOf.get(`${id}|${date}`) || null,
    repliesOn: (id, date) => replyOf.get(`${id}|${date}`) || [],
    painsOn: (id, date) => (painOf.get(`${id}|${date}`) || []).filter((p) => p.nrs >= 1).sort((a, b) => b.nrs - a.nrs),
    onLeave: (id, date) => (leaveOf.get(id) || []).some((l) => l.startDate <= date && date <= l.endDate),
  };
}

const bodyOf = (log, pre) => {
  // 四題只在練前問，兩邊都有時以練前的為準
  const pick = (a, b) => (pre?.timing === 'pre' ? toNumberOrNull(b) ?? toNumberOrNull(a) : toNumberOrNull(a) ?? toNumberOrNull(b));
  const body = { sleep: pick(log?.hooperSleep, pre?.sleep), fatigue: pick(log?.hooperFatigue, pre?.fatigue), doms: pick(log?.doms, pre?.doms), stress: pick(log?.hooperStress, pre?.stress) };
  return Object.values(body).some((v) => v >= 1) ? body : null;
};

/**
 * 一個人的一天。
 * status：reported 有回報、logged 只有手錶或教練補登、leave 請假、missing 有課沒回報、today 今天還沒填、future 還沒到、rest 沒排課、none 沒有課表。
 * wroteOn：不是當天寫的才有，寫的是哪一天。時間由資料庫記，見 migration_v6_8。
 */
export function buildDay(ctx, athlete, date) {
  return ctx.once(`day|${athlete.id}|${date}`, () => {
    const raw = ctx.logsOn(athlete, date);
    const plan = ctx.planOn(athlete, date);
    const check = ctx.checkOn(athlete.id, date);
    const reported = raw.filter(isReportedLog);
    const sessions = mergeTrainingSessions(raw).filter((l) => Number(l.durationMin) > 0 || Number(l.distanceKm) > 0 || isReportedLog(l));
    const rated = sessions.filter((l) => toNumberOrNull(l.cr10) !== null && Number(l.durationMin) > 0);
    const minutes = sessions.reduce((n, l) => n + (Number(l.durationMin) || 0), 0);
    const ratedMinutes = rated.reduce((n, l) => n + Number(l.durationMin), 0);
    const load = rated.length ? Math.round(rated.reduce((n, l) => n + Number(l.durationMin) * Number(l.cr10), 0)) : null;
    const due = Boolean(plan?.has && !plan.stop) && !ctx.onLeave(athlete.id, date);
    const status = reported.length || check?.postAt ? 'reported'
      : sessions.length ? 'logged'
        : ctx.onLeave(athlete.id, date) ? 'leave'
          : date > ctx.today ? 'future'
            : due ? (date === ctx.today ? 'today' : 'missing')
              : plan ? 'rest' : 'none';
    const wrote = check?.postAt ? toTaipeiDateKey(check.postAt) : '';
    return {
      date, status, plan, minutes, load,
      km: sessions.reduce((n, l) => n + (Number(l.distanceKm) || 0), 0),
      rpe: ratedMinutes ? load / ratedMinutes : null,
      sessions: sessions.length,
      byWatch: status === 'logged' && raw.some((l) => l.source !== '手動登錄'),
      results: reported.map((l) => l.sessionResult).filter(Boolean),
      body: bodyOf(reported[0], ctx.preOn(athlete, date)),
      pains: ctx.painsOn(athlete.id, date),
      note: check?.note || '',
      replies: ctx.repliesOn(athlete.id, date).filter((r) => r.body),
      wroteOn: wrote > date ? wrote : '',
      byCoach: check?.filledBy === 'coach',
      due: due && (date < ctx.today || (date === ctx.today && reported.length > 0)),
    };
  });
}

/** 一段日子加起來。回報率只算有排課、沒請假、已經過去的日子 */
export function sumDays(days) {
  const due = days.filter((d) => d.due);
  const answered = due.filter((d) => d.status === 'reported').length;
  const main = days.flatMap((d) => d.results).filter((r) => toNumberOrNull(r.plannedReps) > 0 && toNumberOrNull(r.completedReps) !== null);
  return {
    load: days.reduce((n, d) => n + (d.load || 0), 0),
    minutes: days.reduce((n, d) => n + d.minutes, 0),
    km: Number(days.reduce((n, d) => n + d.km, 0).toFixed(1)),
    trained: days.filter((d) => d.sessions > 0).length,
    reported: days.filter((d) => d.status === 'reported').length,
    due: due.length,
    answered,
    missing: due.length - answered,
    missingDays: due.filter((d) => d.status !== 'reported').map((d) => d.date),
    noLoad: due.filter((d) => d.load === null).length,
    mainAll: main.length,
    mainDone: main.filter((r) => Number(r.completedReps) >= Number(r.plannedReps)).length,
  };
}

const daysFrom = (start, n) => Array.from({ length: n }, (_, i) => addDaysToDateKey(start, i));
export const weekDates = (weekStart) => daysFrom(weekStart, 7);

export function buildWeek(ctx, athlete, weekStart) {
  return ctx.once(`week|${athlete.id}|${weekStart}`, () => {
    const days = ctx.once(`dates|${weekStart}`, () => weekDates(weekStart)).map((d) => buildDay(ctx, athlete, d));
    return { weekStart, days, ...sumDays(days), closed: addDaysToDateKey(weekStart, 6) < ctx.today };
  });
}

const comparable = (w) => w.closed && w.reported >= RULES.minDays && w.noLoad < RULES.missDays;

/** 和自己前 4 週的平均比。資料不夠就不比，並說明為什麼 */
export function compareWithUsual(ctx, athlete, weekStart) {
  const week = buildWeek(ctx, athlete, weekStart);
  const before = [4, 3, 2, 1].map((n) => buildWeek(ctx, athlete, addDaysToDateKey(weekStart, -7 * n)));
  const usable = before.filter((w) => comparable(w) && w.load > 0);
  const average = usable.length >= RULES.minWeeks ? Math.round(mean(usable.map((w) => w.load))) : null;
  const why = !week.closed ? '這週還沒結束，先不比'
    : week.noLoad >= RULES.missDays ? `缺 ${week.noLoad} 天，不比`
      : week.reported < RULES.minDays ? '回報太少，不比'
        : average === null ? '前幾週的回報還不夠' : '';
  const pct = why ? null : Math.round((week.load / average - 1) * 100);
  return { before, average, weeks: usable.length, pct, big: pct !== null && Math.abs(pct) >= RULES.bigPct, why };
}

const TESTS = { mas3000m: '3000m', fly30m: 'Flying 30m', rmSquat: '深蹲', rmClean: '上搏', cmj3avg: '垂直跳' };

/** 比賽和測驗的成績，舊到新。gain 是比自己上一次好多少；身高不放 */
export function marksOf(athlete, competitionResults = []) {
  const meets = resultRows(mergeResults(competitionResults, athlete)).filter((r) => r.mark && r.date).map((r) => ({ date: r.date, event: r.event, mark: r.mark, kind: '比賽', where: r.meet, over: r.overWind }));
  const tests = (athlete?.specialtyMetrics?.assessmentHistory || []).filter((t) => TESTS[t?.testType] && t.date && (t.raw || t.value)).map((t) => ({ date: String(t.date).slice(0, 10), event: TESTS[t.testType], mark: String(t.raw || t.value), kind: '測驗', where: '測驗', over: false }));
  const last = new Map();
  return [...tests, ...meets].sort((a, b) => a.date.localeCompare(b.date)).map((m) => {
    const timed = m.kind === '比賽' || m.event === '3000m';
    const val = timed && !m.over ? parseAthleticMark(m.mark, m.event) : null;
    const prev = val ? last.get(m.event) : null;
    if (val) last.set(m.event, { val, date: m.date, mark: m.mark });
    return { ...m, gain: prev ? gainText(m.event, val, prev.val).replace('.00 ', ' ') : '', prevDate: prev?.date || '', prevMark: prev?.mark || '' };
  });
}

export const monthOf = (date) => date.slice(0, 7);
export const shiftMonth = (month, n) => {
  const d = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)) - 1 + n, 1));
  return d.toISOString().slice(0, 7);
};
export const monthEnd = (month) => addDaysToDateKey(`${shiftMonth(month, 1)}-01`, -1);

/** 有留話或教練回過的日子 */
const talkOf = (days) => days.filter((d) => d.note || d.replies.length);

export function buildMonth(ctx, athlete, month, marks = []) {
  const start = getMondayDateKey(`${month}-01`);
  const end = monthEnd(month);
  const weeks = [];
  for (let w = start; w <= end; w = addDaysToDateKey(w, 7)) weeks.push(weekDates(w).map((d) => (monthOf(d) === month ? buildDay(ctx, athlete, d) : { date: d, out: true })));
  const days = weeks.flat().filter((d) => !d.out);
  const bodyWeeks = weeks.map((row) => {
    const own = row.filter((d) => d.body);
    return { weekStart: row[0].date, count: own.length, ...Object.fromEntries(BODY.map((b) => [b.id, mean(own.map((d) => d.body[b.id]).filter((v) => v >= 1))])) };
  }).filter((w) => w.count > 0);
  return { month, weeks, days, ...sumDays(days), bodyWeeks, marks: marks.filter((m) => monthOf(m.date) === month), talk: talkOf(days), painDays: days.filter((d) => d.pains.length) };
}

/** 學年從 8 月開始（起始值），到目前或那一年的 7 月 */
export const seasonStart = (date) => `${Number(date.slice(5, 7)) >= 8 ? date.slice(0, 4) : Number(date.slice(0, 4)) - 1}-08-01`;
export function seasonMonths(date, today) {
  const first = monthOf(seasonStart(date));
  return Array.from({ length: 12 }, (_, i) => shiftMonth(first, i)).filter((m) => m <= monthOf(today));
}

export function buildSeason(ctx, athlete, date, marks = []) {
  const months = seasonMonths(date, ctx.today).map((month) => {
    const days = daysFrom(`${month}-01`, Number(monthEnd(month).slice(8, 10))).map((d) => buildDay(ctx, athlete, d));
    const own = days.filter((d) => d.body);
    return { month, days, ...sumDays(days), body: Object.fromEntries(BODY.map((b) => [b.id, mean(own.map((d) => d.body[b.id]).filter((v) => v >= 1))])), marks: marks.filter((m) => monthOf(m.date) === month) };
  });
  const from = seasonStart(date);
  const days = months.flatMap((m) => m.days);
  return { from, months, ...sumDays(days), marks: marks.filter((m) => m.date >= from && m.date <= (months.length ? monthEnd(months[months.length - 1].month) : from)), talk: talkOf(days) };
}

export const SIDE = { left: '左', right: '右', both: '兩邊' };
export const painText = (p) => `${SIDE[p.side] || ''}${p.siteLabel}痛 ${p.nrs} 分`;
export const reasonText = (id) => INCOMPLETE_REASONS.find((r) => r.id === id)?.label || '';
export const shortOf = (r) => toNumberOrNull(r.completedReps) !== null && Number(r.completedReps) < Number(r.plannedReps);

/** 全隊一週。watch：會痛要留意、和平常差很多、缺太多天的人，並寫出原因 */
export function buildTeamWeek(ctx, athletes, weekStart) {
  const rows = athletes.map((athlete) => {
    const week = buildWeek(ctx, athlete, weekStart);
    const usual = compareWithUsual(ctx, athlete, weekStart);
    const hurt = week.days.flatMap((d) => d.pains.map((p) => ({ ...p, date: d.date })));
    const attention = week.days.some((d) => coachAttentionReasons(d.pains.map((p) => ({ ...p, painTypes: p.painTypes || [] }))).length > 0);
    const pain = [...hurt].sort((a, b) => b.nrs - a.nrs)[0] || null;
    const why = [
      attention || pain?.nrs >= 4 ? 'pain' : '',
      usual.big ? 'load' : '',
      week.missing >= RULES.missDays ? 'missing' : '',
    ].filter(Boolean);
    return { athlete, week, usual, pain, why };
  });
  const total = (key) => rows.reduce((n, r) => n + r.week[key], 0);
  const rank = (r) => (r.why.includes('pain') ? 0 : r.why.includes('load') ? 1 : 2);
  return {
    weekStart, rows, closed: addDaysToDateKey(weekStart, 6) < ctx.today,
    watch: rows.filter((r) => r.why.length).sort((a, b) => rank(a) - rank(b) || (b.pain?.nrs || 0) - (a.pain?.nrs || 0) || Math.abs(b.usual.pct || 0) - Math.abs(a.usual.pct || 0)),
    due: total('due'), answered: total('answered'),
    rate: total('due') ? Math.round((total('answered') / total('due')) * 100) : null,
  };
}

const tally = (list, keyOf) => [...byKey(list, keyOf)].map(([label, items]) => ({ label, count: items.length })).sort((a, b) => b.count - a.count);

/**
 * 全隊最近 4 週。看得出哪些事一起發生，看不出原因。
 * 預定和回報的吃力只取「那天只有一堂課、只回報一次」的日子，才確定是同一堂。
 */
export function buildTeamAnalysis(ctx, athletes, lastWeek, groups = []) {
  const weekStarts = [3, 2, 1, 0].map((n) => addDaysToDateKey(lastWeek, -7 * n));
  const people = athletes.map((athlete) => ({ athlete, weeks: weekStarts.map((w) => buildWeek(ctx, athlete, w)) }));
  const days = people.flatMap((p) => p.weeks.flatMap((w) => w.days.map((d) => ({ ...d, athleteId: p.athlete.id }))));

  const pairs = days.filter((d) => d.plan?.count === 1 && d.plan.type && d.sessions === 1 && d.results.length === 1 && d.rpe !== null && toNumberOrNull(d.results[0].expectedRpe) !== null);
  const effort = [...byKey(pairs, (d) => d.plan.type)]
    .filter(([, list]) => list.length >= RULES.minCount)
    .map(([type, list]) => ({ type, count: list.length, planned: mean(list.map((d) => Number(d.results[0].expectedRpe))), felt: mean(list.map((d) => d.rpe)) }))
    .map((x) => ({ ...x, gap: x.felt - x.planned }))
    .sort((a, b) => Math.abs(b.gap) - Math.abs(a.gap));

  const byGroup = groups.map((g) => {
    const own = people.filter((p) => groupOf(p.athlete) === g.id);
    return { id: g.id, name: g.short_name || g.name, people: own.length, weeks: weekStarts.map((weekStart, i) => {
      const filled = own.map((p) => p.weeks[i]).filter((w) => w.reported > 0);
      return { weekStart, load: filled.length ? Math.round(mean(filled.map((w) => w.load))) : null, count: filled.length };
    }) };
  }).filter((g) => g.weeks.some((w) => w.load));

  const hurt = [...byKey(days.flatMap((d) => d.pains.map((p) => ({ site: p.siteLabel, id: d.athleteId }))), (x) => x.site)]
    .map(([label, list]) => ({ label, count: new Set(list.map((x) => x.id)).size })).sort((a, b) => b.count - a.count);
  const reasons = tally(days.flatMap((d) => d.results).filter((r) => shortOf(r)), (r) => reasonText(r.incompleteReason) || '沒寫原因');
  const rates = weekStarts.map((weekStart, i) => {
    const due = people.reduce((n, p) => n + p.weeks[i].due, 0);
    return { weekStart, due, rate: due ? Math.round((people.reduce((n, p) => n + p.weeks[i].answered, 0) / due) * 100) : null };
  });
  return { weekStarts, from: weekStarts[0], to: addDaysToDateKey(lastWeek, 6), people: athletes.length, effort, byGroup, hurt, reasons, rates, closed: addDaysToDateKey(lastWeek, 6) < ctx.today };
}

/** 不是當天寫的回報，新的在前。只給教練在網頁上看，不放進 PDF 和 Excel */
export function lateReports(checkins = [], athletes = []) {
  const nameOf = new Map(athletes.map((a) => [a.id, a]));
  return checkins
    .map((c) => ({ athlete: nameOf.get(c.athleteId), date: c.date, wroteOn: c.postAt ? toTaipeiDateKey(c.postAt) : '', at: c.postAt, byCoach: c.filledBy === 'coach' }))
    .filter((c) => c.athlete && c.wroteOn > c.date)
    .sort((a, b) => String(b.at).localeCompare(String(a.at)));
}

/** 選手還可以補寫的日子：有課沒回報，或那週沒有課表但也沒紀錄 */
export const canBackfill = (day, today) => ['missing', 'none', 'logged'].includes(day.status) && day.date < today && day.date >= addDaysToDateKey(today, -BACKFILL_DAYS);
