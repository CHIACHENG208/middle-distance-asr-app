/** 教練可以長期調整的設定：比重表、預設時段、高強度課上限、自訂動作、自訂年度週期區塊。存在 app_config.period_settings */
import { normalizeCustomPeriodBlocks } from '../../../features/periodization/customPeriodBlocks';
import { LIMITS, PHASES, PROFILE_IDS, QUALITY_IDS, REFERENCE_WEEKS } from './periodRules';

export const DEFAULT_SLOTS = [
  { day: 0, start: '07:00', lenMin: 60 }, { day: 0, start: '16:00', lenMin: 60 },
  { day: 1, start: '07:00', lenMin: 60 }, { day: 2, start: '07:00', lenMin: 60 }, { day: 3, start: '07:00', lenMin: 60 },
  { day: 4, start: '07:00', lenMin: 60 }, { day: 4, start: '16:00', lenMin: 60 },
  { day: 5, start: '14:00', lenMin: 120 },
];

const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

/** 換成整數百分比並補到剛好 100 */
export function toPercents(row = {}) {
  const ids = QUALITY_IDS.filter((q) => Number(row[q]) > 0);
  const total = ids.reduce((sum, q) => sum + Number(row[q]), 0);
  if (!total) return {};
  const parts = ids.map((q) => ({ q, raw: (Number(row[q]) / total) * 100 }));
  const out = Object.fromEntries(parts.map((p) => [p.q, Math.floor(p.raw)]));
  let left = 100 - Object.values(out).reduce((a, b) => a + b, 0);
  for (const p of [...parts].sort((a, b) => (b.raw % 1) - (a.raw % 1))) {
    if (left <= 0) break;
    out[p.q] += 1;
    left -= 1;
  }
  return out;
}

export const defaultWeights = (profile, phase) => toPercents(REFERENCE_WEEKS[profile]?.[phase]);
export const weightsOf = (settings, profile, phase) => settings?.weights?.[profile]?.[phase] || defaultWeights(profile, phase);
export const sumOf = (row = {}) => QUALITY_IDS.reduce((sum, q) => sum + (Number(row[q]) || 0), 0);

/** 改一項，其他沒鎖的依比例補足 100 */
export function rebalance(row, changed, value, locked = []) {
  const fixed = new Set([changed, ...locked.filter((q) => q !== changed)]);
  const fixedSum = [...fixed].reduce((sum, q) => sum + (q === changed ? 0 : Number(row[q]) || 0), 0);
  const v = clamp(Math.round(Number(value) || 0), 0, 100 - fixedSum);
  const free = QUALITY_IDS.filter((q) => !fixed.has(q) && Number(row[q]) > 0);
  const rest = 100 - fixedSum - v;
  if (!free.length) return { ...row, [changed]: 100 - fixedSum };
  const scaled = toPercents(Object.fromEntries(free.map((q) => [q, row[q]])));
  const next = { ...row, [changed]: v };
  let used = 0;
  free.forEach((q, i) => {
    next[q] = i === free.length - 1 ? rest - used : Math.round((scaled[q] / 100) * rest);
    used += next[q];
  });
  return next;
}

export function normalizeSlots(slots) {
  const list = (Array.isArray(slots) ? slots : [])
    .map((s) => ({ day: Number(s?.day), start: /^\d{2}:\d{2}$/.test(s?.start) ? s.start : '16:00', lenMin: clamp(Number(s?.lenMin) || 60, 30, 240) }))
    .filter((s) => s.day >= 0 && s.day <= 6);
  return list.sort((a, b) => a.day - b.day || a.start.localeCompare(b.start));
}

export function normalizePeriodSettings(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const weights = {};
  // 三級跳原本和跳遠共用比重；還沒單獨調過時，沿用教練調好的跳遠比重
  const saved = src.weights?.horizontal && !src.weights.triple ? { ...src.weights, triple: src.weights.horizontal } : src.weights;
  for (const profile of PROFILE_IDS) {
    for (const { id: phase } of PHASES) {
      const row = saved?.[profile]?.[phase];
      if (!row) continue;
      const clean = Object.fromEntries(QUALITY_IDS.map((q) => [q, clamp(Number(row[q]) || 0, 0, 100)]).filter(([, v]) => v > 0));
      if (sumOf(clean) > 0) weights[profile] = { ...weights[profile], [phase]: sumOf(clean) === 100 ? clean : toPercents(clean) };
    }
  }
  const slots = normalizeSlots(src.slots);
  const customBlocks = normalizeCustomPeriodBlocks(src.customBlocks || src.custom_blocks);
  return {
    weights,
    slots: slots.length ? slots : DEFAULT_SLOTS,
    keyCap: clamp(Number(src.keyCap) || LIMITS.keyCapDefault, 2, 5),
    strengthLevel: ['basic', 'trained'].includes(src.strengthLevel) ? src.strengthLevel : 'auto',
    exercises: (Array.isArray(src.exercises) ? src.exercises : []).filter((e) => e?.id && String(e.name || '').trim()),
    phaseMode: src.phaseMode === 'custom' ? 'custom' : 'auto',
    customBlocks,
  };
}
