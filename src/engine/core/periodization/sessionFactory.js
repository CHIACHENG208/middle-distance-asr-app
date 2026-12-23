/** 依項目、課型、進度與可用時間算出一堂跑步課，再交給課表判讀驗收；類型不符或有警告就不提供 */
import { analyzeSession } from '../sessionInsight';
import { SESSION_TYPES } from '../sessionRules';
import { formatSeconds, runText } from '../runSteps';
import { LIMITS, SPRINT_PROFILES, qualityOf } from './periodRules';
import { supportOptions } from './supportFactory';

const d = (distanceM, mode, lowPct, highPct, over = {}) => ({ unit: 'dist', distanceM, mode, lowPct, highPct, ...over });
const t = (min, mode, lowPct, highPct, over = {}) => ({ unit: 'time', durationSec: Math.round(min * 60), mode, lowPct, highPct, ...over });

// 同一課型的多種做法。only：只給這些項目
const SHAPES = {
  sprint: {
    acceleration: [d(20, 'PB_100m', 98, 100), d(30, 'PB_100m', 98, 100), d(40, 'PB_100m', 97, 100), t(5 / 60, 'MSS', 92, 97, { hill: true, phase: ['GPP'] })],
    max_velocity: [d(10, 'MSS', 98, 100, { fly: true }), d(20, 'MSS', 97, 100, { fly: true }), d(30, 'MSS', 96, 100, { fly: true, phase: ['SPP', 'COMP'] })],
    // 強度由 90% 逐步到接近 95%（Vittori 做法）
    speed_endurance: [
      d(60, 'PB_100m', 90, 92, { phase: ['GPP'] }), d(80, 'PB_100m', 89, 91, { phase: ['GPP'] }),
      d(60, 'PB_100m', 92, 94, { phase: ['SPP', 'COMP'] }), d(80, 'PB_100m', 91, 93, { phase: ['SPP', 'COMP'] }),
    ],
    sprint_endurance: [d(80, 'PB_100m', 95, 98), d(100, 'PB_100m', 95, 98), d(120, 'PB_200m', 95, 98), d(150, 'PB_200m', 95, 97)],
    lactate_production: [d(200, 'PB_200m', 88, 92), d(250, 'PB_400m', 98, 101), d(300, 'PB_400m', 92, 96)],
    tempo: [d(100, 'PB_200m', 62, 68), d(200, 'PB_200m', 62, 68), d(150, 'PB_200m', 63, 70)],
  },
  distance: {
    acceleration: [t(1 / 6, 'MSS', 90, 96, { hill: true })],
    max_velocity: [d(20, 'MSS', 96, 100, { fly: true }), d(30, 'MSS', 96, 100, { fly: true, phase: ['SPP', 'COMP'] })],
    lactate_production: [d(200, 'PB_800m', 108, 112), d(300, 'PB_800m', 104, 107)],
    lactate_tolerance: [d(200, 'PB_800m', 98, 100), d(300, 'PB_1500m', 100, 104), d(400, 'PB_1500m', 98, 101)],
    vo2max: [d(600, 'MAS', 95, 98), d(800, 'MAS', 93, 97), d(1000, 'MAS', 92, 95), t(3, 'MAS', 92, 96), t(4, 'MAS', 90, 93)],
    threshold: [d(1000, 'MAS', 84, 87), t(6, 'MAS', 82, 85), t(8, 'MAS', 81, 84), t(20, 'MAS', 80, 83)],
    easy: [t(20, 'MAS', 65, 72), t(30, 'MAS', 65, 72), t(40, 'MAS', 65, 72), t(50, 'MAS', 65, 72)],
  },
};

const runMinutes = (reps, v) => (v.workSec * reps + v.restSec * (reps - 1)) / 60;

function buildRun(type, shape, { frac, maxMin, scheme }) {
  const { mode, phase: _phase, ...size } = shape;
  const base = {
    id: 'auto', type: 'run', title: size.fly ? 'Flying Run（前面 20–30m 加速，不計距離）' : size.hill ? '上坡衝刺' : SESSION_TYPES[type].label, fatigueRule: 'reduce', runMode: 'standard', distanceM: 400, durationSec: 60, steps: [],
    sets: 1, reps: 1, restAuto: true, repRestSec: 60, setRestSec: 0, fixedSec: '', compoundText: '', isNonMotorized: false, cue: '', ...size, intensityMode: mode,
  };
  const view = (reps) => {
    const block = { ...base, reps };
    const v = analyzeSession([block], { groupIds: [scheme] })?.primary;
    return v ? { block: { ...block, repRestSec: v.restSec }, v } : null;
  };
  const range = SESSION_TYPES[type].volume?.range;
  if (!range) {
    const u = view(1);
    const minutes = size.durationSec / 60;
    return u && u.v.type === type && minutes <= maxMin ? { block: u.block, minutes, dose: minutes / 30, hours: u.v.hours } : null;
  }
  const unit = range[0] * (LIMITS.youthUnit[type] || 1);
  const ceiling = (range[0] + range[1]) / 2; // 國中生不超過文獻範圍的中點
  const want = unit + (ceiling - unit) * 0.5 * frac;
  let best = null;
  for (let reps = LIMITS.minReps[type] || 1; reps <= 20; reps += 1) {
    const u = view(reps);
    if (!u) return null;
    const minutes = runMinutes(reps, u.v);
    if (minutes > maxMin) break;
    if (u.v.type !== type || u.v.warnings.length) continue;
    if (!u.v.volume) {
      // 上坡沒有文獻總量，以 6 趟當 1 份
      if (reps >= 5 + Math.round(3 * frac)) return { block: u.block, minutes, dose: reps / 6, hours: u.v.hours };
      continue;
    }
    const { value } = u.v.volume;
    if (value > ceiling) break;
    if (!best || Math.abs(value - want) < Math.abs(best.value - want)) best = { block: u.block, minutes, dose: value / unit, value, hours: u.v.hours };
  }
  return best && best.dose >= 0.5 ? best : null;
}

const cache = new Map();

/** 某課型在這個時段可行的所有做法 */
export function optionsFor(type, { profile, phase, weekInPhase = 1, frac = 0.3, maxMin = 40, basic = false }) {
  const scheme = SPRINT_PROFILES.has(profile) ? 'sprint' : 'distance';
  const id = [type, profile, phase, weekInPhase, frac, maxMin, basic].join('|');
  if (cache.has(id)) return cache.get(id);
  let out;
  if (['strength', 'plyo', 'tech'].includes(type)) out = supportOptions(type, { profile, phase, weekInPhase, maxMin, basic });
  else {
    out = (SHAPES[scheme][type] || []).map((shape, i) => {
      if (shape.phase && !shape.phase.includes(phase)) return null;
      const r = buildRun(type, shape, { frac, maxMin, scheme });
      return r && { key: `${type}-${i}`, type, minutes: Math.round(r.minutes), dose: r.dose, hours: r.hours, blocks: [r.block] };
    }).filter(Boolean);
  }
  out = out.map((o) => ({ ...o, quality: qualityOf(type) }));
  if (cache.size > 2000) cache.clear();
  cache.set(id, out);
  return out;
}

/** 一個選項的短文字 */
export function describe(opt) {
  if (opt.name) return opt.name;
  return opt.blocks.map((b) => {
    if (b.type !== 'run') return `${b.title}：${b.items.slice(0, 3).map((it) => it.name).join('、')}${b.items.length > 3 ? ` 等 ${b.items.length} 項` : ''}`;
    return `${runText(b)}${b.reps > 1 ? `，休 ${formatSeconds(b.repRestSec)}` : ''}`;
  }).join('＋');
}
