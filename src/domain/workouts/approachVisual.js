/**
 * 跳高、跳遠技術動作要畫的助跑小圖（純函式）。
 * 步數讀動作的 approachSteps（「5」「6–8」「全程」）；沒填就不畫。
 * 路線形狀是示意，距離數字只用選手存好的步點，沒存就不寫、不推估。
 */
import { EXERCISE_MAP } from '../../data/exerciseLibrary';
import { computeApproach } from '../../engine/highJumpApproach';
import { takeoffFootOf } from '../../engine/core/footPattern';

const CURVE_STEPS = 5;
const FULL = '全程';
const SCHEMATIC_HJ_STEPS = 9;
const m2 = (v) => `${Number(v).toFixed(2)}m`;
const positive = (v) => Number.isFinite(Number(v)) && Number(v) > 0;

/** 「6–8」畫 6 步、標 6–8 步；1–5 這類節奏練習不是助跑，不畫 */
export function parseApproachSteps(raw) {
  const text = String(raw ?? '').trim();
  if (text === FULL) return { full: true, count: null, label: FULL };
  const m = /^(\d{1,2})(?:\s*[–\-~～]\s*(\d{1,2}))?\s*步?$/.exec(text);
  if (!m) return null;
  const count = Number(m[1]);
  if (count < 3 || count > 24) return null;
  return { full: false, count, range: Boolean(m[2]), label: `${m[2] ? `${m[1]}–${m[2]}` : count} 步` };
}

/** 一份技術積木可能混著不同項目，動作庫的動作先看自己的 id */
export function eventOfItem(item, block) {
  const id = String(item?.exerciseId || '');
  if (id.startsWith('hj-')) return 'highJump';
  if (id.startsWith('lj-')) return 'longJump';
  if (id.startsWith('tj-')) return 'tripleJump';
  if (EXERCISE_MAP.get(id)?.pattern === 'drill') return null;
  return ['highJump', 'longJump', 'tripleJump'].includes(block?.discipline) ? block.discipline : null;
}

/** 最後一步是起跳腳，往回一步換一腳 */
const feetOf = (count, foot) => Array.from({ length: count }, (_, i) => {
  const takeoff = (count - 1 - i) % 2 === 0;
  if (!foot) return takeoff ? 'T' : 'S';
  return takeoff === (foot === 'left') ? 'L' : 'R';
});

function highJumpPath(count, curve = CURVE_STEPS) {
  const curveSteps = Math.min(count, Math.max(3, curve));
  const straightSteps = Math.min(8, count - curveSteps);
  const g = computeApproach({ curveSteps, stepCm: 180, angleDeg: 30, alongCm: 60, awayCm: 80, straightSteps, straightStepCm: 170 });
  return g.status === 'ok' ? { start: [g.startX, g.startY], points: g.contacts.map((c) => [c.x, c.y]), curveSteps, straightSteps } : null;
}

function highJumpNotes(mark) {
  if (!mark) return [];
  if (!mark.method) return [positive(mark.out) && `外 ${m2(mark.out)}`, positive(mark.back) && `後 ${m2(mark.back)}`].filter(Boolean);
  const from = (back) => m2(Math.hypot(Number(mark.out), Number(back)));
  return [
    mark.straightSteps > 0 && positive(mark.back) && `起跑離立柱 ${from(mark.back)}`,
    positive(mark.curveBack) && `入彎離立柱 ${from(mark.curveBack)}`,
  ].filter(Boolean);
}

export function approachVisualOf(item, block, athlete = null) {
  const event = eventOfItem(item, block);
  const steps = parseApproachSteps(item?.approachSteps);
  if (!event || !steps) return null;
  const foot = takeoffFootOf(athlete);
  const mark = block?.autoInjectTechMarks === false ? null : athlete?.specialtyMetrics?.techMarks?.[event] || null;
  const name = String(item?.name || '');

  if (event === 'highJump') {
    const straightOnly = /直線|剪式|摸高|節奏/.test(name) && !/弧/.test(name);
    const saved = steps.full && positive(mark?.steps) ? Number(mark.steps) : null;
    const count = steps.count || saved || SCHEMATIC_HJ_STEPS;
    const label = saved ? `${FULL} ${saved} 步` : steps.label;
    if (straightOnly) return { kind: 'runway', pit: false, drawn: steps.range ? count : null, count, feet: feetOf(count, foot), label, foot, notes: [] };
    const path = highJumpPath(count, saved && positive(mark.curveSteps) ? Number(mark.curveSteps) : undefined);
    if (!path) return null;
    return {
      kind: 'curve', label, foot, ...path, feet: feetOf(path.points.length, foot),
      notes: steps.full ? highJumpNotes(mark) : [],
      drawn: steps.range ? count : null,
      split: steps.full && !(saved && positive(mark.curveSteps)) ? '' : path.straightSteps ? `直線 ${path.straightSteps} 步、弧線 ${path.curveSteps} 步` : '只跑弧線',
      missing: steps.full && !saved,
    };
  }

  if (event === 'tripleJump' && !item.noJump) {
    const takeoff = foot ? (foot === 'left' ? 'L' : 'R') : 'T';
    const other = { L: 'R', R: 'L', T: 'S' }[takeoff];
    // 起跳腳踩板 → 同一腳落地 → 換腳落地 → 雙腳落坑；最後一步踩板，所以助跑最多畫 6 步
    return { kind: 'triple', label: steps.label, foot, count: steps.count, feet: feetOf(Math.min(steps.count || 4, 6), foot), landings: [takeoff, other, 'B'], notes: [], drawn: steps.count > 6 ? '最後 6' : null, missing: false };
  }

  // 跳遠步點頁固定是 18 步；沒存就不假設全程幾步，只畫最後幾步
  const saved = steps.full && positive(mark?.fullDistance) ? mark : null;
  const count = steps.count || (saved ? 18 : null);
  const drawn = count || 4;
  return {
    kind: 'runway', pit: true, drawn: steps.range ? count : null, count, feet: feetOf(drawn, foot), foot,
    label: saved ? `${FULL} 18 步` : steps.label,
    markAt: saved && positive(saved.markDistanceFromStart) ? Math.min(1, saved.markDistanceFromStart / saved.fullDistance) : null,
    notes: saved ? [`全長 ${m2(saved.fullDistance)}`, positive(saved.markDistanceFromStart) && `標記 ${m2(saved.markDistanceFromStart)}`].filter(Boolean) : [],
    missing: steps.full && !saved,
  };
}
