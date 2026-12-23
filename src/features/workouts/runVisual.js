/**
 * 跑步區塊要畫哪一種圖（純函式，只整理資料，不改課表）。
 * - bars：節奏條。一趟一塊，高低是相對快慢、寬窄是相對長短，都不照比例，只求一眼分得出來。
 * - route：長跑路線條，從頭到尾不停的跑。
 * - speed：短跑速度曲線。
 * 回傳 null 就不畫：只有文字的舊複合課、已有自己圖的 In-and-Out 與標誌物。
 */
import { isInOutMode, isStepped, setsOf, stepsOf } from '../../engine/core/runSteps';
import { isPbMode } from '../../engine/core/pbIntensity';
import { viewRunStep } from '../../engine/core/sessionInsight';

const ONE_ROW = 14; // 全部趟數在這以內就排成一列
const ROW_REPS = 10;
const MAX_ROWS = 4;
const TALK_MIN_SEC = 120; // 太短的趟喘不喘還看不出來，不用講話判斷
const LONG_SEC = 300;

export const LEVELS = {
  easy: { label: '輕鬆', talk: '可以一直聊天' },
  steady: { label: '穩定', talk: '只能講短句' },
  hard: { label: '快', talk: '講不出話' },
};
/** 圖上的高度（0–1）：先看輕鬆、穩定、快哪一區，同一區裡再比相對快慢 */
const ZONE = { easy: [0.2, 0.32], steady: [0.48, 0.64], hard: [0.76, 1] };
export const zoneHeight = (level, relative = 1) => ZONE[level][0] + (ZONE[level][1] - ZONE[level][0]) * Math.max(0, Math.min(1, relative));

const LEVEL_OF = { easy: 'easy', threshold: 'steady', tempo: 'steady', strides: 'steady' };
// 短跑的節奏跑（例如 200m PB 的 65%）雖然比有氧快，對短跑選手是輕鬆帶節奏，不標成「快」
const isSprintTempo = (s) => isPbMode(s.mode) && s.unit === 'dist' && s.distanceM <= 400 && s.highPct < 75;
const RANK = { easy: 0, steady: 1, hard: 2 };

/** 圖上用的短標籤：90 秒寫 1:30 */
export function shortSize(s) {
  if (s.unit !== 'time') return `${s.distanceM}m`;
  const sec = Math.round(s.durationSec);
  if (sec < 60) return `${sec}秒`;
  return sec % 60 ? `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}` : `${sec / 60}分`;
}

function describe(step, athlete) {
  const view = viewRunStep(step, athlete);
  const float = step.kind === 'float';
  return {
    step,
    float,
    type: view?.type || null,
    speed: view?.speed || 0,
    sec: view?.workSec || (step.unit === 'time' ? step.durationSec : step.distanceM / 4.5),
    level: float ? 'easy' : isSprintTempo(step) ? 'steady' : view ? LEVEL_OF[view.type] || 'hard' : 'hard',
    size: shortSize(step),
  };
}

const chunk = (list, n) => Array.from({ length: Math.ceil(list.length / n) }, (_, i) => list.slice(i * n, i * n + n));

function barsOf(block, views) {
  const sets = setsOf(block);
  const speeds = views.map((v) => v.speed).filter((v) => v > 0);
  const top = Math.max(...speeds, 0);
  const span = Math.max(top - Math.min(...speeds, top), top * 0.35);
  const one = views.flatMap((v, group) =>
    Array.from({ length: v.step.reps }, () => ({
      group,
      level: v.level,
      float: v.float,
      height: v.speed > 0 ? Math.round(40 - ((top - v.speed) / span) * 26) : 40,
      weight: Math.sqrt(v.sec),
      rest: v.step.restSec,
      restWeight: v.step.restSec > 0 ? Math.min(Math.sqrt(v.step.restSec) * 0.6, Math.sqrt(v.sec)) : 0,
      restFloat: v.step.restFloat,
    }))
  );
  const endSet = (bars, gap) => bars.map((b, i) => (i === bars.length - 1 ? { ...b, restWeight: 0, setGap: gap } : b));
  const total = one.length * sets;
  if (total <= ONE_ROW) {
    return { rows: [Array.from({ length: sets }, (_, k) => endSet(one, k < sets - 1)).flat()], perSet: false, repeat: 1 };
  }
  if (sets > 1 && one.length <= ONE_ROW && sets <= MAX_ROWS) {
    return { rows: Array.from({ length: sets }, () => endSet(one, false)), perSet: true, repeat: 1 };
  }
  const rows = chunk(endSet(one, false), one.length <= ONE_ROW ? ONE_ROW : ROW_REPS);
  return { rows: rows.slice(0, MAX_ROWS), perSet: false, repeat: sets, hidden: rows.slice(MAX_ROWS).flat().length };
}

/** 整段合計，寫在圖的上方：趟數、跑的總量（浮動慢跑也算）；公尺和時間混用時只寫趟數 */
function totalOf(steps, sets) {
  const reps = sets * steps.reduce((sum, s) => sum + (s.kind === 'float' ? 0 : s.reps), 0);
  const byTime = steps.every((s) => s.unit === 'time');
  if (!byTime && steps.some((s) => s.unit === 'time')) return { reps, amount: '' };
  const sum = sets * steps.reduce((n, s) => n + s.reps * (byTime ? s.durationSec : s.distanceM), 0);
  if (byTime) return { reps, amount: sum < 180 ? `${Math.round(sum)} 秒` : `${Math.round((sum / 60) * 10) / 10} 分鐘` };
  return { reps, amount: sum >= 1000 ? `${Math.round(sum / 100) / 10} km` : `${sum} m` };
}

/** 夠長的趟裡最吃力的一段，換成「能不能講話」 */
function talkOf(views) {
  const long = views.filter((v) => !v.float && v.type && v.type !== 'strides' && v.type !== 'tempo' && v.sec >= TALK_MIN_SEC);
  if (!long.length) return null;
  return long.reduce((a, b) => (RANK[b.level] > RANK[a.level] ? b : a)).level;
}

export function runVisualOf(block, athlete = null) {
  if (block?.type !== 'run' || isInOutMode(block) || block.markerSetup?.enabled) return null;
  const steps = stepsOf(block);
  if (!steps.length) return null;
  const views = steps.map((s) => describe(s, athlete));
  const talk = talkOf(views);
  const sets = setsOf(block);
  const [only] = views;
  const total = totalOf(steps, sets);
  const plain = !only.step.load && !only.step.hill;

  if (!isStepped(block) && plain && only.step.unit === 'dist' && only.step.distanceM <= 80 && ['acceleration', 'max_velocity'].includes(only.type)) {
    return { kind: 'speed', fly: only.step.fly, size: only.size, reps: only.step.reps, sets, total, talk: null };
  }

  const nonstop = sets === 1 && steps.every((s, i) => s.reps === 1 && (i === steps.length - 1 || s.restSec === 0));
  if (nonstop && views.reduce((sum, v) => sum + v.sec, 0) >= LONG_SEC) {
    return { kind: 'route', parts: views.map((v) => ({ level: v.level, size: v.size, weight: v.sec })), total, talk };
  }

  if (sets * steps.reduce((sum, s) => sum + s.reps, 0) < 2) return talk ? { kind: 'talk', talk } : null;
  const groups = views.map((v) => ({ label: `${v.step.reps > 1 ? `${v.step.reps}×` : ''}${v.size}` }));
  const bars = barsOf(block, views);
  return { kind: 'bars', groups, total, ...bars, varied: new Set(bars.rows.flat().map((b) => b.height)).size > 1, talk };
}
