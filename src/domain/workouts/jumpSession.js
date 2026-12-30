/**
 * 跳高、跳遠、三級跳的開課表邏輯（純函式）。
 * 跳部課表仍是 type:'tech' 的積木，用 discipline 區分項目；動作多了這幾個欄位，舊資料沒有也能讀：
 *   restSec：每次（趟）休息秒數；approachSteps：助跑步數；noJump：只跑不跳，不算起跳次數
 *   bar：{ mode:'below', cm, rise } 比自己最佳低幾公分；{ mode:'fixed', cm, rise } 固定高度。rise 是每組升高幾公分
 */
import { cutCount } from '../../engine/core/fatigueReduction';
import { EXERCISE_MAP, addExercises, pick } from '../../data/exerciseLibrary';
import { formatSeconds } from '../../engine/core/runSteps';
import { eventOfItem } from './approachVisual';
import { isAsWritten } from './legacyDose';

export const JUMP_EVENTS = [
  { id: 'highJump', label: '跳高', pattern: 'highjump', steps: ['3', '5', '7', '9', '全程'] },
  { id: 'longJump', label: '跳遠', pattern: 'longjump', steps: ['4', '6', '8', '10', '12', '全程'] },
  { id: 'tripleJump', label: '三級跳', pattern: 'triplejump', steps: ['4', '6', '8', '10', '12', '全程'] },
];
export const REST_CHOICES = [60, 120, 180, 240, 300];
export const BAR_BELOW_CHOICES = [20, 15, 10, 5];

export const jumpEventOf = (block) => (block?.type === 'tech' && JUMP_EVENTS.find((e) => e.id === block.discipline)) || null;

const num = (v) => Number(v) || 0;
const flag = (item, key) => item?.[key] ?? EXERCISE_MAP.get(item?.exerciseId)?.[key];

/** 舊資料的單位有英文代號，也有中文 */
export const techUnit = (unit) => ({ reps: '趟', h: '欄' }[unit] || unit || '次');

/** 疲勞日減量：有兩組以上就減組，只有一組就減次數 */
export function techDose(item, reduced = false) {
  const sets = Math.max(1, num(item.sets));
  const reps = Math.max(1, num(item.reps));
  if (!reduced) return { sets, reps };
  return sets > 1 ? { sets: cutCount(sets), reps } : { sets, reps: cutCount(reps) };
}

export function techDoseText(item, reduced = false) {
  if (isAsWritten(item)) return '';
  const { sets, reps } = techDose(item, reduced);
  const each = `${reps} ${item.unit === 'm' ? '公尺' : techUnit(item.unit)}`;
  return sets > 1 ? `${sets} 組 × ${each}` : each;
}

export const techRestText = (item) => (num(item?.restSec) > 0 ? `每${techUnit(item.unit) === '趟' ? '趟' : '次'}休 ${formatSeconds(num(item.restSec))}` : '');

/** 會不會起跳：只跑步點、弧線跑、跑姿動作都不算 */
export const isJumpItem = (item, block) => Boolean(eventOfItem(item, block)) && !flag(item, 'noJump');

/** 整段起跳幾次 */
// 有一行照原文顯示就算不出總數，不寫一個不準的數字
export const takeoffsOf = (block, reduced = false) => ((block?.items || []).some(isAsWritten) ? [] : block?.items || [])
  .filter((it) => String(it.name || '').trim() && isJumpItem(it, block))
  .reduce((sum, it) => {
    const { sets, reps } = techDose(it, reduced);
    return sum + sets * reps;
  }, 0);

function heightMeters(raw) {
  const n = Number(String(raw || '').replace(/[^0-9.]/g, ''));
  const m = n > 10 ? n / 100 : n;
  return m >= 0.5 && m <= 2.6 ? Math.round(m * 100) / 100 : null;
}

/** 跳高最佳成績（公尺）；165、1.65、「1.65m」都讀得懂。先看選手資料的最佳成績清單，沒有才用註冊時填的 */
export function highJumpPbOf(athlete) {
  const marks = (athlete?.personalBests || []).filter((pb) => String(pb?.event || '').trim() === '跳高').map((pb) => heightMeters(pb.mark)).filter(Boolean);
  return marks.length ? Math.max(...marks) : heightMeters(athlete?.specialtyMetrics?.pbHighJump);
}

/** 桿高文字；沒有最佳成績就只寫「比最佳低幾公分」，不推估高度 */
export function barTextOf(item, athlete = null, reduced = false) {
  const bar = item?.bar;
  if (!bar || !(num(bar.cm) > 0)) return '';
  const { sets } = techDose(item, reduced);
  const rise = sets > 1 ? num(bar.rise) : 0;
  const up = rise > 0 ? `，每組升 ${rise} 公分` : '';
  const ladder = (startCm) => {
    if (!rise) return `${(startCm / 100).toFixed(2)} m`;
    if (sets > 5) return `${(startCm / 100).toFixed(2)} m${up}`;
    return `${Array.from({ length: sets }, (_, i) => ((startCm + rise * i) / 100).toFixed(2)).join('、')} m`;
  };
  if (bar.mode === 'fixed') return `桿高 ${ladder(num(bar.cm))}`;
  const pb = highJumpPbOf(athlete);
  if (!pb) return `桿子比自己最佳低 ${num(bar.cm)} 公分${up}`;
  return `桿高 ${ladder(Math.round(pb * 100) - num(bar.cm))}（最佳 ${pb.toFixed(2)} m）`;
}

/** 有填休息的動作照次數與休息算分鐘，其他每個動作抓 6 分鐘 */
export function techMinutes(block) {
  const total = (block?.items || []).reduce((sum, it) => {
    if (!(num(it.restSec) > 0) || it.unit === 'm') return sum + 6;
    // 「6 趟×6 欄」一趟才休一次，不是每過一欄就休
    const trips = it.unit === '欄' ? num(it.sets) : num(it.sets) * num(it.reps);
    return sum + (trips * (num(it.restSec) + 20)) / 60;
  }, 0);
  return Math.max(15, Math.round(total));
}

/** 一段課的範本。跳高、跳遠取自內建課表 h、l 系列，三級跳取自隊上 J16 與公開教材的助跑步數 */
export const JUMP_TEMPLATES = {
  highJump: [
    { id: 'curve', label: '節奏與弧線', note: '不過桿，練步點', picks: ['hj-rhythm:1x6', 'hj-curve:1x6', 'hj-transition:1x5', 'hj-curve5:1x5'] },
    { id: 'takeoff', label: '起跳', note: '放腳、摸高、弧線輕跳', picks: ['hj-plant:1x6', 'hj-touch:1x6', 'hj-pop:1x4'] },
    { id: 'short', label: '短助跑過桿', note: '5 步助跑', picks: ['hj-curve:1x4', 'hj-back:1x6', 'hj-short:1x8'] },
    { id: 'full', label: '全助跑過桿', note: '先跑步點再過桿', picks: ['hj-runby:1x4', 'hj-full:1x10'] },
  ],
  longJump: [
    { id: 'basic', label: '起跳與落地', note: '4 步助跑', picks: ['lj-drill:4x4', 'lj-four:1x8', 'lj-land:2x6'] },
    { id: 'short', label: '短助跑', note: '6–8 步助跑', picks: ['lj-drill:3x4', 'lj-short:1x8'] },
    { id: 'mid', label: '中助跑', note: '8–12 步助跑', picks: ['lj-cont:3x6', 'lj-mid:1x6', 'lj-land:2x6'] },
    { id: 'full', label: '全程助跑', note: '先跑步點再跳', picks: ['lj-run:1x3', 'lj-full:1x5'] },
  ],
  tripleJump: [
    { id: 'basic', label: '腳步與節奏', note: '原地和走動，不助跑', picks: ['tj-stand:1x6', 'tj-hopstep:1x6', 'tj-combo:1x6'] },
    { id: 'short', label: '短助跑', note: '4 步到 6 步助跑', picks: ['tj-hopstep:1x4', 'tj-four:1x5', 'tj-six:1x5'] },
    { id: 'full', label: '全程助跑', note: '先跑步點再跳', picks: ['tj-run:1x4', 'tj-full:1x4'] },
  ],
};

export const templateItems = (template) => addExercises([], template.picks.map(pick))[0].items;

export function createJumpBlock(discipline) {
  const event = JUMP_EVENTS.find((e) => e.id === discipline);
  return {
    id: `blk-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
    type: 'tech', title: event.label, fatigueRule: 'reduce', discipline, autoInjectTechMarks: true, items: [],
  };
}

/** 切換項目時，標題還是預設的就一起換 */
export function switchJumpEvent(block, discipline) {
  const label = (id) => JUMP_EVENTS.find((e) => e.id === id)?.label;
  const auto = !block.title || JUMP_EVENTS.some((e) => e.label === block.title);
  return { ...block, discipline, ...(auto ? { title: label(discipline) } : {}) };
}
