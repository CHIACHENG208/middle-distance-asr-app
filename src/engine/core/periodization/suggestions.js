/**
 * 排課建議：換課、補課、移動、修正。全部用 evaluate 同一套評分，
 * 每個建議都附上要改的內容（changes），按一下就能套用。
 */
import { getWorkoutGroupIds } from '../../../data/defaultGroups';
import { itemsFromBlocks, nameOf, typeLabel } from './planReader';
import { normalizeWorkoutToV2 } from '../../../features/workouts/workoutAdapter';
import { EXERCISE_MAP } from '../../../data/exerciseLibrary';
import { JUMP_PROFILES, QUALITIES, SPRINT_PROFILES, qualityOf } from './periodRules';
import { contextOf, evaluate, hoursOfStart, menuFor, usable } from './weekPlanner';

const DAY = ['週一', '週二', '週三', '週四', '週五', '週六', '週日'];
export const whenOf = (s) => `${DAY[s.day]} ${s.start}`;
const family = (items) => items.map((o) => qualityOf(o.type) || o.type).join();
const keyOf = (items) => (items || []).map((o) => o.workoutId || o.key || o.name || o.type).join();
const labelOf = (items) => (items || []).map(typeLabel).filter((x, i, all) => all.indexOf(x) === i).join('＋') || '這堂';

const groupsFor = (profile) => (JUMP_PROFILES.has(profile) ? ['jumps'] : [SPRINT_PROFILES.has(profile) ? 'sprint' : 'distance']);
// 只有這些項目才看得到的技術課
const TECH_ONLY = [[/^lj-/, ['horizontal']], [/^tj-/, ['triple']], [/^hj-/, ['vertical']], [/^(three-step-hurdle|lead-trail)$/, ['h100', 'h400']]];

/** 課表庫裡適合這個項目與階段的課，換成和自動排課同一個單位 */
export function libraryItems(workouts = [], { profile, phase, basic = false }) {
  const groups = groupsFor(profile);
  return workouts.flatMap((w) => {
    const ids = getWorkoutGroupIds(w);
    if (!ids.some((g) => groups.includes(g))) return [];
    if (w.phases?.length && !w.phases.includes(phase)) return [];
    const blocks = normalizeWorkoutToV2(w).blocks;
    const exercises = blocks.flatMap((b) => (b.items || []).map((it) => it.exerciseId).filter(Boolean));
    if (exercises.some((id) => TECH_ONLY.some(([re, only]) => re.test(id) && !only.includes(profile)))) return [];
    if (basic && (w.isExtended || exercises.some((id) => (EXERCISE_MAP.get(id)?.level || 1) >= 2))) return [];
    const items = itemsFromBlocks(blocks, groups).map((o) => ({ ...o, quality: qualityOf(o.type), workoutId: w.id, name: w.name, code: w.code }));
    if (!items.length || items.some((o) => !o.quality)) return [];
    // 舊格式看不出動作的重訓課，份量與難度都算不準，初學時不推薦
    if (basic && !exercises.length && items.some((o) => ['strength', 'plyo'].includes(o.quality))) return [];
    return [items];
  });
}

const minutesOf = (items) => (items || []).reduce((a, o) => a + (o.minutes || 0), 0);
const fits = (items, slot) => minutesOf(items) <= usable(slot);

/** 已排的時段，加上設定要練但還沒排的時段 */
export function boardOf(read, chosen = [], { raceDay = null } = {}) {
  const slots = read.slots.map((s, i) => ({ ...s, filled: read.contents[i].length > 0, exists: true }));
  const contents = read.contents.slice();
  for (const c of chosen) {
    if (raceDay !== null && c.day >= raceDay) continue;
    const at = hoursOfStart(c.day, c.start);
    if (slots.some((s) => s.day === c.day && Math.abs(s.at - at) < 2)) continue;
    slots.push({ ...c, at, exists: false, filled: false });
    contents.push([]);
  }
  const order = slots.map((_, i) => i).sort((a, b) => slots[a].at - slots[b].at);
  return { slots: order.map((i) => slots[i]), contents: order.map((i) => contents[i]) };
}

const candidatesFor = (slot, env) => [...menuFor(slot, env), ...(env.library || []).filter((items) => fits(items, slot))];
const gapsOf = (target, got) => Object.fromEntries(Object.keys(target).map((q) => [q, (target[q] || 0) - (got[q] || 0)]));

/** 為什麼建議這個：補了哪個缺口 */
export function reasonOf(items, target, got) {
  const gaps = gapsOf(target, got);
  const parts = [...new Set(items.map((o) => qualityOf(o.type)))].filter((q) => gaps[q] > 0.2).map((q) => `${QUALITIES[q].label}還差${amount(gaps[q])}`);
  return parts.join('、') || '和前後的課間隔足夠';
}
/** 份數換成教練看得懂的「堂」，取到半堂 */
export const amount = (n) => {
  const half = Math.max(0.5, Math.round(Math.abs(n) * 2) / 2);
  return half === 0.5 ? '半堂' : half % 1 ? ` ${Math.floor(half)} 堂半` : ` ${half} 堂`;
};

function rankFor(index, { contents, slots, env }) {
  const context = contextOf(env);
  const without = contents.map((c, i) => (i === index ? [] : c));
  const base = evaluate(without, slots, env.target, context);
  const current = keyOf(contents[index]);
  const ranked = candidatesFor(slots[index], env)
    .filter((items) => keyOf(items) !== current)
    .map((items) => {
      const r = evaluate(contents.map((c, i) => (i === index ? items : c)), slots, env.target, context);
      return { items, gain: r.score - base.score, issues: r.issues.length - base.issues.length, key: r.key };
    })
    .filter((r) => r.issues <= 0 && r.key <= Math.max(env.keyCap, base.key) && r.gain > 0)
    .sort((a, b) => b.gain - a.gain)
    .map((r) => ({ ...r, why: reasonOf(r.items, env.target, base.got), workoutId: r.items[0].workoutId || null }));
  return ranked;
}

/** 這個時段可以換成什麼：系統算的（方向不同）和課表庫現有的（同一份只出現一次） */
export function swapOptions(index, state, count = 3) {
  const ranked = rankFor(index, state);
  const system = [];
  const library = [];
  for (const r of ranked) {
    if (r.workoutId) {
      if (library.length < count && library.filter((o) => family(o.items) === family(r.items)).length < 2) library.push(r);
    } else if (system.length < count && !system.some((o) => family(o.items) === family(r.items))) system.push(r);
  }
  const pack = (r) => ({ ...r, changes: [{ i: index, items: r.items }] });
  return { system: system.map(pack), library: library.map(pack) };
}

/** 接下來排哪一堂最好：看空著的時段，挑缺最多又不衝突的 */
export function nextSteps(state, count = 3) {
  const { slots, contents, env } = state;
  const got = evaluate(contents, slots, env.target, contextOf(env)).got;
  const missing = Object.values(gapsOf(env.target, got)).some((v) => v > 0.3);
  if (!missing) return [];
  const all = slots.flatMap((s, i) => (contents[i].length || s.hasCoachText ? [] : rankFor(i, state).slice(0, 12).map((r) => ({ ...r, i, slot: s }))))
    .filter((r) => r.items.some((o) => (env.target[qualityOf(o.type)] || 0) - (got[qualityOf(o.type)] || 0) > 0.3))
    .sort((a, b) => b.gain - a.gain);
  const out = [];
  for (const r of all) {
    if (out.length >= count) break;
    if (out.some((o) => o.i === r.i || family(o.items) === family(r.items))) continue;
    out.push({ ...r, changes: [{ i: r.i, items: r.items }] });
  }
  return out;
}

/** 這堂移到別的時段（有課就對調）會怎樣 */
export function moveOptions(index, { contents, slots, env }) {
  const context = contextOf(env);
  const before = evaluate(contents, slots, env.target, context).issues.length;
  return slots.flatMap((s, j) => {
    if (j === index || (s.hasCoachText && !contents[j].length)) return [];
    const next = contents.slice();
    next[index] = contents[j];
    next[j] = contents[index];
    const tooLong = !fits(next[j], s) || !fits(next[index], slots[index]);
    const r = evaluate(next, slots, env.target, context);
    return [{ j, slot: s, withLabel: contents[j].length ? labelOf(contents[j]) : '', tooLong, ok: !tooLong && r.issues.length <= before, better: r.issues.length < before, score: r.score, changes: [{ i: index, from: j }, { i: j, from: index }] }];
  });
}

/** 找一個最小的改動解決指定的問題：先換時間，再換內容，最後才拿掉；找不到就回 null */
export function fixFor(problem, { contents, slots, env }) {
  const context = contextOf(env);
  const now = evaluate(contents, slots, env.target, context);
  const gap = (r) => Math.abs((env.target[problem.q] || 0) - (r.got[problem.q] || 0));
  const solved = {
    gap: (r) => r.issues.length < now.issues.length,
    key: (r) => r.key < now.key && r.issues.length <= now.issues.length,
    rest: (r) => r.days < now.days && r.issues.length <= now.issues.length,
    amount: (r) => gap(r) < gap(now) - 0.25 && r.issues.length <= now.issues.length && r.key <= Math.max(env.keyCap, now.key),
  }[problem.kind];
  if (!solved) return null;
  let best = null;
  const attempt = (next, changes, prefer, text) => {
    const r = evaluate(next, slots, env.target, context);
    if (!solved(r)) return;
    const score = r.score + prefer;
    if (!best || score > best.score) best = { score, changes, text: text() };
  };
  const set = (pairs) => {
    const next = contents.slice();
    for (const [i, v] of pairs) next[i] = v;
    return next;
  };
  const involved = problem.slots?.length ? new Set(problem.slots) : null;
  const here = slots.map((_, i) => i).filter((i) => contents[i].length);

  for (const i of here) {
    if (involved && !involved.has(i)) continue;
    // 先試著只換時間，內容不動
    slots.forEach((s, j) => {
      if (j === i || (contents[j].length && j < i && (!involved || involved.has(j))) || (s.hasCoachText && !contents[j].length)) return;
      if (!fits(contents[i], s) || !fits(contents[j], slots[i])) return;
      attempt(set([[i, contents[j]], [j, contents[i]]]), [{ i, from: j }, { i: j, from: i }], 1000, () =>
        contents[j].length ? `${whenOf(slots[i])}「${labelOf(contents[i])}」和 ${whenOf(s)}「${labelOf(contents[j])}」對調` : `「${labelOf(contents[i])}」從 ${whenOf(slots[i])} 移到 ${whenOf(s)}`);
    });
    if (problem.kind !== 'rest') for (const items of candidatesFor(slots[i], env)) attempt(set([[i, items]]), [{ i, items }], 0, () => `${whenOf(slots[i])} 改成「${labelOf(items)}」：${nameOfAll(items)}`);
    attempt(set([[i, []]]), [{ i, items: null }], -1000, () => `拿掉 ${whenOf(slots[i])} 的「${labelOf(contents[i])}」`);
  }
  if (problem.kind === 'amount') {
    slots.forEach((s, i) => {
      if (contents[i].length || s.hasCoachText) return;
      for (const items of candidatesFor(s, env)) attempt(set([[i, items]]), [{ i, items }], 6, () => `${whenOf(s)} 加一堂「${labelOf(items)}」：${nameOfAll(items)}`);
    });
  }
  return best && { changes: best.changes, text: best.text };
}
export const nameOfAll = (items) => [...new Set(items.map(nameOf))].join('＋');
export const titleOfItems = labelOf;

/** 國一、國二占一半以上時，重訓先用初學動作 */
export function isBasicLevel(setting, athletes = []) {
  if (setting === 'basic') return true;
  if (setting === 'trained') return false;
  const young = athletes.filter((a) => ['國一', '國二'].includes(a.grade)).length;
  return athletes.length > 0 && young * 2 >= athletes.length;
}
