/**
 * 打一行字變成一段跑步課：5x600 3000配速、2x(4x200) 800配速 休75秒 組休3分、Flying 20m x 5、3x8分 閾值。
 * 看不懂回 { ok: false }；看得懂但少了強度，回 needsPace 或 needsBase，由畫面請教練點一下，不自己猜。
 */
import { parseRunText } from './runTextParser';
import { createEmptyBlock } from '../../domain/workouts/workoutModel';

const PB_GROUP = { 100: 'sprint', 200: 'sprint', 400: 'sprint', 800: 'distance', 1500: 'distance', 3000: 'distance', 5000: 'distance' };
const PACE = /@?\s*(?<!\d)(100|200|400|800|1500|3000|5000)\s*m?\s*(?:比賽)?配速/i;
const ZONES = [
  { re: /速度耐力/, mode: 'PB_100m', low: 90, high: 94, group: 'sprint', label: '速度耐力' },
  { re: /閾值|門檻|(?<![a-z])lt(?![a-z])/i, mode: 'MAS', low: 85, high: 90, group: 'distance', label: '閾值' },
  { re: /輕鬆跑?|恢復跑?|慢跑|easy/i, mode: 'MAS', low: 65, high: 75, group: 'distance', label: '輕鬆跑' },
  { re: /節奏跑?|tempo/i, mode: 'PB_200m', low: 65, high: 72, group: 'sprint', label: '節奏跑' },
  { re: /全速|全力|最高速度?|衝刺/i, mode: 'MSS', low: 96, high: 100, group: 'sprint', label: '全速' },
];
const FLY = /(?:飛躍跑?|fly(?:ing)?)(?:\s*run)?/i;

/** 「85% 是什麼的 85%？」與「照什麼配速跑？」的選項 */
export const BASE_CHOICES = [
  { mode: 'PB_100m', label: '100m 成績' }, { mode: 'PB_200m', label: '200m 成績' }, { mode: 'PB_400m', label: '400m 成績' },
  { mode: 'PB_800m', label: '800m 成績' }, { mode: 'PB_1500m', label: '1500m 成績' }, { mode: 'PB_3000m', label: '3000m 成績' }, { mode: 'MSS', label: '最高速度' },
];
export const PACE_CHOICES = ['800配速', '1500配速', '3000配速', '閾值', '節奏跑', '輕鬆跑', '全速'];

/** 常用的八種，點了就填進輸入框，數字可以再改 */
export const QUICK_TEMPLATES = [
  { label: '起跑衝刺', text: '4x30m 全速' },
  { label: 'Flying Run', text: 'Flying 20m x 4' },
  { label: '速度耐力', text: '2x(3x60m) 速度耐力 休2分 組休8分' },
  { label: '800m 專項', text: '2x(4x200) 800配速' },
  { label: '間歇', text: '5x600 3000配速' },
  { label: '閾值', text: '3x8分 閾值 休1分' },
  { label: '節奏跑', text: '8x100 節奏跑 休1分' },
  { label: '輕鬆跑', text: '30分 輕鬆跑' },
];

const amount = (s) => (s.unit === 'time' ? (s.durationSec % 60 ? `${s.durationSec} 秒` : `${s.durationSec / 60} 分`) : `${s.distanceM}m`);
const groupOf = (mode) => (mode === 'MSS' ? 'sprint' : PB_GROUP[Number(/PB_(\d+)m/.exec(mode)?.[1])] || 'distance');

export function parseQuickEntry(input, { base = '' } = {}) {
  let text = String(input || '').normalize('NFKC').trim();
  if (!text) return { ok: false };

  const fly = FLY.test(text);
  if (fly) text = text.replace(FLY, ' ');
  const pace = PACE.exec(text);
  let zone = null;
  if (pace) {
    zone = { mode: `PB_${pace[1]}m`, low: 98, high: 102, group: PB_GROUP[pace[1]], label: `${pace[1]}m 配速` };
    text = text.replace(pace[0], ' ');
  } else {
    zone = ZONES.find((z) => z.re.test(text)) || null;
    if (zone) text = text.replace(zone.re, ' ');
  }
  if (fly && !pace) zone = { mode: 'MSS', low: 96, high: 100, group: 'sprint', label: '' };
  // 「Flying 20m x 5」助跑距離可以寫在括號裡，不算進全速段
  const parsed = parseRunText(text.replace(/\((?:助跑|前面)[^)]*\)/g, ' ').replace(/(?:趟|次)(?=\s|$)/g, ''));
  if (!parsed.ok || parsed.steps.some((s) => s.unit === 'dist' && s.distanceM > 10000)) return { ok: false };

  const hasPct = parsed.steps.some((s) => s.lowPct !== undefined);
  const mode = base || zone?.mode || '';
  const needsBase = hasPct && !mode;
  const needsPace = !hasPct && !mode;
  const usedMode = mode || 'MAS';
  const low = zone?.low ?? 100;
  const high = zone?.high ?? 100;
  const group = zone?.group || groupOf(usedMode);
  const block = createEmptyBlock('run', { sprint: group === 'sprint' });

  const steps = parsed.steps.map((s) => ({
    unit: s.unit, distanceM: s.distanceM ?? 400, durationSec: s.durationSec ?? 60, reps: s.reps, kind: s.kind, mode: usedMode,
    lowPct: s.lowPct ?? low, highPct: s.highPct ?? high, restSec: s.restSec ?? null,
  }));
  const { sets } = parsed;
  const body = steps.length > 1 ? steps.map((s) => `${s.reps > 1 ? `${s.reps}×` : ''}${amount(s)}`).join('-') : `${steps[0].reps > 1 ? `${steps[0].reps}×` : ''}${amount(steps[0])}`;
  const suggestedName = `${fly ? 'Flying ' : ''}${sets > 1 ? `${sets} 組 ` : ''}${body}${zone?.label ? ` ${zone.label}` : ''}`;
  const common = { ...block, title: suggestedName, fly, sets, intensityMode: usedMode, setRestSec: parsed.setRestSec ?? (sets > 1 ? block.setRestSec : 0) };
  const meta = { ok: true, suggestedName, groupIds: [group], needsBase, needsPace };

  if (steps.length === 1) {
    const [s] = steps;
    const given = s.restSec !== null;
    return { ...meta, block: { ...common, unit: s.unit, distanceM: s.distanceM, durationSec: s.durationSec, reps: s.reps, lowPct: s.lowPct, highPct: s.highPct, restAuto: !given && s.reps * sets > 1, repRestSec: given ? s.restSec : s.reps * sets > 1 ? block.repRestSec : 0 } };
  }
  return { ...meta, block: { ...common, runMode: 'compound', distanceM: steps[0].distanceM, reps: 1, lowPct: steps[0].lowPct, highPct: steps[0].highPct, restAuto: !parsed.restGiven, steps } };
}
