/**
 * 全能比賽中的計算（純函式）：逐項得分、和另一場比同樣的進度、剩下的項目要做到多少。
 * 計分公式和係數在 combinedEvents.js／combinedEventsSpec.js，這裡只做加總和對比。
 * marks：{ 項目代號: { raw, hand, wind, status } }，status：ok（預設）、nm 沒成績記 0 分、dns 沒出賽
 */
import { COMBINED_DIVISIONS, markForPoints, parseMark, scoreEvent } from './combinedEvents';

export function scoreSession(session) {
  const division = COMBINED_DIVISIONS[session?.division_id];
  if (!division) return null;
  const items = division.events.map((event) => {
    const mark = session.marks?.[event.id] || {};
    const status = mark.status || 'ok';
    const hand = Boolean(mark.hand) && event.type === 'track' && event.hand > 0;
    const value = status === 'ok' ? parseMark(mark.raw, event) : null;
    const points = status === 'nm' ? 0 : value === null ? null : scoreEvent(event, mark.raw, hand);
    return { event, raw: mark.raw || '', status, hand, wind: mark.wind ?? '', value, points };
  });
  const scored = items.filter((i) => i.points !== null);
  const sum = (day) => scored.filter((i) => !day || i.event.day === day).reduce((s, i) => s + i.points, 0);
  const abandoned = items.some((i) => i.status === 'dns');
  const detailed = scored.length > 0;
  return {
    division,
    items,
    completed: scored.length,
    totalEvents: items.length,
    complete: scored.length === items.length,
    abandoned,
    detailed,
    day1: sum(1),
    day2: sum(2),
    total: detailed ? sum() : Number(session.total_only) || 0,
    next: abandoned ? null : items.find((i) => i.points === null) || null,
  };
}

/** 能拿來比較的一場：比完、沒棄賽、有總分 */
export const isRanked = (session) => {
  if (!session || session.deleted_at || session.status !== 'finished') return false;
  const s = scoreSession(session);
  return Boolean(s) && !s.abandoned && s.total > 0 && (s.complete || !s.detailed);
};

const newestFirst = (a, b) => String(b.start_date).localeCompare(String(a.start_date));

/** 同一位選手、同一組別的歷次成績（新的在前），不含 exceptId 那一場 */
export function pastSessions(sessions, { athleteId, divisionId, exceptId = null }) {
  return (sessions || [])
    .filter((s) => s.athlete_id === athleteId && s.division_id === divisionId && s.id !== exceptId && isRanked(s))
    .sort(newestFirst);
}

/** 總分最高的一場；同分取比較近的 */
export function bestSession(list) {
  return (list || []).reduce((best, s) => (!best || scoreSession(s).total > scoreSession(best).total ? s : best), null);
}

/** 只比兩場都有成績的進度。對方只有總分時，單項和累計都沒辦法比，回傳 null */
export function compareProgress(nowScore, refSession) {
  const ref = refSession ? scoreSession(refSession) : null;
  if (!ref?.complete || ref.division.id !== nowScore.division.id) return null;
  const items = nowScore.items.map((it, i) => ({
    refRaw: ref.items[i].raw,
    refItem: ref.items[i],
    refPoints: ref.items[i].points,
    diff: it.points === null ? null : it.points - ref.items[i].points,
  }));
  const lead = items.reduce((s, x) => s + (x.diff ?? 0), 0);
  const rest = items.reduce((s, x) => s + (x.diff === null ? x.refPoints : 0), 0);
  return { items, lead, projected: nowScore.total + rest };
}

/**
 * 要到 target 分，最後一項得做到多少。中間還沒比的項目照對比那場的分數算。
 * 回傳 { event, need（分數）, value（成績；null＝光靠這項補不回來）, assumed: 中間照舊的項目, reached }
 */
export function needForLast(nowScore, comparison, target) {
  if (!(target > 0) || nowScore.abandoned) return null;
  const open = nowScore.items.map((it, i) => ({ it, i })).filter(({ it }) => it.points === null);
  if (!open.length || (open.length > 1 && !comparison)) return null;
  const last = open[open.length - 1];
  const middle = open.slice(0, -1);
  const assumedPoints = middle.reduce((s, { i }) => s + comparison.items[i].refPoints, 0);
  const need = target - nowScore.total - assumedPoints;
  const base = { event: last.it.event, hand: last.it.hand, assumed: middle.map(({ i }) => comparison.items[i].refItem), need };
  if (need <= 0) return { ...base, value: null, reached: true };
  return { ...base, value: markForPoints(last.it.event, need, last.it.hand), reached: false };
}

/** 400 公尺以上的徑賽換算成每 200 公尺幾秒（學校操場一圈 200m） */
export function per200(event, seconds) {
  const meters = event.type === 'track' ? Number.parseInt(event.short, 10) : 0;
  return meters >= 400 && seconds > 0 ? seconds / (meters / 200) : null;
}

const EMPTY = Object.freeze({});
const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
const cleanMark = (m) => (m && (m.raw || (m.status && m.status !== 'ok')) ? { raw: m.raw || '', hand: Boolean(m.hand), wind: String(m.wind ?? ''), status: m.status || 'ok' } : null);
const FIELDS = ['meet_name', 'start_date', 'target', 'total_only', 'status', 'finished_at', 'deleted_at'];

/**
 * 兩台裝置都改過同一場：以上次同步的內容為底，各自改的都留下。
 * 只有同一項被改成不同成績才算衝突，交給教練選。
 */
export function mergeSessions(base, mine, theirs) {
  const conflicts = [];
  const marks = {};
  const ids = new Set([...Object.keys(mine.marks || EMPTY), ...Object.keys(theirs.marks || EMPTY)]);
  for (const id of ids) {
    const b = cleanMark(base?.marks?.[id]);
    const m = cleanMark(mine.marks?.[id]);
    const t = cleanMark(theirs.marks?.[id]);
    const pick = same(m, t) || same(m, b) ? t : m;
    if (!same(m, t) && !same(m, b) && !same(t, b)) conflicts.push({ id, mine: m, theirs: t });
    if (pick) marks[id] = pick;
  }
  const merged = { ...theirs, marks };
  for (const f of FIELDS) {
    if (!base) merged[f] = theirs[f] ?? mine[f] ?? null; // 兩台各開一次：先建立的那一列為主
    else merged[f] = same(mine[f], base[f]) ? theirs[f] ?? null : mine[f] ?? null;
  }
  return { merged, conflicts };
}
