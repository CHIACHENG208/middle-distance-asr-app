/**
 * 個人頁的成績：放哪兩個項目、每一項跟什麼比。純函式。
 * 只跟自己比，沒有資料的比較就不出現。
 */
import { evaluateQualifyingGap, isCombinedPointsEvent, isHigherBetterEvent, normalizeEventKey } from '../../engine/seasonEngine';
import { bestMarks } from '../athlete-records/recordsModel';
import { diffAmount, eventSeries } from './progressModel';

export const MAX_EVENTS = 2;
export const COMPARES = [
  { id: 'best', label: '跟最佳比' },
  { id: 'last', label: '跟上一場比' },
  { id: 'trend', label: '近期趨勢' },
  { id: 'first', label: '跟第一場比' },
  { id: 'standard', label: '離參賽標準' },
];
const COMPARE_IDS = COMPARES.map((c) => c.id);
export const DEFAULT_COMPARES = ['best', 'last', 'trend'];

/** 趨勢只看這幾天內的比賽，前後各最多取幾場。兩個都是起始值 */
export const TREND_DAYS = 365;
const TREND_RACES = 3;

/**
 * 同一個人每場比賽本來就會差多少（%）。變動在這個範圍內寫「差不多」。
 * Hopkins 2005，成人菁英：https://sportsci.org/jour/05/wghtrack.htm
 * 國高中生沒有查到對應數字，先用成人的當起始值；表裡沒有的項目（全能、競走、公路）用 2，也是起始值。
 */
export function usualChangePct(rawEvent) {
  const event = normalizeEventKey(rawEvent);
  if (/跳高|三級跳/.test(event) && !/撐竿/.test(event)) return 1.7;
  if (/跳遠|撐竿/.test(event)) return 2.4;
  if (/鉛球|鐵餅|標槍/.test(event)) return 2.8;
  if (/競走|馬拉松/.test(event) || isCombinedPointsEvent(event)) return 2;
  const meters = parseInt(event, 10);
  if (meters >= 60 && meters < 3000) return 1;
  return meters >= 3000 && meters <= 10000 ? 1.4 : 2;
}

/** 存的東西壞掉或是舊格式也不能讓頁面打不開。events、compares 是空的代表沒選過 */
export function normalizeView(raw) {
  const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const list = (v) => (Array.isArray(v) ? [...new Set(v.filter((x) => typeof x === 'string' && x))] : []);
  return {
    events: list(src.events).map(normalizeEventKey).slice(0, MAX_EVENTS),
    compares: COMPARE_IDS.filter((id) => list(src.compares).includes(id)),
  };
}

/** 能選的項目：有成績的才列，接力是四個人的成績，不算 */
export const eventChoices = (athlete, results = []) => bestMarks(athlete, results).filter((b) => !/接力/.test(b.event));

/** 沒選過就放主項，再放最近比過的那一項 */
export function shownEvents(choices, view, results = []) {
  const picked = view.events.map((e) => choices.find((c) => c.event === e)).filter(Boolean);
  if (picked.length) return picked;
  const lastDate = (c) => eventSeries(results, c.event).at(-1)?.date || '';
  const [first, ...rest] = choices;
  return first ? [first, ...rest.map((c) => ({ c, on: lastDate(c) })).sort((a, b) => b.on.localeCompare(a.on)).map((x) => x.c)].slice(0, MAX_EVENTS) : [];
}

/** 點一下選，再點一下拿掉；已經兩個就換掉先選的那個。至少留一個 */
export function toggleEvent(current, event) {
  if (current.includes(event)) return current.length > 1 ? current.filter((e) => e !== event) : current;
  return [...current, event].slice(-MAX_EVENTS);
}
export function toggleCompare(current, id) {
  const next = current.includes(id) ? current.filter((x) => x !== id) : [...current, id];
  return next.length ? COMPARE_IDS.filter((x) => next.includes(x)) : current;
}

/** 同一天預賽、決賽算一場，取比較好的 */
export function raceDays(results, event) {
  const up = isHigherBetterEvent(event);
  const byDay = new Map();
  for (const r of eventSeries(results, event)) {
    const prev = byDay.get(r.date);
    if (!prev || (up ? r.val > prev.val : r.val < prev.val)) byDay.set(r.date, r);
  }
  return [...byDay.values()];
}

const floor1 = (n) => (Math.floor(n * 10 + 1e-6) / 10).toFixed(1);

/** a 跟 b 比：好了多少、差了多少，或一樣 */
function change(event, a, b) {
  const up = isHigherBetterEvent(event);
  const d = up ? a - b : b - a;
  if (Math.abs(d) < 0.005) return { text: '一樣', good: false };
  const word = up ? (d > 0 ? '多' : '少') : d > 0 ? '快' : '慢';
  return { text: `${word} ${diffAmount(event, Math.abs(d))}`, good: d > 0 };
}

function trendOf(event, days) {
  const newest = Date.parse(days.at(-1)?.date || '');
  const recent = Number.isFinite(newest) ? days.filter((d) => newest - Date.parse(d.date) <= TREND_DAYS * 86400000) : [];
  const n = Math.min(TREND_RACES, Math.floor(recent.length / 2));
  if (n < 2) return null;
  const mean = (list) => list.reduce((s, d) => s + d.val, 0) / list.length;
  const now = mean(recent.slice(-n));
  const before = mean(recent.slice(-n * 2, -n));
  const up = isHigherBetterEvent(event);
  const pct = ((up ? now - before : before - now) / before) * 100;
  const note = `近 ${n} 場平均和前 ${n} 場比`;
  if (Math.abs(pct) <= usualChangePct(event)) return { text: '差不多', note, good: false };
  return { text: `${pct > 0 ? '進步' : '退步'} ${Math.abs(pct).toFixed(1)}%`, note, good: pct > 0 };
}

/** 一個項目選了的每一種比較。算不出來的不放 */
export function comparisons({ athlete, results = [], best, compares, standards }) {
  const { event } = best;
  const days = raceDays(results, event);
  const last = days.at(-1);
  const up = isHigherBetterEvent(event);
  const make = {
    best: () => {
      if (!last) return null;
      const isBest = up ? last.val >= best.val : last.val <= best.val;
      if (isBest) return { text: '100%', note: '最近一場就是最佳', good: true };
      return { text: `${floor1((up ? last.val / best.val : best.val / last.val) * 100)}%`, note: `最近一場 ${last.mark}，${change(event, last.val, best.val).text}`, good: false };
    },
    last: () => (days.length < 2 ? null : change(event, last.val, days.at(-2).val)),
    trend: () => trendOf(event, days),
    first: () => (days.length < 2 ? null : { ...change(event, last.val, days[0].val), note: `第一場 ${days[0].mark}` }),
    standard: () => {
      const gap = evaluateQualifyingGap({ athlete, event, bestMarkValue: best.val, results, standards });
      if (!gap?.hasStandard) return null;
      return gap.qualified ? { text: '已達標', note: gap.standardLabel, good: true } : { text: `差 ${diffAmount(event, Math.abs(best.val - gap.standardValue))}`, note: gap.standardLabel, good: false };
    },
  };
  return COMPARES.filter((c) => compares.includes(c.id)).map((c) => ({ ...c, ...make[c.id]() })).filter((c) => c.text);
}
