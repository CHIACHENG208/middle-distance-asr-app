/** 跑步的負重與阻力：種類、文字、換算成每個人的公斤數 */
export const LOAD_KINDS = [
  { id: 'sled_pull', label: '拉雪橇', kg: true, dir: true, start: { unit: 'bw', value: 20 } },
  { id: 'sled_push', label: '推雪橇', kg: true, start: { unit: 'bw', value: 20 } },
  { id: 'vest', label: '負重背心', kg: true, start: { unit: 'kg', value: 3 } },
  { id: 'sandbag', label: '扛沙袋', kg: true, start: { unit: 'kg', value: 3 } },
  { id: 'chute', label: '阻力傘', start: { unit: 'level', level: '中' } },
  { id: 'band', label: '彈力繩或隊友拉', start: { unit: 'level', level: '中' } },
  { id: 'hill', label: '上坡', start: { unit: 'level', level: '中' } },
];
export const LOAD_LEVELS = { hill: ['緩', '中', '陡'], other: ['輕', '中', '重'] };
const KIND = new Map(LOAD_KINDS.map((k) => [k.id, k]));
export const loadKindOf = (load) => KIND.get(load?.kind) || null;

/** 選了負重方式時的起始內容 */
export const newLoad = (kind) => (KIND.has(kind) ? { kind, dir: 'fwd', ...KIND.get(kind).start } : null);

const round1 = (n) => Math.round(n * 10) / 10;

/** 這個人要用幾公斤；沒有體重資料就回 null，不猜 */
export function loadKgOf(load, athlete) {
  const value = Number(load?.value);
  if (!loadKindOf(load)?.kg || !(value > 0)) return null;
  if (load.unit === 'kg') return round1(value);
  const weight = Number(athlete?.weightKg);
  return load.unit === 'bw' && weight > 0 ? Math.round((weight * value) / 50) / 2 : null;
}

const nameOf = (load) => `${load.dir === 'back' ? '倒退' : ''}${loadKindOf(load).label}`;

/** 課表上的寫法，例如「拉雪橇 20% 體重」「上坡（陡）」 */
export function loadText(load) {
  const kind = loadKindOf(load);
  if (!kind) return '';
  if (!kind.kg) return `${nameOf(load)}${load.level ? `（${load.level}）` : ''}`;
  if (!(Number(load.value) > 0)) return nameOf(load);
  return `${nameOf(load)} ${load.value}${load.unit === 'kg' ? ' 公斤' : '% 體重'}`;
}

/** 給一位選手看的重量，例如「9 公斤」 */
export function loadAmountFor(load, athlete) {
  const kg = loadKgOf(load, athlete);
  if (kg !== null) return `${kg} 公斤`;
  return load?.unit === 'bw' && Number(load.value) > 0 && athlete?.id ? `${load.value}% 體重（還沒填體重）` : '';
}

// 負重後跑不到平地的速度。教練有填「比平常慢」就用它，否則用設計值
const SLOW = { hill: 0.72 };
export function loadSpeedFactor(load) {
  if (!loadKindOf(load)) return 1;
  const slow = Number(load.slowPct);
  return slow > 0 && slow < 90 ? 1 - slow / 100 : SLOW[load.kind] || 0.85;
}

/** 負重跑不看 PB 換算的秒數，改寫用力程度 */
export function loadEffortText(step) {
  const effort = step.kind === 'float' ? '放鬆跑' : step.highPct >= 95 ? '用全力' : `用 ${step.lowPct === step.highPct ? step.highPct : `${step.lowPct}–${step.highPct}`}% 的力`;
  const slow = Number(step.load?.slowPct);
  return slow > 0 ? `${effort}，比平常慢 ${slow}% 以內` : effort;
}
export const loadTargetFor = (step, athlete) => [loadAmountFor(step.load, athlete), loadEffortText(step)].filter(Boolean).join('，');
