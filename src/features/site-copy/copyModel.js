import { COPY_REGISTRY } from './registry';

const LEGACY_LABEL_MAP = {
  nav_overview: 'coach.nav.overview',
  nav_workouts: 'coach.nav.workouts',
  nav_weekly: 'coach.nav.weekly',
  nav_testing: 'coach.nav.testing',
  nav_technical: 'coach.nav.technical',
  nav_results: 'coach.nav.results',
  nav_analytics: 'coach.nav.analytics',
  nav_monitor: 'coach.nav.monitor',
  nav_glossary: 'coach.nav.glossary',
  nav_settings: 'coach.nav.settings',
};

export function sanitizeOverrides(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const [key, value] of Object.entries(raw)) {
    const entry = COPY_REGISTRY[key];
    if (!entry || typeof value !== 'string') continue;
    const text = value.trim();
    if (!text || text === entry.default || text.length > entry.max) continue;
    out[key] = text;
  }
  return out;
}

export function migrateLegacyLabels(legacy) {
  if (!legacy || typeof legacy !== 'object') return {};
  const mapped = {};
  for (const [oldKey, value] of Object.entries(legacy)) {
    if (LEGACY_LABEL_MAP[oldKey]) mapped[LEGACY_LABEL_MAP[oldKey]] = value;
  }
  return sanitizeOverrides(mapped);
}

export function resolveCopy(key, overrides, vars) {
  const entry = COPY_REGISTRY[key];
  if (!entry) {
    if (import.meta.env?.DEV) console.warn(`[site-copy] 未登錄的文字 key：${key}`);
    return key;
  }
  const text = overrides?.[key] ?? entry.default;
  if (!vars) return text;
  return text.replace(/\{(\w+)\}/g, (match, name) =>
    name in vars ? String(vars[name]) : match
  );
}

export function hasOverLimitField(draft) {
  return Object.entries(draft || {}).some(
    ([key, text]) =>
      COPY_REGISTRY[key] && typeof text === 'string' && text.trim().length > COPY_REGISTRY[key].max
  );
}
