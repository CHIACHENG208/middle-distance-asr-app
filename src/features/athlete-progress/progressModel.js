/** 選手看得到的進步：只跟自己以前比，只用查得到的紀錄，沒有就回傳 null。純函式 */
import { isReportedLog } from '../checkin/reportedLog';
import { isHigherBetterEvent, normalizeEventKey, parseAthleticMark } from '../../engine/seasonEngine';
import { completionPctOf } from '../checkin/sessionResult';
import { bestMarks, resultRows } from '../athlete-records/recordsModel';

const EPS = 0.0001;

/** 兩個成績差多少，a 比 b 好才有字 */
export function gainText(event, a, b) {
  if (!a || !b) return '';
  const up = isHigherBetterEvent(event);
  const d = up ? a - b : b - a;
  if (d <= EPS) return '';
  if (/全能/.test(event)) return `多了 ${Math.round(d)} 分`;
  if (up) return d >= 1 ? `多了 ${d.toFixed(2)} m` : `多了 ${Math.round(d * 100)} cm`;
  return `快了 ${d.toFixed(2)} 秒`;
}

/** 一個項目的正式成績，舊到新；超風不算 */
export function eventSeries(results = [], event) {
  return resultRows(results)
    .filter((r) => r.event === event && !r.overWind)
    .map((r) => ({ date: r.date, mark: r.mark, val: parseAthleticMark(r.mark, event) }))
    .filter((r) => r.val)
    .reverse();
}

/** 第一場到最好的一場進步多少。只有一場，或第一場就是最好的，gain 是空字串 */
export function eventProgress(results = [], event) {
  const series = eventSeries(results, event);
  if (!series.length) return null;
  const up = isHigherBetterEvent(event);
  const best = series.reduce((m, r) => ((up ? r.val > m.val : r.val < m.val) ? r : m), series[0]);
  return { event, series, best, gain: gainText(event, best.val, series[0].val) };
}

/** 「今天」頁放一個就好：主項有進步先說主項，沒有就說最近進步的那一項，都沒有就只放最佳成績 */
export function headlineProgress(athlete, results = []) {
  const bests = bestMarks(athlete, results).filter((b) => !/接力/.test(b.event));
  if (!bests.length) return null;
  const list = bests.map((b) => ({ ...b, gain: eventProgress(results, b.event)?.gain || '', on: eventProgress(results, b.event)?.best.date || '' }));
  const main = list.find((b) => b.event === normalizeEventKey(athlete?.mainEvent));
  if (main?.gain) return main;
  const improved = list.filter((b) => b.gain).sort((a, b) => b.on.localeCompare(a.on))[0];
  return improved || main || list[0];
}

/** 折線的點；往上永遠是變好 */
export function sparkPoints(event, series, width = 72, height = 26, pad = 4) {
  if (series.length < 2) return [];
  const vals = series.map((s) => s.val);
  const lo = Math.min(...vals);
  const span = Math.max(...vals) - lo || 1;
  const up = isHigherBetterEvent(event);
  return vals.map((v, i) => {
    const good = up ? (v - lo) / span : 1 - (v - lo) / span;
    return { x: pad + (i / (vals.length - 1)) * (width - pad * 2), y: height - pad - good * (height - pad * 2) };
  });
}

const dayOf = (l) => String(l?.date || '').slice(0, 10);
const num = (v) => (v === null || v === undefined || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));

/** 「下午 6×200m」和「晨操 6×200m」是同一堂 */
const workoutName = (title) => String(title || '').replace(/^(晨|早|上午|中午|下午|晚)\S*\s+/, '').trim();

/** 上次做同一堂主課：名稱和預定趟數都一樣才算同一堂。因為痛才停下來的那次不拿來比 */
export function lastSame(logs = [], plan, before) {
  if (!plan?.label) return null;
  return (Array.isArray(logs) ? logs : [])
    .filter((l) => l?.sessionResult && l.sessionResult.incompleteReason !== 'pain' && workoutName(l.sessionResult.title) === workoutName(plan.label) && num(l.sessionResult.plannedReps) === num(plan.plannedReps) && dayOf(l) < before)
    .sort((a, b) => dayOf(b).localeCompare(dayOf(a)))[0] || null;
}

/** 課表上的一行：上次什麼時候做、做幾趟、多累 */
export function lastSameText(log) {
  if (!log) return '';
  const r = log.sessionResult;
  const reps = num(r.completedReps);
  const parts = [
    reps === null ? '' : reps >= num(r.plannedReps) ? `${reps} ${r.unit || '趟'}都做完` : `做了 ${reps} ${r.unit || '趟'}`,
    num(log.cr10) === null ? '' : `累 ${log.cr10}/10`,
  ].filter(Boolean);
  if (!parts.length) return '';
  const d = dayOf(log);
  return `上次 ${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}　${parts.join('，')}`;
}

/** 這週每一堂做了沒。只數做完的，沒做的不特別標 */
export function weekSessions(plan, isDone) {
  const list = (plan?.days || []).flatMap((d) => (d.sessions || []).map((s) => ({ id: `${d.dayKey}-${s.id}`, dayKey: d.dayKey, done: Boolean(isDone(d.dayKey, s.id)) })));
  return { list, total: list.length, done: list.filter((s) => s.done).length };
}

/**
 * 送出回報後看到的第一句話：這次真的做到了什麼。依序找，找不到就回傳空字串，不湊一句誇獎。
 * 有痛的那天不比輕不輕鬆，免得鼓勵硬撐。
 */
export function earnedText({ logs = [], today, hadPain = false }) {
  const log = (Array.isArray(logs) ? logs : []).find((l) => isReportedLog(l) && dayOf(l) === today);
  const r = log?.sessionResult;
  if (!r || hadPain) return '';
  const prev = lastSame(logs, { label: r.title, plannedReps: r.plannedReps }, today);
  const [now, was] = [num(log.cr10), num(prev?.cr10)];
  const pct = completionPctOf(r);
  const full = pct !== null && pct >= 100;
  if (full && prev && now !== null && was !== null && was - now >= 1 && completionPctOf(prev.sessionResult) !== null) return `同一堂課，上次累 ${was}，這次 ${now}`;
  if (full) return `${r.completedReps} ${r.unit || '趟'}都做完了`;
  const prevReps = num(prev?.sessionResult?.completedReps);
  if (prevReps !== null && num(r.completedReps) > prevReps) return `比上次多做 ${r.completedReps - prevReps} ${r.unit || '趟'}`;
  return '';
}
