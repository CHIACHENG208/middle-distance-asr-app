/**
 * 跳步的左右腳排法（純函式）。存在跳躍動作的 item.footPattern：
 *   { steps: [{ f: 'L' | 'R' | 'B', small?: true }], rel?: true, stand?: true }
 * - 只存「一輪」怎麼踩；總觸地次數仍以 item.value 為準，圖照 value 重複，兩邊不會對不起來。
 * - rel：L 是正腳（起跳腳）、R 是反腳，顯示時依選手的起跳腳換成左右。
 * - small：小跳（墊步），可以同腳也可以換腳。
 * - stand：從雙腳站立開始，站著那一下不算觸地。
 */
export const MAX_PATTERN_STEPS = 12;
export const MAX_DRAWN_STEPS = 12;

const FEET = new Set(['L', 'R', 'B']);
const ABS_LABEL = { L: '左', R: '右', B: '雙' };
const REL_LABEL = { L: '正', R: '反', B: '雙' };

const S = (text) => [...text].reduce((out, c) => {
  if (c === '.') out[out.length - 1].small = true;
  else out.push({ f: c });
  return out;
}, []);

export const FOOT_PRESETS = [
  { id: 'llrr', label: '左左右右', pattern: { steps: S('LLRR') } },
  { id: 'skip-same', label: '墊步（同腳）', pattern: { steps: S('LL.RR.') } },
  { id: 'skip-switch', label: '墊步（換腳）', pattern: { steps: S('LR.') } },
  { id: 'bound', label: '跨步跳', pattern: { steps: S('LR') } },
  { id: 'hop-l', label: '左腳單腳跳', pattern: { steps: S('L') } },
  { id: 'hop-r', label: '右腳單腳跳', pattern: { steps: S('R') } },
  { id: 'rel-6', label: '正正正反反正', pattern: { steps: S('LLLRRL'), rel: true } },
  { id: 'five', label: '立定五步跳', pattern: { steps: S('LRLRB'), stand: true } },
  { id: 'triple', label: '三級跳', pattern: { steps: S('LLRB'), rel: true } },
  { id: 'both', label: '雙腳跳', pattern: { steps: S('B') } },
];

/** 壞掉或空白的資料一律當成沒有排 */
export function normalizeFootPattern(raw) {
  if (!raw || !Array.isArray(raw.steps)) return null;
  const steps = raw.steps
    .filter((s) => FEET.has(s?.f))
    .slice(0, MAX_PATTERN_STEPS)
    .map((s) => (s.small ? { f: s.f, small: true } : { f: s.f }));
  if (!steps.length) return null;
  return { steps, ...(raw.rel ? { rel: true } : {}), ...(raw.stand ? { stand: true } : {}) };
}

/** 選手的起跳腳：基本資料優先，其次用跳高步點存的；都沒有回 null，不猜 */
export function takeoffFootOf(athlete) {
  const spec = athlete?.specialtyMetrics || {};
  const foot = spec.takeoffFoot || spec.techMarks?.highJump?.takeoffFoot;
  return foot === 'left' || foot === 'right' ? foot : null;
}

/** 正反腳換成這位選手的左右腳；不知道起跳腳就維持正反 */
export function resolveFootPattern(raw, athlete) {
  const p = normalizeFootPattern(raw);
  if (!p?.rel) return p;
  const foot = takeoffFootOf(athlete);
  if (!foot) return p;
  const swap = { L: 'R', R: 'L', B: 'B' };
  const { rel, ...rest } = p;
  return { ...rest, steps: foot === 'left' ? p.steps : p.steps.map((s) => ({ ...s, f: swap[s.f] })) };
}

export const footLabel = (f, rel = false) => (rel ? REL_LABEL : ABS_LABEL)[f] || '';

/** 照總次數重複後的每一步 */
export function expandFootPattern(pattern, contacts) {
  const p = normalizeFootPattern(pattern);
  const n = Math.max(0, Math.min(500, Math.round(Number(contacts) || 0)));
  return p ? Array.from({ length: n }, (_, i) => p.steps[i % p.steps.length]) : [];
}

/** 一組裡左右腳各踩幾次 */
export function countFeet(pattern, contacts) {
  const out = { L: 0, R: 0, B: 0 };
  for (const s of expandFootPattern(pattern, contacts)) out[s.f] += 1;
  return out;
}

/** 一組重複幾輪（至少 1） */
export const roundsOf = (pattern, contacts) =>
  Math.max(1, Math.round((Number(contacts) || 0) / Math.max(1, pattern?.steps?.length || 1)));

/** 「左左(小)右右(小)×2」；次數不是整數輪或單位是公尺時不寫 × */
export function footPatternText(pattern, { contacts = 0, unit = 'reps' } = {}) {
  const p = normalizeFootPattern(pattern);
  if (!p) return '';
  const body = p.steps.map((s) => `${footLabel(s.f, p.rel)}${s.small ? '(小)' : ''}`).join('');
  const rounds = Number(contacts) / p.steps.length;
  const times = unit !== 'm' && Number.isInteger(rounds) && rounds > 1 ? `×${rounds}` : '';
  return `${p.stand ? '站' : ''}${body}${times}`;
}

/** 教練直接打字：「左左右右×2」「左墊左右墊右」「正正正反反正」。看不懂回 null */
export function parseFootText(text = '') {
  let src = String(text).replace(/[\s,，、+＋\-→]/g, '').replace(/（/g, '(').replace(/）/g, ')');
  let times = 1;
  const m = /[×xX*](\d{1,2})$/.exec(src);
  if (m) {
    times = Math.max(1, Number(m[1]));
    src = src.slice(0, m.index);
  }
  const stand = src.startsWith('站');
  if (stand) src = src.slice(1);
  const token = /(墊|小)?([左右正反雙])腳?(\(小\))?/y;
  const steps = [];
  let abs = false;
  let rel = false;
  while (token.lastIndex < src.length) {
    const t = token.exec(src);
    if (!t) return null;
    if ('左右'.includes(t[2])) abs = true;
    if ('正反'.includes(t[2])) rel = true;
    const f = { 左: 'L', 正: 'L', 右: 'R', 反: 'R', 雙: 'B' }[t[2]];
    steps.push(t[1] || t[3] ? { f, small: true } : { f });
  }
  if (!steps.length || steps.length > MAX_PATTERN_STEPS || (abs && rel)) return null;
  return { pattern: normalizeFootPattern({ steps, rel, stand }), times };
}
