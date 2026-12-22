/**
 * 各項目的參考指標：這個項目靠什麼能力、哪幾類課是重點、該看哪些數據。
 * 能量比例與 SRR 分界取自文獻（成人菁英）；課型的主次是依訓練回顧整理的設計值。
 */
import { computeAthleteMetrics } from '../physiology';
import { formatAthleticMark, normalizeEventKey } from '../seasonEngine';
import { resolvePbSpeed } from './pbIntensity';

const SPEED_CORE = ['acceleration', 'max_velocity', 'sprint_endurance'];

export const EVENT_PROFILES = [
  {
    id: 's100', label: '100m、4×100m', events: ['100m', '60m', '4x100m接力', '4x100m混合接力'], aerobic: null,
    core: SPEED_CORE, support: ['speed_endurance', 'strength_heavy', 'strength', 'plyo', 'tempo'],
    indicators: ['mss', 'gap100'], source: 'haugen2019',
  },
  {
    id: 's200', label: '200m', events: ['200m'], aerobic: '29%',
    core: [...SPEED_CORE, 'speed_endurance'], support: ['lactate_production', 'strength_heavy', 'strength', 'plyo', 'tempo'],
    indicators: ['mss', 'gap100', 'gap200'], source: 'spencer2001',
  },
  {
    id: 's400', label: '400m、4×400m', events: ['400m', '4x400m接力', '4x400m混合接力'], aerobic: '43%',
    core: ['sprint_endurance', 'speed_endurance', 'lactate_production'],
    support: ['acceleration', 'max_velocity', 'lactate_tolerance', 'intensive_tempo', 'strength_heavy', 'strength', 'plyo', 'tempo'],
    indicators: ['gap200', 'mss'], source: 'spencer2001',
  },
  {
    id: 'm800', label: '800m', events: ['800m'], aerobic: '60–66%',
    core: ['lactate_production', 'lactate_tolerance', 'vo2max'],
    support: ['threshold', 'max_velocity', 'sprint_endurance', 'speed_endurance', 'easy', 'strides', 'strength', 'plyo'],
    indicators: ['srr', 'mss', 'mas', 'gap400'], source: 'sandford2019',
  },
  {
    id: 'm1500', label: '1500m', events: ['1500m'], aerobic: '77–84%',
    core: ['lactate_tolerance', 'vo2max', 'threshold'],
    support: ['lactate_production', 'easy', 'max_velocity', 'strides', 'strength', 'plyo'],
    indicators: ['mas', 'srr', 'gap800'], source: 'sandford2019b',
  },
  {
    id: 'd3000', label: '3000m、5000m', events: ['3000m', '5000m', '3000m障礙', '2000m障礙', '10000m'], aerobic: '86–95%',
    core: ['vo2max', 'threshold', 'easy'],
    support: ['lactate_tolerance', 'strides', 'strength', 'plyo'],
    indicators: ['mas', 'gap1500'], source: 'sandford2019b',
  },
  {
    id: 'h100', label: '100m 欄、110m 欄', events: ['100mH', '110mH'], aerobic: null,
    core: ['acceleration', 'max_velocity', 'tech'], support: ['sprint_endurance', 'speed_endurance', 'strength_heavy', 'strength', 'plyo', 'tempo'],
    indicators: ['mss', 'markHurdle'], source: null,
  },
  {
    id: 'h400', label: '400m 欄', events: ['400mH'], aerobic: null,
    core: ['speed_endurance', 'lactate_production', 'tech'], support: ['sprint_endurance', 'intensive_tempo', 'lactate_tolerance', 'strength', 'plyo', 'tempo'],
    indicators: ['gap200', 'markHurdle'], source: null,
  },
  {
    id: 'horizontal', label: '跳遠', events: ['跳遠'], aerobic: null,
    core: ['acceleration', 'max_velocity', 'plyo', 'tech'], support: ['strength_heavy', 'strength', 'sprint_endurance', 'tempo'],
    indicators: ['mss', 'markLongJump'], source: 'longjump',
  },
  {
    id: 'triple', label: '三級跳', events: ['三級跳'], aerobic: null,
    core: ['acceleration', 'max_velocity', 'plyo', 'tech'], support: ['strength_heavy', 'strength', 'sprint_endurance', 'tempo'],
    indicators: ['mss'], source: null,
  },
  {
    id: 'vertical', label: '跳高、撐竿跳高', events: ['跳高', '撐竿跳高'], aerobic: null,
    core: ['plyo', 'tech', 'strength_heavy'], support: ['strength', 'acceleration', 'max_velocity', 'tempo'],
    indicators: ['markHighJump'], source: null,
  },
];

export function eventProfileOf(event) {
  const key = normalizeEventKey(event).toLowerCase();
  return EVENT_PROFILES.find((p) => p.events.some((e) => e.toLowerCase() === key)) || null;
}

const secOf = (athlete, event) => {
  const pb = resolvePbSpeed(`PB_${event}`, athlete);
  return pb.v ? parseInt(event, 10) / pb.v : null;
};

/** 兩項成績的落差：短距離用秒數，中長跑用速度掉幾 % */
function gapSeconds(athlete, short, long) {
  const a = secOf(athlete, short);
  const b = secOf(athlete, long);
  return a && b ? `${(b - 2 * a).toFixed(1)} 秒` : null;
}
function speedDrop(athlete, short, long) {
  const a = resolvePbSpeed(`PB_${short}`, athlete).v;
  const b = resolvePbSpeed(`PB_${long}`, athlete).v;
  return a && b ? `慢 ${((1 - b / a) * 100).toFixed(1)}%` : null;
}
const speedText = (v) => (Number.isFinite(v) && v > 0 ? `${v.toFixed(2)} m/s` : null);
const markText = (key) => (athlete) => (athlete?.specialtyMetrics?.techMarks?.[key] ? '已記錄' : null);

export const INDICATORS = {
  mss: { label: '最高速度（MSS）', hint: '越高，同樣配速越省力', missing: '需要極速測驗', valueOf: (_a, m) => speedText(m.mss) },
  mas: { label: '有氧速度（MAS）', hint: '越高，能維持的配速越快', missing: '需要有氧測驗', valueOf: (_a, m) => speedText(m.mas) },
  srr: {
    label: '速度儲備比（MSS÷MAS）', hint: '1.58 以上偏 400–800m 型，1.48–1.57 是 800m 型，1.36–1.47 偏 800–1500m 型（成人菁英男子）',
    missing: '需要極速與有氧測驗', valueOf: (_a, m) => (Number.isFinite(m.srr) && m.srr > 0 ? m.srr.toFixed(2) : null),
  },
  gap100: { label: '200m −（100m × 2）', hint: '越小，極速維持得越好', missing: '需要 100m、200m PB', valueOf: (a) => gapSeconds(a, '100m', '200m') },
  gap200: { label: '400m −（200m × 2）', hint: '越大代表有速度但撐不住，可加強速度耐力', missing: '需要 200m、400m PB', valueOf: (a) => gapSeconds(a, '200m', '400m') },
  gap400: { label: '400m 到 800m 的速度落差', hint: '落差大，先補有氧與耐受；落差小，先補速度', missing: '需要 400m、800m PB', valueOf: (a) => speedDrop(a, '400m', '800m') },
  gap800: { label: '800m 到 1500m 的速度落差', hint: '落差大，先補有氧；落差小，先補速度', missing: '需要 800m、1500m PB', valueOf: (a) => speedDrop(a, '800m', '1500m') },
  gap1500: { label: '1500m 到 3000m 的速度落差', hint: '落差大，先補閾值與跑量', missing: '需要 1500m、3000m PB', valueOf: (a) => speedDrop(a, '1500m', '3000m') },
  markHurdle: { label: '欄間步點', hint: '看節奏是否穩定', missing: '尚未記錄', valueOf: markText('hurdle') },
  markLongJump: { label: '助跑步點', hint: '最後 10m 的速度可解釋約 76% 的跳遠距離差異', missing: '尚未記錄', valueOf: markText('longJump') },
  markHighJump: { label: '助跑步點', hint: '看弧線與起跳點是否穩定', missing: '尚未記錄', valueOf: markText('highJump') },
};

/** 選手主項要看的指標與目前的值；value 為 null 表示資料不足 */
export function indicatorsFor(athlete) {
  const profile = eventProfileOf(athlete?.mainEvent);
  if (!profile) return null;
  const metrics = computeAthleteMetrics(athlete);
  const pb = resolvePbSpeed('PB_MAIN', athlete);
  return {
    profile,
    pbText: pb.v ? pb.markText || formatAthleticMark(1 / pb.v) : null,
    items: profile.indicators.map((id) => {
      const { label, hint, missing, valueOf } = INDICATORS[id];
      return { id, label, hint, missing, value: valueOf(athlete, metrics) };
    }),
  };
}

const FIT_ORDER = ['core', 'support', 'other'];

/** 這堂課的內容，對每個項目的選手是重點、輔助，還是用不太到 */
export function eventFitOf(types = [], athletes = []) {
  const rows = new Map();
  for (const athlete of athletes) {
    const profile = eventProfileOf(athlete.mainEvent);
    if (!profile) continue;
    if (!rows.has(profile.id)) {
      const fit = types.some((t) => profile.core.includes(t)) ? 'core' : types.some((t) => profile.support.includes(t)) ? 'support' : 'other';
      rows.set(profile.id, { id: profile.id, label: profile.label, fit, count: 0 });
    }
    rows.get(profile.id).count += 1;
  }
  return [...rows.values()].sort((a, b) => FIT_ORDER.indexOf(a.fit) - FIT_ORDER.indexOf(b.fit));
}
