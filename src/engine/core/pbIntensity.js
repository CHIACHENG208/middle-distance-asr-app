/**
 * 以個人最佳成績（PB）的百分比設定跑步強度。
 * 百分比指速度：目標秒數 = PB 換算到單趟距離的秒數 ÷ 百分比。
 * 例：800m PB 2:20，90% 跑 400m = 70 秒 ÷ 0.9 = 77.8 秒。
 * 沒有該項 PB 就不給目標，不用其他距離推估。
 */
import { formatAthleticMark, normalizeEventKey, parseAthleticMark } from '../seasonEngine';

const PREFIX = 'PB_';
export const MAIN_PB_MODE = 'PB_MAIN';
export const PB_DISTANCES = [100, 200, 400, 800, 1500, 3000, 5000];
export const PB_DEFAULT_RANGE = { lowPct: 85, highPct: 90 };

export const PB_MODE_OPTIONS = [
  { id: MAIN_PB_MODE, label: '% 各自主項 PB' },
  ...PB_DISTANCES.map((d) => ({ id: `${PREFIX}${d}m`, label: `% ${d}m PB` })),
];

// 合理的平均速度範圍；擋掉把 4:50 填成 4.50 這類格式錯誤
const MIN_SPEED = 2;
const MAX_SPEED = 12.5;
// 選手資料裡短跑組另有「參考成績」欄位，PB 清單沒有該項時才使用
const REFERENCE_FIELDS = { '100m': 'pb100', '200m': 'pb200', '400m': 'pb400' };

export const isPbMode = (mode) => String(mode || '').startsWith(PREFIX);

/** 把「各自主項」換成該選手的項目；不是平地徑賽時回傳 null */
function eventOf(mode, athlete) {
  const raw = mode === MAIN_PB_MODE ? normalizeEventKey(athlete?.mainEvent) : String(mode).slice(PREFIX.length);
  const match = /^(\d+)m$/i.exec(raw || '');
  return match ? { event: `${match[1]}m`, distanceM: Number(match[1]) } : null;
}

/** 「主項」換成實際項目，讓傷痛規則能判斷是不是短距離衝刺 */
export function resolvePbMode(mode, athlete) {
  if (mode !== MAIN_PB_MODE) return mode;
  const target = eventOf(mode, athlete);
  return target ? `${PREFIX}${target.event}` : mode;
}

/** 90% 以上的 100m／200m PB 視為高速衝刺 */
export function isSprintPbSegment(segment) {
  const target = isPbMode(segment?.mode) ? eventOf(segment.mode, null) : null;
  return Boolean(target) && target.distanceM <= 200 && Number(segment.highPct ?? segment.lowPct) >= 0.9;
}

/** 課表文字用的單位，例如「% 1500m PB」；非 PB 模式維持原樣 */
export function intensityUnit(mode, athlete = null) {
  if (!isPbMode(mode)) return `% ${mode}`;
  const target = eventOf(mode, athlete);
  return target ? `% ${target.event} PB` : '% 主項 PB';
}

/**
 * 找出選手的 PB 平均速度。
 * @returns {{ v: number|null, event?: string, markText?: string, reason?: string }}
 */
export function resolvePbSpeed(mode, athlete) {
  const target = eventOf(mode, athlete);
  if (!target) return { v: null, reason: '主項不是平地徑賽，請改選距離' };
  const { event, distanceM } = target;

  const listed = (Array.isArray(athlete?.personalBests) ? athlete.personalBests : [])
    .filter((pb) => normalizeEventKey(pb?.event).toLowerCase() === event)
    .map((pb) => pb.mark);
  const reference = athlete?.specialtyMetrics?.[REFERENCE_FIELDS[event]];
  const marks = (listed.length > 0 ? listed : [reference]).filter((m) => m && String(m).trim() !== '-');
  if (marks.length === 0) return { v: null, event, reason: `缺 ${event} PB` };

  const speeds = marks
    .map((mark) => ({ mark, sec: parseAthleticMark(mark, event) }))
    .filter(({ sec }) => sec > 0 && distanceM / sec >= MIN_SPEED && distanceM / sec <= MAX_SPEED)
    .sort((a, b) => a.sec - b.sec);
  if (speeds.length === 0) return { v: null, event, reason: `${event} PB「${marks[0]}」格式有誤，例：4:50` };
  return { v: distanceM / speeds[0].sec, event, markText: formatAthleticMark(speeds[0].sec, event) };
}

/** 單趟不是 200m／400m／1000m，或缺 PB 時，週課表要另外列出單趟目標（或缺少的原因） */
export function needsRepTarget(seg) {
  if (!seg || seg.unitType !== 'dist' || seg.sprintView) return false;
  if (isPbMode(seg.mode) && seg.isPendingBaseline) return true;
  return !seg.isPendingBaseline && ![200, 400, 1000].includes(Number(seg.unitVal));
}
