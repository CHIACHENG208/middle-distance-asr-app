/**
 * 課表判讀：看距離、強度、趟數，判斷在練什麼，並給趟休、組休、預期強度與下次高強度課的間隔。
 * 規則與文獻在 sessionRules.js。純函式；教練手動填的值由畫面層優先採用。
 */
import { MAIN_PB_MODE, isPbMode, resolvePbMode } from './pbIntensity';
import { MAX_VELOCITY_RATIO, buildSpeedCurve, racePaceDistance } from './speedCurve';
import { EFFORT_LIMITS, PACE_LIMITS, SESSION_TYPES, SUPPORT_RULES } from './sessionRules';

const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const clamp = (v, [lo, hi]) => Math.min(hi, Math.max(lo, v));

/** 取好記的數字：3 分鐘內取 15 秒、5 分鐘內取 30 秒，以上取整分鐘 */
export function roundRest(sec) {
  const step = sec <= 180 ? 15 : sec <= 300 ? 30 : 60;
  return Math.round(sec / step) * step;
}

export function formatRest(sec) {
  const s = Math.round(num(sec));
  if (s < 60) return `${s} 秒`;
  const m = Math.floor(s / 60);
  return s % 60 ? `${m} 分 ${s % 60} 秒` : `${m} 分`;
}

/** 短跑與跳部用短跑規則；其餘用中長跑規則。同時適用兩邊時各判讀一次 */
export function schemesOf(groupIds = []) {
  const ids = groupIds.length ? groupIds : ['distance'];
  const sprint = ids.some((g) => g === 'sprint' || g === 'jumps');
  const distance = ids.some((g) => g !== 'sprint' && g !== 'jumps');
  return [...(distance ? ['distance'] : []), ...(sprint ? ['sprint'] : [])];
}

function speedOf(mode, pct, curve) {
  const mas = curve.speedAt(2000); // MAS 約是能維持 6–7 分鐘的速度
  const mss = curve.speedAt(400) * MAX_VELOCITY_RATIO;
  if (isPbMode(mode)) return curve.speedAt(parseInt(mode.slice(3), 10)) * pct;
  if (mode === 'RP800') return curve.speedAt(800) * pct;
  if (mode === 'RP1500') return curve.speedAt(1500) * pct;
  if (mode === 'MSS') return mss * pct;
  if (mode === 'ASR') return mas + (mss - mas) * pct;
  return mas * pct;
}

/** 起跑加速佔很大比例的短趟，用平均速度換算沒有意義，直接看設定的百分比 */
export const isStartDominated = (mode, distanceM) =>
  isPbMode(mode) && mode !== MAIN_PB_MODE && parseInt(mode.slice(3), 10) <= 200 && distanceM <= 80;

function classify({ distanceM, rel, speed, pct, mode, scheme, curve }) {
  if (distanceM <= 150) {
    if (mode === 'MSS' && pct >= EFFORT_LIMITS.maximal && distanceM <= 60) return 'max_velocity';
    if (rel >= EFFORT_LIMITS.maximal) return distanceM <= 60 ? 'acceleration' : 'sprint_endurance';
    if (rel >= EFFORT_LIMITS.fast) return distanceM < 50 ? 'acceleration' : 'speed_endurance';
  }
  const raceFast = distanceM > 150 && speed >= curve.speedAt(PACE_LIMITS.production);
  if (raceFast) return 'lactate_production';
  if (scheme === 'sprint') {
    if (distanceM <= 600 && rel >= EFFORT_LIMITS.fast) return 'lactate_production';
    if (distanceM <= 600 && rel >= EFFORT_LIMITS.intensive) return 'intensive_tempo';
    if (distanceM <= 600 && rel >= EFFORT_LIMITS.tempo) return 'tempo';
  }
  if (speed >= curve.speedAt(PACE_LIMITS.tolerance)) return 'lactate_tolerance';
  if (speed >= curve.speedAt(PACE_LIMITS.vo2max)) return 'vo2max';
  if (speed >= curve.speedAt(PACE_LIMITS.tolerance) * PACE_LIMITS.thresholdShare) return 'threshold';
  return 'easy';
}

function volumeOf(rule, totalM, workMin) {
  if (!rule.volume) return null;
  const { unit, range } = rule.volume;
  const value = unit === 'm' ? totalM : workMin;
  const middle = (range[0] + range[1]) / 2;
  const status = value > range[1] ? 'over' : value > middle ? 'upper' : value < range[0] ? 'below' : 'ok';
  return { unit, range, value: Math.round(value), status };
}

/** 判讀單一跑步區塊；判讀不了（例如主項不是徑賽）回傳 null */
export function analyzeRunBlock(block, { scheme = 'distance', athlete = null } = {}) {
  const distanceM = num(block?.distanceM);
  const mode = resolvePbMode(block?.intensityMode || 'MAS', athlete);
  const low = num(block?.lowPct) / 100;
  const high = (num(block?.highPct) || num(block?.lowPct)) / 100;
  if (!(distanceM > 0) || !(low > 0) || mode === MAIN_PB_MODE) return null;

  const curve = buildSpeedCurve(athlete);
  const pct = (low + high) / 2;
  const speed = speedOf(mode, pct, curve);
  const startDominated = isStartDominated(mode, distanceM);
  const ceiling = mode === 'MSS' && distanceM <= 60 ? speedOf('MSS', 1, curve) : curve.speedAt(distanceM);
  const rel = startDominated ? pct : speed / ceiling;
  const relHigh = startDominated ? high : speedOf(mode, high, curve) / ceiling;
  const sets = Math.max(1, num(block.sets));
  const reps = Math.max(1, num(block.reps));
  const workSec = distanceM / Math.min(speed, ceiling);
  const raceM = racePaceDistance(curve, speed);
  const type = classify({ distanceM, rel, speed, pct, mode, scheme, curve });
  const rule = SESSION_TYPES[type];

  const volume = volumeOf(rule, sets * reps * distanceM, (sets * reps * workSec) / 60);
  const heavy = volume?.status === 'upper' || volume?.status === 'over';
  const restSec = reps > 1 ? roundRest(clamp(rule.restOf({ distanceM, workSec, rel, raceM }), rule.rest)) : 0;
  const setRestSec = sets > 1 ? Math.max(restSec, roundRest(clamp(restSec * 2, rule.setRest))) : 0;

  const warnings = [];
  if (relHigh > 1.005) {
    warnings.push(`單趟 ${distanceM}m 的目標比${curve.personal ? '他' : '一般'}估計的最佳還快，請降低百分比或改選較長距離的 PB`);
  } else if (rel >= 0.95 && distanceM >= 200 && sets * reps > 5) {
    warnings.push('強度接近全力但趟數偏多，後幾趟可能達不到');
  }
  if (volume?.status === 'over') warnings.push('總量超過成人菁英的常見上限，請減少趟數');
  else if (volume?.status === 'upper') warnings.push('總量已在成人菁英常見範圍的後半，國中生建議取前半');
  if (scheme === 'sprint' && ['MAS', 'ASR', 'RP800', 'RP1500'].includes(mode)) {
    warnings.push('短跑組建議改用 PB 或 MSS 百分比，不用有氧速度換算');
  }

  return {
    type, label: rule.label, trains: rule.trains, scheme, rule,
    distanceM, sets, reps, rel, relHigh, raceM, workSec, startDominated, estimated: !curve.personal,
    restSec, setRestSec, volume, hours: heavy ? rule.hours[1] : rule.hours[0],
    expectedRpe: Math.min(10, Math.max(1, rule.rpe + (heavy ? 1 : volume?.status === 'below' ? -1 : 0))),
    warnings,
  };
}

/** 一個區塊對所有適用組別（與主項）各判讀一次，取需要恢復較久的當代表 */
export function analyzeBlock(block, { groupIds = [], athletes = [] } = {}) {
  if (block?.type && block.type !== 'run') return null;
  const perMain = block?.intensityMode === MAIN_PB_MODE;
  const views = schemesOf(groupIds).flatMap((scheme) => {
    if (!perMain) return [analyzeRunBlock(block, { scheme })];
    const inScheme = athletes.filter((a) => schemesOf([a.groupId || 'distance'])[0] === scheme);
    return inScheme.map((athlete) => analyzeRunBlock(block, { scheme, athlete }));
  }).filter(Boolean);
  if (!views.length) return null;
  const primary = [...views].sort((a, b) => b.hours - a.hours || b.restSec - a.restSec)[0];
  const others = [...new Set(views.map((v) => v.label))].filter((label) => label !== primary.label);
  return { ...primary, others };
}

function supportRuleOf(block) {
  if (block.type === 'strength') {
    const heavy = (block.items || []).some((it) => it.loadMode === 'pct_1rm' && num(it.loadValue) >= 80);
    return heavy ? SUPPORT_RULES.strength_heavy : SUPPORT_RULES.strength;
  }
  return SUPPORT_RULES[block.type] || null;
}

/** 整份課表：主要在練什麼、預期強度、下次高強度課間隔幾小時 */
export function analyzeSession(blocks = [], context = {}) {
  const runs = blocks
    .filter((b) => b.type === 'run')
    .map((block) => ({ id: block.id, insight: analyzeBlock(block, context) }))
    .filter((r) => r.insight);
  const supports = blocks.filter((b) => b.type !== 'run').map(supportRuleOf).filter(Boolean);
  if (!runs.length && !supports.length) return null;
  const primary = [...runs].sort((a, b) => b.insight.expectedRpe - a.insight.expectedRpe)[0]?.insight || null;
  const parts = [...runs.map((r) => ({ hours: r.insight.hours, rpe: r.insight.expectedRpe })), ...supports];
  return {
    runs,
    primary,
    goal: primary?.rule.goal || null,
    fatigueRisk: primary?.rule.risk || null,
    expectedRpe: Math.max(...parts.map((p) => p.rpe)),
    nextHardHours: Math.max(...parts.map((p) => p.hours)),
    plannedReps: plannedRepsOf(blocks),
  };
}

/** 主課預定趟數：所有跑步區塊的組數 × 趟數；只有一趟的連續跑不算 */
export function plannedRepsOf(blocks = []) {
  const total = blocks
    .filter((b) => b.type === 'run' && num(b.reps) * Math.max(1, num(b.sets)) > 1)
    .reduce((sum, b) => sum + num(b.reps) * Math.max(1, num(b.sets)), 0);
  return total > 0 ? total : null;
}

/** 依選手自己的成績檢查：目標是否比他該距離的最佳還快 */
export function listImpossibleTargets(blocks = [], athletes = []) {
  return athletes.flatMap((athlete) => {
    const curve = buildSpeedCurve(athlete);
    const hit = blocks.find((b) => {
      if (b.type !== 'run' || !isPbMode(b.intensityMode) || !curve.knows(num(b.distanceM))) return false;
      const view = analyzeRunBlock(b, { athlete });
      return view && !view.startDominated && view.relHigh > 1.005;
    });
    return hit ? [{ id: athlete.id, name: athlete.name, distanceM: num(hit.distanceM) }] : [];
  });
}
