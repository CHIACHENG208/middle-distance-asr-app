/**
 * 全能運動計分引擎（純函式）
 * - 正向計分、目標分數反推最低成績（保證代回計分 ≥ 目標，無進位誤差）
 * - 邊際搶分（進步一個單位約多幾分）、整組彙總、換算表與 CSV／LINE 匯出
 * 係數與規格見 src/data/combinedEventsSpec.js
 */
import { COMBINED_DIVISIONS } from '../data/combinedEventsSpec';

export { COMBINED_DIVISIONS, DIVISION_ORDER, guessDivisionForAthlete } from '../data/combinedEventsSpec';

// 每項「進步一個單位」的試算幅度
const STEP = { track_short: 0.1, track_400: 0.2, track_long: 1, jump_hj: 0.03, jump_other: 0.1, throw: 0.5 };

export function improvementStep(event) {
  if (event.type === 'track') {
    if (event.mmss) return { value: STEP.track_long, label: '-1.0 秒' };
    if (event.hand === 0.14) return { value: STEP.track_400, label: '-0.20 秒' };
    return { value: STEP.track_short, label: '-0.10 秒' };
  }
  if (event.type === 'jump') {
    return /跳高/.test(event.name) && !/撐竿/.test(event.name)
      ? { value: STEP.jump_hj, label: '+3 公分' }
      : { value: STEP.jump_other, label: '+10 公分' };
  }
  return { value: STEP.throw, label: '+0.50 公尺' };
}

/**
 * 解析成績輸入；回傳「秒」（徑賽）或「公尺」（田賽）。
 * 徑賽支援 4:55.2、4'55"2、295.2；跳部輸入 ≥ 20 視為公分（185 → 1.85m）。
 */
export function parseMark(raw, event) {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw) || raw <= 0) return null;
    return event.type === 'jump' && raw >= 20 ? raw / 100 : raw;
  }
  const s = String(raw).trim().replace(/[’']/g, ':').replace(/["”]/g, '.').replace(/分/g, ':').replace(/秒(?=\d)/g, '.').replace(/秒/g, '');
  if (!s) return null;
  if (event.type === 'track' && s.includes(':')) {
    const [m, sec] = s.split(':');
    const mm = Number(m);
    const ss = Number(sec);
    if (!Number.isFinite(mm) || !Number.isFinite(ss) || mm < 0 || ss < 0 || ss >= 60) return null;
    const total = mm * 60 + ss;
    return total > 0 ? total : null;
  }
  const n = Number(s);
  if (!Number.isFinite(n) || n <= 0) return null;
  return event.type === 'jump' && n >= 20 ? n / 100 : n;
}

/** 單項得分（整數）；無效輸入回傳 null */
export function scoreEvent(event, raw, handTiming = false) {
  const v = parseMark(raw, event);
  if (v === null) return null;
  const { type, a, b, c } = event;
  if (type === 'track') {
    const t = v + (handTiming ? event.hand || 0 : 0);
    return t >= b ? 0 : Math.floor(a * Math.pow(b - t, c));
  }
  const x = type === 'jump' ? Math.round(v * 100) : v; // 跳部以公分計
  return x <= b ? 0 : Math.floor(a * Math.pow(x - b, c));
}

/** 成績顯示格式：徑賽 ≥ 60 秒用 分:秒；手計顯示到 0.1 秒 */
export function formatMark(event, value, handTiming = false) {
  if (value === null || value === undefined || !Number.isFinite(value) || value <= 0) return '—';
  if (event.type !== 'track') return value.toFixed(2);
  const digits = handTiming ? 1 : 2;
  if (event.mmss || value >= 60) {
    const unit = 10 ** digits;
    const total = Math.round(value * unit);
    const mins = Math.floor(total / (60 * unit));
    const sec = (total - mins * 60 * unit) / unit;
    return `${mins}:${sec < 10 ? '0' : ''}${sec.toFixed(digits)}`;
  }
  return value.toFixed(digits);
}

/**
 * 目標分數 → 最低達標成績。徑賽回傳「最慢可接受」的時間，田賽回傳「最短需達到」的距離。
 * 電計以 0.01 秒、手計以 0.1 秒、田賽以 1 公分為單位，並逐格校正，確保代回計分 ≥ 目標。
 */
export function markForPoints(event, points, handTiming = false) {
  const pts = Math.floor(Number(points));
  if (!Number.isFinite(pts) || pts <= 0) return null;
  const { type, a, b, c } = event;
  const inv = Math.pow(pts / a, 1 / c);

  if (type === 'track') {
    const res = handTiming ? 0.1 : 0.01;
    const add = handTiming ? event.hand || 0 : 0;
    let t = Math.floor(((b - inv - add) / res) + 1e-9) * res;
    if (!(t > 0)) return null;
    let guard = 0;
    while (scoreEvent(event, t, handTiming) < pts && t > res && guard++ < 1000) t -= res;
    while (scoreEvent(event, t + res, handTiming) >= pts && guard++ < 2000) t += res; // 取最慢仍達標者
    return Number(t.toFixed(2));
  }

  const unit = type === 'jump' ? 1 : 0.01; // 跳部公分；擲部公尺（精度 1 公分）
  const raw = b + inv;
  let x = Math.ceil(raw / unit - 1e-9) * unit;
  let guard = 0;
  const toMeters = (val) => (type === 'jump' ? val / 100 : val);
  while (scoreEvent(event, toMeters(x)) < pts && guard++ < 1000) x += unit;
  while (scoreEvent(event, toMeters(x - unit)) >= pts && guard++ < 2000) x -= unit; // 取最短仍達標者
  return Number(toMeters(x).toFixed(2));
}

/** 進步一個單位約多幾分 */
export function marginalGain(event, raw, handTiming = false) {
  const v = parseMark(raw, event);
  const now = scoreEvent(event, raw, handTiming);
  if (v === null || now === null) return null;
  const step = improvementStep(event);
  const better = event.type === 'track' ? Math.max(0.01, v - step.value) : v + step.value;
  const next = scoreEvent(event, better, handTiming);
  return next === null ? null : { gain: next - now, label: step.label };
}

/** 整組彙總 */
export function evaluateDivision(divisionId, marks = {}, handTiming = false) {
  const division = COMBINED_DIVISIONS[divisionId];
  if (!division) return null;
  const items = division.events.map((event) => {
    const raw = marks[event.id] ?? '';
    const value = parseMark(raw, event);
    const points = value === null ? null : scoreEvent(event, raw, handTiming);
    return { event, raw, value, points, marginal: marginalGain(event, raw, handTiming) };
  });
  const scored = items.filter((i) => i.points !== null);
  const sum = (day) => scored.filter((i) => !day || i.event.day === day).reduce((s, i) => s + i.points, 0);
  const byPoints = [...scored].sort((x, y) => y.points - x.points);
  const bestGain = [...scored]
    .filter((i) => i.marginal)
    .sort((x, y) => y.marginal.gain - x.marginal.gain)[0] || null;
  return {
    division,
    items,
    total: sum(),
    day1: sum(1),
    day2: sum(2),
    completed: scored.length,
    totalEvents: items.length,
    average: scored.length ? Math.round(sum() / scored.length) : 0,
    strongest: byPoints[0] || null,
    weakest: byPoints.length > 1 ? byPoints[byPoints.length - 1] : null,
    bestGain,
  };
}

/** 將目標總分平均分給各項（餘數給前面幾項） */
export function evenSplit(divisionId, total) {
  const division = COMBINED_DIVISIONS[divisionId];
  const n = division.events.length;
  const safe = Math.max(0, Math.round(Number(total) || 0));
  const base = Math.floor(safe / n);
  const rem = safe - base * n;
  return Object.fromEntries(division.events.map((e, i) => [e.id, base + (i < rem ? 1 : 0)]));
}

/** 換算表（由高分到低分） */
export function buildConversionTable(divisionId, { min = 100, max = 1000, step = 50, handTiming = false } = {}) {
  const division = COMBINED_DIVISIONS[divisionId];
  if (!division) return [];
  const rows = [];
  for (let p = max; p >= min; p -= step) {
    rows.push({
      points: p,
      cells: division.events.map((e) => {
        const value = markForPoints(e, p, handTiming);
        return { eventId: e.id, value, display: formatMark(e, value, handTiming && e.type === 'track') };
      }),
    });
  }
  return rows;
}

/** CSV（含 BOM，Excel 直接開啟不亂碼） */
export function buildConversionCsv(divisionId, options = {}) {
  const division = COMBINED_DIVISIONS[divisionId];
  if (!division) return '';
  const hand = options.handTiming ? '（手計）' : '（電計）';
  const header = ['分數', ...division.events.map((e) => `${e.short} ${e.spec}${e.type === 'track' ? hand : ''}`)];
  const rows = buildConversionTable(divisionId, options).map((r) => [r.points, ...r.cells.map((c) => c.display)]);
  return `﻿${[header, ...rows].map((r) => r.join(',')).join('\n')}`;
}

/** LINE 戰報文字 */
export function formatCombinedForLine(evaluation, athleteName = '', handTiming = false) {
  if (!evaluation) return '';
  const { division, items, total, day1, day2 } = evaluation;
  const lines = [`【${athleteName ? `${athleteName}｜` : ''}${division.name}】${handTiming ? '（手計）' : ''}`];
  items.forEach((it, i) => {
    const hand = it.hand ?? handTiming; // 比賽中的每一項各自記計時方式
    const mark = it.status === 'nm' ? '沒成績' : it.status === 'dns' ? '沒出賽'
      : it.value === null ? '未填' : `${formatMark(it.event, it.value, hand && it.event.type === 'track')}${it.hand ? '（手計）' : ''}`;
    lines.push(`${i + 1}. ${it.event.short}：${mark} → ${it.points === null ? '—' : `${it.points} 分`}`);
  });
  lines.push('──────────', `第一天 ${day1} 分｜第二天 ${day2} 分`, `總分 ${total} 分`);
  return lines.join('\n');
}
