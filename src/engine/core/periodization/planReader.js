/** 週課表 ↔ 排課引擎：讀出每一堂的內容、份數與時間；也把算好的課寫回週課表 */
import { FATIGUE_SHARE } from '../fatigueReduction';
import { contactsOf } from './supportFactory';
import { normalizeWorkoutToV2 } from '../../../domain/workouts/workoutAdapter';
import { resolvePlanWorkout } from '../../../domain/workouts/planBlocks';
import { getWorkoutGroupIds } from '../../../data/defaultGroups';
import { analyzeSession, isHardSpeedItem } from '../sessionInsight';
import { SESSION_TYPES, SUPPORT_RULES } from '../sessionRules';
import { JUMP_PROFILES, LIMITS, QUALITIES, SPRINT_PROFILES, qualityOf } from './periodRules';
import { describe } from './sessionFactory';
import { hoursOfStart } from './weekPlanner';

const START_BY_LABEL = { 晨練: '07:00', 上午: '07:00', 下午: '16:00', 夜間: '18:30', 全隊訓練: '16:00' };
export const startOf = (slot) => slot?.startTime || START_BY_LABEL[slot?.periodLabel] || '16:00';
export const labelOfStart = (start) => (start < '12:00' ? '上午' : start < '18:00' ? '下午' : '夜間');

const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

/** 一組積木換成份數；與自動產生的課用同一個單位 */
export function itemsFromBlocks(blocks = [], groupIds = ['distance']) {
  const out = [];
  const hasStrength = blocks.some((b) => b.type === 'strength');
  for (const block of blocks) {
    const named = (block.items || []).filter((it) => it.name);
    if (block.type === 'run') {
      const v = analyzeSession([block], { groupIds })?.primary;
      if (!v) continue;
      const min = (v.workSec * v.reps * v.sets + v.restSec * Math.max(0, v.reps * v.sets - 1)) / 60;
      const unit = SESSION_TYPES[v.type].volume?.range[0] * (LIMITS.youthUnit[v.type] || 1);
      const dose = v.volume ? v.volume.value / unit : v.type === 'easy' ? min / 30 : v.type === 'strides' ? 0 : (v.reps * v.sets) / 6;
      if (v.type !== 'strides') out.push({ type: v.type, dose: clamp(dose, 0.1, 2.5), minutes: Math.round(min), hours: v.hours, blocks: [block] });
    } else if (block.type === 'strength' && named.length) {
      const sets = named.reduce((a, it) => a + (Number(it.sets) || 0), 0);
      const heavy = named.some((it) => it.loadMode === 'pct_1rm' && Number(it.loadValue) >= 80);
      out.push({ type: heavy ? 'strength_heavy' : 'strength', dose: sets >= 8 ? 1 : Math.max(0.3, sets / 8), minutes: Math.round(sets * 2.2), hours: heavy ? SUPPORT_RULES.strength_heavy.hours : 48, blocks: [block] });
    } else if (block.type === 'circuit' && !hasStrength && named.length) {
      out.push({ type: 'circuit', dose: 0.4, minutes: 20, hours: 24, blocks: [block] });
    } else if (block.type === 'plyo' && named.length) {
      out.push({ type: 'plyo', dose: clamp(contactsOf(named) / LIMITS.plyoContacts, 0.2, 1.5), minutes: 20, hours: 48, blocks: [block] });
    } else if (block.type === 'tech' && named.length) {
      const hard = named.some(isHardSpeedItem); // 全速接棒、跨欄要隔 48 小時
      out.push({ type: 'tech', dose: 1, minutes: 25, hours: hard ? SUPPORT_RULES.tech_speed.hours : 24, blocks: [block] });
    }
  }
  return out;
}

function itemsOfBlock(blk, workoutMap, groupIds) {
  if (blk.category === 'warmup') return []; // 熱身不算一堂訓練，也不影響前後課的間隔
  if (blk.plan?.items && blk.content) return blk.plan.items.map((o) => ({ ...o, blocks: blk.content }));
  const workout = resolvePlanWorkout(blk, workoutMap);
  if (workout) {
    const ids = blk.mode === 'workout' ? getWorkoutGroupIds(workout) : groupIds;
    const cut = blk.readiness === 'fatigued' ? FATIGUE_SHARE : 1;
    return itemsFromBlocks(normalizeWorkoutToV2(workout).blocks, ids).map((o) => ({ ...o, dose: o.dose * cut, name: workout.name, ...(blk.mode === 'workout' ? { workoutId: workout.id } : {}) }));
  }
  if (blk.mode === 'workout' || ['warmup', 'cooldown'].includes(blk.category)) return [];
  const minutes = Number(blk.durationMin) || 0;
  const name = blk.customTitle?.trim();
  if (!name) return [];
  if (blk.intensityType === 'high') return [{ type: 'custom', hard: true, dose: 1, minutes, hours: 48, name }];
  if (blk.intensityType === 'strength' && minutes >= 15) return [{ type: 'strength', dose: minutes >= 30 ? 1 : 0.4, minutes, hours: minutes >= 30 ? 48 : 24, name }];
  return [];
}

/** 一週課表 → 時段清單與每個時段的內容 */
export function readWeek(plan, workoutMap, { groupIds = ['distance'], shift = 0 } = {}) {
  const slots = [];
  const contents = [];
  (plan?.days || []).forEach((d, day) => {
    (d.sessions || []).forEach((s, sessionIndex) => {
      const start = startOf(s);
      slots.push({ day, sessionIndex, id: s.id, start, lenMin: Number(s.lenMin) || 60, at: hoursOfStart(day, start) + shift, auto: Boolean(s.auto), hasCoachText: isCoachSession(s) });
      contents.push((s.blocks || []).flatMap((b) => itemsOfBlock(b, workoutMap, groupIds)));
    });
  });
  return { slots, contents };
}

export const nameOf = (o) => o.name || (o.blocks?.length ? describe(o) : SESSION_TYPES[o.type]?.label || SUPPORT_RULES[o.type]?.shortLabel || '訓練');
export const typeLabel = (o) => SESSION_TYPES[o.type]?.label || SUPPORT_RULES[o.type]?.shortLabel || o.name || '高強度項目';

const uid = (p) => `${p}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

/** 依當天主課配熱身，用課表庫的內建熱身，教練可以再換 */
function warmupFor(items, profile) {
  const q = items[0]?.quality || qualityOf(items[0]?.type);
  if (q === 'easy') return { mode: 'custom', customTitle: '動態伸展 5 分鐘', distanceM: 0, durationMin: 5 };
  const workoutId = q === 'strength' ? 'wu-strength' : !SPRINT_PROFILES.has(profile) ? 'wu-interval' : q === 'tech' && JUMP_PROFILES.has(profile) ? 'wu-jump' : 'wu-speed';
  return { mode: 'workout', workoutId, readiness: 'normal' };
}

/** 算好的內容 → 一個時段的積木（熱身、主課、輔助、收操） */
export function blocksFromItems(items, { profile, groupIds }) {
  // 課表庫的課直接引用，之後在課表庫改了也會跟著更新
  const fromLibrary = items[0]?.workoutId;
  const main = fromLibrary ? [{ id: uid('blk'), category: 'main', mode: 'workout', workoutId: fromLibrary, readiness: 'normal' }] : items.map((o, i) => {
    const insight = analyzeSession(o.blocks, { groupIds });
    const support = ['strength', 'plyo', 'tech'].includes(o.quality);
    return {
      id: uid('blk'),
      category: i === 0 ? 'main' : o.quality === 'strength' ? 'strength' : 'aux',
      mode: 'custom',
      customTitle: support ? QUALITIES[o.quality].label : typeLabel(o),
      content: o.blocks,
      durationMin: o.minutes,
      intensityType: insight && insight.nextHardHours >= 48 ? 'high' : 'low',
      insight: insight ? { label: insight.label, goal: insight.goal, fatigueRisk: insight.fatigueRisk, expectedRpe: insight.expectedRpe, nextHardHours: insight.nextHardHours } : null,
      plan: { items: [{ key: o.key, type: o.type, quality: o.quality, dose: o.dose, minutes: o.minutes, hours: o.hours }] },
    };
  });
  return [
    { id: uid('blk'), category: 'warmup', intensityType: 'low', ...warmupFor(items, profile) },
    ...main,
    { id: uid('blk'), category: 'cooldown', mode: 'custom', customTitle: '緩和走跑＋伸展', distanceM: 0, durationMin: LIMITS.cooldownMin, intensityType: 'low' },
  ];
}

// 新增一練時系統預填的文字；只有這些代表教練還沒寫東西
const PREFILLED = new Set(['', '動態關節活動', '慢跑 2000m + 馬克操 + 4×60m 漸速跑', '緩和慢跑 1600m + 伸展放鬆']);

/** 教練寫過任何內容的時段一律保留，包含只有熱身、輔助或備註的時段 */
export const isCoachSession = (s) =>
  !s.auto && (s.blocks || []).some((b) => b.workoutId || b.run || b.content || b.note?.trim() || (b.mode === 'custom' && !PREFILLED.has((b.customTitle || '').trim())));

/** 教練排好的課放進選定的時段；時間差 2 小時以上就另外算一堂 */
export function mergeSlots(chosen, plan) {
  const slots = chosen.map((s) => ({ ...s }));
  plan.days.forEach((d, day) => (d.sessions || []).forEach((session) => {
    if (!isCoachSession(session)) return;
    const start = startOf(session);
    const at = hoursOfStart(day, start);
    const lenMin = Number(session.lenMin) || 60;
    const match = slots.find((s) => s.day === day && !s.session && Math.abs(hoursOfStart(day, s.start) - at) < 2);
    if (match) Object.assign(match, { start, lenMin, session });
    else slots.push({ day, start, lenMin, session });
  }));
  return slots.map((s) => ({ ...s, at: hoursOfStart(s.day, s.start) })).sort((a, b) => a.at - b.at);
}

/**
 * 套用建議：changes 的每一項是「第 i 個時段改成 items（null 為清空）或搬來第 from 個時段的內容」。
 * 搬動時熱身、備註、收操整堂一起走，時間留在原本的時段。
 */
export function applyChanges(plan, slots, changes, { profile, groupIds }) {
  const sessionAt = (s) => (s.exists === false ? null : plan.days[s.day]?.sessions?.[s.sessionIndex] || null);
  const byDay = new Map();
  const listOf = (day) => {
    if (!byDay.has(day)) byDay.set(day, (plan.days[day].sessions || []).map((session) => ({ session })));
    return byDay.get(day);
  };
  for (const c of changes) {
    const slot = slots[c.i];
    const own = sessionAt(slot);
    const blocks = c.from !== undefined ? sessionAt(slots[c.from])?.blocks || null : c.items?.length ? blocksFromItems(c.items, { profile, groupIds }) : null;
    const list = listOf(slot.day);
    const keep = c.from !== undefined && blocks && !isCoachSession({ auto: false, blocks }) ? null : blocks;
    if (own) {
      const entry = list.find((x) => x.session.id === own.id);
      entry.next = keep ? { ...own, auto: false, blocks: keep } : null;
      entry.changed = true;
    } else if (keep) {
      list.push({ changed: true, next: { id: uid('slot'), periodLabel: labelOfStart(slot.start), startTime: slot.start, lenMin: slot.lenMin, auto: false, blocks: keep } });
    }
  }
  return {
    ...plan,
    days: plan.days.map((d, day) => {
      if (!byDay.has(day)) return d;
      const sessions = byDay.get(day).map((x) => (x.changed ? x.next : x.session)).filter(Boolean).sort((a, b) => startOf(a).localeCompare(startOf(b)));
      return { ...d, sessionCount: sessions.length, sessions, restNote: sessions.length ? '' : '休息' };
    }),
  };
}

/** 把初版寫回週課表：鎖定的時段照舊，其餘換新；沒排到內容的時段不留空課 */
export function writeDraft(plan, slots, draft, locked, { profile, groupIds }) {
  const byDay = Array.from({ length: 7 }, () => []);
  slots.forEach((s, i) => {
    if (locked[i]) {
      byDay[s.day].push({ start: s.start, session: s.session });
      return;
    }
    if (!draft[i]?.length) return;
    byDay[s.day].push({
      start: s.start,
      session: { id: uid('slot'), periodLabel: labelOfStart(s.start), startTime: s.start, lenMin: s.lenMin, auto: true, blocks: blocksFromItems(draft[i], { profile, groupIds }) },
    });
  });
  return {
    ...plan,
    days: plan.days.map((d, i) => {
      const sessions = byDay[i].sort((a, b) => a.start.localeCompare(b.start)).map((x) => x.session);
      return { ...d, sessionCount: sessions.length, sessions, restNote: sessions.length ? '' : d.restNote && d.restNote !== '尚未排課' ? d.restNote : '休息' };
    }),
  };
}
