/**
 * 教練選「偏疲勞減量」時，選手實際會看到的內容。
 * 教練端的組數文字、動作清單、預定趟數、跑量估算都從這裡拿，兩端才會一樣（使用者 2026-12-30 決定以選手端為準）。
 * 減多少寫在 engine/core/fatigueReduction.js；選手端的畫面是 V2BlockCardList.jsx。
 */
import { cutCount, isCutWhenTired, isSkippedWhenTired, reduceRunBlock } from '../../engine/core/fatigueReduction';
import { isStepped, runText, setsOf } from '../../engine/core/runSteps';
import { techDose, techDoseText } from './jumpSession';
import { isAsWritten } from './legacyDose';
import { moveText } from './moves';
import { DOSE_UNIT } from './strengthLoad';
import { ownTiredVersion, tiredSourceOf } from './tiredVersion';
import { compileV2WorkoutPayload } from './workoutAdapter';
import { countedBlocks } from './workoutModel';

export const SKIPPED_TEXT = '今天先不做，改做輕的腳踝動作';
const MAX_LISTED = 4; // 超過這個數量只寫幾項，免得清單太長（起始值）

/** 一段課減量後的樣子；照原文顯示的動作和選手端一樣不改 */
export function tiredBlock(block) {
  if (!isCutWhenTired(block)) return block;
  if (block.type === 'run') return reduceRunBlock(block);
  const eachItem = (change) => ({ ...block, items: (block.items || []).map((it) => (isAsWritten(it) ? it : { ...it, ...change(it) })) });
  if (block.type === 'strength') return eachItem((it) => ({ sets: cutCount(it.sets) }));
  if (block.type === 'supp') return eachItem((it) => ({ sets: cutCount(Number(it.sets) || 1) }));
  if (block.type === 'tech') return eachItem((it) => techDose(it, true));
  return block; // 循環、增強式、活動動作：選手端沒有減量
}

/** 今天要做的段落：該略過的拿掉，該減的先減 */
export const tiredBlocks = (blocks = []) => blocks.filter((b) => !isSkippedWhenTired(b)).map(tiredBlock);

function itemText(block, it) {
  if (isAsWritten(it)) return it.name;
  if (block.type === 'strength') {
    const unit = it.measureMode === 'per_side' ? '/邊' : ` ${DOSE_UNIT[it.measureMode] || '下'}`;
    return `${it.name} ${it.sets}×${it.pyramidText || `${it.repsValue}${unit}`}`;
  }
  if (block.type === 'tech') return `${it.name} ${techDoseText(it)}`;
  if (block.type === 'circuit') return block.mode === 'timed' ? it.name : `${it.name} ${it.sets}×${it.repsText}`;
  if (block.type === 'plyo') return `${it.name} ${it.sets}×${it.value}${{ reps: ' 下', seconds: ' 秒' }[it.unit] || it.unit}`;
  return moveText(it);
}

const titleOf = (b) => String(b.title || '').replace(/（參考[^）]*）/g, '').trim();
const namedOf = (b) => (b.items || []).filter((it) => it.name);

/** 項目多的時候寫「9 項，2–3 組」；有照原文顯示的動作時，組數寫在動作裡，這裡只寫幾項 */
function shortDose(block, items) {
  if (block.type === 'circuit' && block.mode === 'timed') return `${items.length} 站，每站 ${block.workSec} 秒，做 ${block.rounds} 圈`;
  const sets = items.map((it) => Math.max(1, Number(it.sets) || 1));
  const [lo, hi] = [Math.min(...sets), Math.max(...sets)];
  return items.some(isAsWritten) ? `${items.length} 項` : `${items.length} 項，${lo === hi ? lo : `${lo}–${hi}`} 組`;
}

function blockText(b, own) {
  if (b.type === 'run') return own && b.compoundText ? `${titleOf(b)}：${b.compoundText}` : runText(b);
  const items = namedOf(b);
  if (!items.length) return titleOf(b);
  const timed = b.type === 'circuit' && b.mode === 'timed';
  return items.length > MAX_LISTED || timed || items.some(isAsWritten) ? `${titleOf(b)}（${shortDose(b, items)}）` : `${titleOf(b)}：${items.map((it) => itemText(b, it)).join('、')}`;
}

/** 整份只有一段標準間歇時，沿用課表原本的說明（例如「前接 20–30m 助跑」）；說明裡另外寫了趟數的不沿用 */
function singleRunText(workout, before, after) {
  const { sets = 1, reps = 1, unitDesc = '' } = workout.structure || {};
  const total = setsOf(after) * (Number(after.reps) || 1);
  if (total === 1 && setsOf(before) * (Number(before.reps) || 1) === 1) {
    return after === before ? runText(after) : `${runText(after)}（原 ${runText(before)}）`;
  }
  const same = Number(sets) === setsOf(before) && Number(reps) === Number(before.reps);
  if (!same || !unitDesc || /×/.test(unitDesc)) return runText(after);
  return setsOf(after) > 1 ? `${setsOf(after)} 組 × (${after.reps} × ${unitDesc})` : `${after.reps} × ${unitDesc}`;
}

/** 只有一段跑步才寫得出一個準的百分比 */
function labelOf(blocks) {
  const base = '偏疲勞自動減量';
  const [before] = blocks;
  if (blocks.length !== 1 || before.type !== 'run') return base;
  const after = tiredBlock(before);
  const count = (b) => setsOf(b) * (isStepped(b) ? 1 : Number(b.reps) || 1);
  if (count(before) > 1) return `${base} -${Math.round((1 - count(after) / count(before)) * 100)}%`;
  if (isStepped(before)) return base;
  return `${base} -25% ${before.unit === 'time' ? '時間' : '距離'}`;
}

const cache = new WeakMap();

/**
 * { changed, allSkipped, display, reductionLabel, segments }；沒有段落的課回傳 null。
 * segments 和課表原本的格式一樣，動作清單寫的是減量後的組數。
 */
export function tiredPlanOf(workout) {
  if (!workout) return null;
  if (!cache.has(workout)) cache.set(workout, buildPlan(workout));
  return cache.get(workout);
}

function buildPlan(workout) {
  const own = ownTiredVersion(workout); // 原本就寫好減量內容的課，已經減好
  const blocks = tiredSourceOf(workout).blocks || [];
  if (!blocks.length) return null;
  const allSkipped = blocks.every(isSkippedWhenTired);
  const fullText = (b) => JSON.stringify(b.type === 'run' ? runText(b) : namedOf(b).map((it) => itemText(b, it)));
  const changed = Boolean(own) || blocks.some((b) => isSkippedWhenTired(b) || fullText(b) !== fullText(tiredBlock(b)));
  if (!changed) return { changed, allSkipped, display: workout.structure?.standardText || '', reductionLabel: '這份不減量', segments: null };

  const counted = new Set(countedBlocks({ ...workout, blocks: own ? blocks.filter((b) => !isSkippedWhenTired(b)) : blocks }));
  const single = blocks.length === 1 && blocks[0].type === 'run' && !isStepped(blocks[0]) && !allSkipped;
  const display = single
    ? singleRunText(workout, blocks[0], tiredBlock(blocks[0]))
    : blocks.map((b, i) => {
      const text = isSkippedWhenTired(b) ? `${titleOf(b)}先不做` : blockText(tiredBlock(b), own);
      return `${i ? (counted.has(b) || (own && isSkippedWhenTired(b)) ? ' ＋ ' : '｜或 ') : ''}${text}`;
    }).join('');
  // 舊課表的一段對一個動作清單：只換清單，單位和強度照原本的
  const old = workout.schemaVersion !== 2 && workout.segments?.length === blocks.length ? workout.segments : [];
  const segments = blocks.flatMap((b, i) => {
    let segs = compileV2WorkoutPayload({ blocks: [tiredBlock(b)] }).segments;
    if (own) segs = [own.segments[i]];
    else if (old[i] && b.type !== 'run') segs = [{ ...old[i], exercises: segs[0].exercises }];
    return isSkippedWhenTired(b) ? segs.map((s) => ({ ...s, exercises: [b.skipText || SKIPPED_TEXT] })) : segs;
  });
  if (own) return { changed, allSkipped, display, reductionLabel: '偏疲勞減量，照這份課寫的做法', segments, structure: own.doing.structure };
  return { changed, allSkipped, display, reductionLabel: allSkipped ? `整份${SKIPPED_TEXT}` : labelOf(blocks), segments };
}
