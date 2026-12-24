/** 一份課表可以用在一堂課的哪一段；和「分類」（練什麼）分開 */
import { isMovesOnly, isSuppOnly } from './moves';

export const WORKOUT_ROLES = [
  { id: 'warmup', label: '熱身' },
  { id: 'main', label: '主課' },
  { id: 'aux', label: '輔助' },
  { id: 'cooldown', label: '收操' },
];
const IDS = WORKOUT_ROLES.map((r) => r.id);

/** 教練標過就用教練的；舊課表沒有標，依內容推，不改存檔 */
export function rolesOf(workout) {
  const set = (workout?.roles || []).filter((r) => IDS.includes(r));
  if (set.length) return set;
  if (isMovesOnly(workout?.blocks)) return ['warmup'];
  if (isSuppOnly(workout?.blocks)) return ['aux', 'warmup'];
  if (workout?.goal === 'mobility_control') return ['main', 'aux', 'warmup'];
  if (workout?.goal === 'recovery') return ['main', 'aux', 'cooldown'];
  const runs = (workout?.blocks || workout?.segments || []).some((b) => (b.type ? b.type === 'run' : !['RM', 'PLYO', 'CIRCUIT', 'TECH'].includes(b.mode)));
  return runs ? ['main'] : ['main', 'aux'];
}

/** 週課表那一格對應哪一段 */
export const roleOfCategory = (category) => (category === 'strength' ? 'aux' : IDS.includes(category) ? category : 'main');

/** 只拿來熱身或收操，不當成一堂訓練判讀 */
export const isLightWorkout = (roles = []) => roles.length > 0 && roles.every((r) => r === 'warmup' || r === 'cooldown');
export const lightPlanOf = (roles = []) => ({ goal: roles.includes('warmup') ? 'warmup' : 'cooldown', fatigueRisk: 'recovery', expectedRpe: 3, nextHardHours: null });

/** 某一段、某些組別適用的課表，最常用的在前 */
export function workoutsForRole(workouts = [], role, { groupIds = [], usage = new Map() } = {}) {
  const fits = (w) => !groupIds.length || (w.groupIds || w.group_ids || []).some((g) => groupIds.includes(g));
  return workouts
    .filter((w) => (role === 'all' || rolesOf(w).includes(role)))
    .map((w, i) => ({ w, i, fit: fits(w), used: usage.get(w.id) || 0, own: role !== 'all' && rolesOf(w)[0] === role, mine: !w.builtin }))
    .sort((a, b) => Number(b.fit) - Number(a.fit) || Number(b.own) - Number(a.own) || b.used - a.used || (role === 'warmup' || role === 'cooldown' ? Number(b.mine) - Number(a.mine) : 0) || a.i - b.i)
    .map((x) => x.w);
}

/** 週課表裡每份課表用過幾次 */
export function usageOf(sheets = []) {
  const usage = new Map();
  for (const s of sheets) for (const d of s.payload?.days || []) for (const slot of d.sessions || []) for (const b of slot.blocks || []) {
    if (b.mode === 'workout' && b.workoutId) usage.set(b.workoutId, (usage.get(b.workoutId) || 0) + 1);
  }
  return usage;
}
