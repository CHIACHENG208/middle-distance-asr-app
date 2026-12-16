/**
 * 整週一起排：同一個評分函式用來產生初版、檢查教練的課表、給後續建議。
 * 時間一律用「從週一零點起算的小時」，上一週為負數，所以跨週的間隔也會算到。
 */
import { LIMITS, QUALITIES, REFERENCE_WEEKS, SPRINT_PROFILES, phaseBonus, qualityOf } from './periodRules';
import { weightsOf, sumOf } from './periodSettings';
import { optionsFor } from './sessionFactory';

const SPEED = new Set(['speed', 'spEnd']);
const SUPPORT = new Set(['strength', 'plyo', 'tech', 'easy']);
const TECH_HARD = /lj-(full|mid|short)|hj-(full|short)/;
const JUMP_TECH = /^(lj|hj)-/;

export const hoursOfStart = (day, start) => day * 24 + Number(start.slice(0, 2)) + Number(start.slice(3, 5)) / 60;
const usable = (slot) => Math.max(0, slot.lenMin - LIMITS.warmupMin - LIMITS.cooldownMin);

/** 接近全程助跑的跳遠、跳高衝擊大，和高強度課一樣看待 */
export const isHardTech = (o) => o.type === 'tech' && (o.blocks || []).some((b) => (b.items || []).some((it) => TECH_HARD.test(it.exerciseId || '')));
const isJumpTech = (o) => o.type === 'tech' && (o.blocks || []).some((b) => (b.items || []).some((it) => JUMP_TECH.test(it.exerciseId || '')));
const isHardRun = (o) => o.hard ?? Boolean(QUALITIES[qualityOf(o.type)]?.hard);
export const isKey = (o) => (isHardRun(o) || isHardTech(o)) && o.dose >= LIMITS.keyDose;

/** 本週目標份數：參考週總量 × 比重 × 週次起伏 × 可用時段，加上上週沒排到的部分 */
export function weekTarget({ profile, phase, weekInPhase = 1, weeksToMeet = null, afterMeet = false, exam = false, weights = null, settings = null, slots, history = {} }) {
  const share = weights || weightsOf(settings, profile, phase);
  const total = Object.values(REFERENCE_WEEKS[profile][phase]).reduce((a, b) => a + b, 0);
  const taper = LIMITS.taper[SPRINT_PROFILES.has(profile) ? 'sprint' : 'distance'][weeksToMeet];
  const cycle = LIMITS.wave[(weekInPhase - 1) % LIMITS.wave.length];
  let wave = taper ?? cycle;
  if (afterMeet) wave = Math.min(wave, LIMITS.afterMeet);
  if (exam) wave = Math.min(wave, LIMITS.exam);
  if (history.hold) wave = Math.min(wave, 0.9); // 上週完成率低或比預期吃力，先不加量
  const capacity = slots.reduce((sum, s) => sum + usable(s), 0) / 30;
  // 有上課紀錄時，以平均量為準，一週最多多一成
  const base = history.avgDose ? Math.min(total, history.avgDose * LIMITS.weeklyRise) : total;
  const doses = Math.min(base * wave, capacity);
  const cut = LIMITS.taperShare[weeksToMeet] || {};
  const carry = taper || afterMeet || exam ? {} : history.carry || {};
  const sum = sumOf(share) || 1;
  const target = {};
  for (const [q, pct] of Object.entries(share)) {
    const value = (pct / sum) * doses * (cut[q] ?? 1) + Math.min(LIMITS.carryMax, carry[q] || 0);
    if (value > 0) target[q] = value;
  }
  return { target, doses, wave, light: wave < 0.8, share };
}

/** 沒排到的份數留給下週；多排的不倒扣 */
export const carryOf = (target, got) =>
  Object.fromEntries(Object.entries(target).map(([q, t]) => [q, Math.round(Math.max(0, t - (got[q] || 0)) * 100) / 100]).filter(([, v]) => v > 0.1));

/** 前一堂做完要隔多久。回傳需要的小時數，不衝突回 0 */
function neededGap(a, b) {
  const qa = qualityOf(a.type);
  const qb = qualityOf(b.type);
  const hardA = isHardRun(a) && a.dose >= 0.4;
  const hardB = isHardRun(b) && b.dose >= 0.4;
  if (hardA && hardB) return a.hours;
  if (qa === 'strength' || qa === 'plyo') return a.dose >= 0.5 && (SPEED.has(qb) || qb === qa || (qa === 'plyo' && isHardTech(b))) ? a.hours : 0;
  if (isJumpTech(a) && isJumpTech(b)) return 48; // 起跳技術課隔天不重複
  if (isHardTech(a)) return isHardTech(b) || qb === 'plyo' ? 48 : SPEED.has(qb) ? 24 : 0;
  if (hardA && isHardTech(b)) return 24;
  return 0;
}

/** plan[i]：第 i 個時段的內容。fixed：上一週的課（時間為負），只用來算間隔 */
export function evaluate(plan, slots, target, { keyCap = LIMITS.keyCapDefault, bonus = {}, recent = null, light = false, fixed = [], raceAt = null, fill = 1 } = {}) {
  const got = {};
  const placed = [...fixed];
  let bonusSum = 0;
  let repeats = 0;
  let hasHard = false;
  const keys = new Map();
  const perDay = new Map();
  const keySlots = new Set();
  slots.forEach((s, i) => {
    const items = plan[i] || [];
    let minutes = 0;
    for (const o of items) {
      const q = qualityOf(o.type);
      if (q) got[q] = (got[q] || 0) + o.dose;
      placed.push({ o, at: s.at, i });
      bonusSum += (bonus[o.type] || 0) * Math.min(1, o.dose);
      if (o.key && recent?.has(o.key)) repeats += 1;
      if (o.key && q !== 'easy') keys.set(o.key, (keys.get(o.key) || 0) + 1);
      if (isHardRun(o)) hasHard = true;
      if (isKey(o)) keySlots.add(i);
      minutes += o.minutes;
    }
    perDay.set(s.day, (perDay.get(s.day) || 0) + minutes);
  });

  const sum = Object.values(target).reduce((a, b) => a + b, 0) || 1;
  let need = 0;
  for (const q of new Set([...Object.keys(target), ...Object.keys(got)])) {
    const diff = (target[q] || 0) - (got[q] || 0);
    need += diff > 0 ? diff : -diff * 0.7;
  }

  const issues = [];
  placed.sort((x, y) => x.at - y.at);
  for (let a = 0; a < placed.length; a += 1) {
    for (let b = a + 1; b < placed.length; b += 1) {
      const gap = placed[b].at - placed[a].at;
      if (gap > 96) break;
      if (placed[b].i === undefined || gap === 0) continue;
      const hours = neededGap(placed[a].o, placed[b].o);
      if (gap < hours) issues.push({ from: placed[a], to: placed[b], gap, need: hours });
    }
  }

  if (raceAt !== null) {
    for (const p of placed) {
      const q = qualityOf(p.o.type);
      if (p.i === undefined || p.at >= raceAt || p.o.dose < 0.3) continue;
      const clear = SPEED.has(q) ? LIMITS.raceClear.speed : isHardRun(p.o) || isHardTech(p.o) || q === 'strength' || q === 'plyo' ? LIMITS.raceClear.other : 0;
      if (raceAt - p.at < clear) issues.push({ from: p, to: { race: true, at: raceAt }, gap: raceAt - p.at, need: clear });
    }
  }

  const key = keySlots.size;
  const used = [...perDay.values()].filter((m) => m > 0).length;
  const mins = [...perDay.values()];
  const avg = mins.reduce((a, b) => a + b, 0) / (mins.length || 1) || 1;
  const spread = mins.reduce((a, m) => a + Math.abs(m - avg), 0) / (mins.length || 1) / avg;
  const dup = [...keys.values()].reduce((a, n) => a + n - 1, 0);
  const penalty =
    issues.length * 25 + Math.max(0, key - keyCap) * 25 + Math.max(0, key - LIMITS.keySoft) * 4 +
    (light && !hasHard ? 15 : 0) + spread * 14 - bonusSum + Math.max(0, used - (7 - LIMITS.restDays)) * 20 + repeats * 3 + dup * 4 +
    (perDay.size - used) * 6 * fill; // 教練選了要練的日子，盡量都用到
  return { score: 100 - (need / sum) * 60 - penalty, got, issues, key, days: used, need };
}

/** 這個時段可以排的內容：單一課，或「主課＋輔助」 */
export function menuFor(slot, env) {
  const maxMin = usable(slot);
  const types = Object.keys(env.target).flatMap((q) => QUALITIES[q].types).filter((x) => !['strength_heavy', 'circuit', 'intensive_tempo'].includes(x));
  const singles = types.flatMap((type) => optionsFor(type, { profile: env.profile, phase: env.phase, weekInPhase: env.weekInPhase, frac: env.frac, maxMin }));
  const out = singles.map((o) => [o]);
  const distance = !SPRINT_PROFILES.has(env.profile);
  for (const a of singles) {
    if (a.quality === 'strength') continue;
    for (const b of singles) {
      // 中長跑的短衝刺是輔助，可接在輕鬆跑後面（Haugen 2021）
      const follow = SUPPORT.has(b.quality) || (distance && a.quality === 'easy' && b.quality === 'speed');
      if (!follow || a.quality === b.quality || a.minutes + b.minutes > maxMin) continue;
      if (a.quality === 'plyo' && b.quality !== 'strength' && b.quality !== 'easy') continue; // 技術、速度要在跳躍前面
      if (a.quality === 'easy' && ['plyo', 'tech'].includes(b.quality)) continue;
      out.push([a, b]);
    }
  }
  return out;
}

/** 初版：教練排好的時段不動，其餘用集束搜尋找整週最高分 */
export function draftWeek({ slots, env, locked = {}, beam = 70 }) {
  const context = contextOf(env);
  const start = slots.map((_, i) => locked[i] || null);
  const baseIssues = evaluate(start, slots, env.target, context).issues.length;
  let states = [{ plan: start, score: 0 }];
  const menus = new Map();
  const menu = (s) => {
    if (!menus.has(s.lenMin)) menus.set(s.lenMin, [null, ...menuFor(s, env)]);
    return menus.get(s.lenMin);
  };
  slots.forEach((slot, i) => {
    if (locked[i]) return;
    const next = [];
    for (const st of states) {
      for (const item of menu(slot)) {
        const plan = st.plan.slice();
        plan[i] = item;
        const r = evaluate(plan, slots, env.target, context);
        if (r.issues.length > baseIssues || r.key > Math.max(env.keyCap, 0)) {
          if (item) continue;
        }
        next.push({ plan, score: r.score });
      }
    }
    next.sort((a, b) => b.score - a.score);
    states = next.slice(0, beam);
  });
  return improve(states[0].plan, { slots, env, context, locked, menu, baseIssues });
}

/** 集束搜尋由週一往後排，容易前重後輕；再用交換、拆開、換內容反覆調整到不能更好 */
function improve(plan, { slots, env, context, locked, menu, baseIssues }) {
  const free = slots.map((_, i) => i).filter((i) => !locked[i]);
  const fits = (items, s) => !items || items.reduce((a, o) => a + o.minutes, 0) <= usable(s);
  const score = (p) => {
    const r = evaluate(p, slots, env.target, context);
    return r.issues.length > baseIssues || r.key > env.keyCap ? r.score - 200 : r.score;
  };
  let best = plan;
  let top = score(plan);
  const attempt = (changes) => {
    const next = best.slice();
    for (const [i, items] of changes) {
      if (!fits(items, slots[i])) return false;
      next[i] = items?.length ? items : null;
    }
    const s = score(next);
    if (s <= top + 0.01) return false;
    best = next;
    top = s;
    return true;
  };
  for (let round = 0; round < 6; round += 1) {
    let moved = false;
    for (const i of free) {
      for (const j of free) {
        if (i === j) continue;
        if (i < j && attempt([[i, best[j]], [j, best[i]]])) moved = true;
        if (best[i]?.length === 2 && !best[j]) {
          const [a, b] = best[i];
          if (attempt([[i, [a]], [j, [b]]]) || attempt([[i, [b]], [j, [a]]])) moved = true;
        }
      }
    }
    for (const i of free) for (const item of menu(slots[i])) if (attempt([[i, item]])) moved = true;
    if (!moved) break;
  }
  return { plan: best, ...evaluate(best, slots, env.target, context) };
}

export const contextOf = (env) => ({ keyCap: env.keyCap, bonus: phaseBonus(env.profile, env.phase), recent: env.recent, light: env.light, fixed: env.fixed, raceAt: env.raceAt ?? null, fill: env.fill ?? 1 });

const sameFamily = (a, b) => a.map((o) => o.quality).join() === b.map((o) => o.quality).join();

/** 教練正在看的時段：其他都不動，換成每一種做法各算一次，挑出方向不同的幾種 */
export function suggestFor(index, { plan, slots, env, count = 3 }) {
  const context = contextOf(env);
  const now = evaluate(plan.map((p, i) => (i === index ? null : p)), slots, env.target, context);
  const current = (plan[index] || []).map((o) => o.key).join();
  const ranked = menuFor(slots[index], env)
    .filter((item) => item.map((o) => o.key).join() !== current)
    .map((item) => {
      const next = evaluate(plan.map((p, i) => (i === index ? item : p)), slots, env.target, context);
      return { item, score: next.score, gain: next.score - now.score, added: next.issues.length - now.issues.length, key: next.key };
    })
    .filter((r) => r.added <= 0 && r.key <= Math.max(env.keyCap, now.key) && r.gain > 0)
    .sort((a, b) => b.gain - a.gain);
  const out = [];
  for (const r of ranked) {
    if (out.length >= count) break;
    if (!out.some((o) => sameFamily(o.item, r.item))) out.push(r);
  }
  return out;
}
