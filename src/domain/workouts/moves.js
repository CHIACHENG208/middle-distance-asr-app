/** 熱身、活動、收操的動作清單：一行一個動作，量的單位可以是下、公尺、秒、分 */
export const MOVE_UNITS = [
  { id: 'reps', label: '下' },
  { id: 'per_side', label: '下/邊' },
  { id: 'm', label: '公尺' },
  { id: 'seconds', label: '秒' },
  { id: 'sec_side', label: '秒/邊' },
  { id: 'min', label: '分' },
];
const UNIT = Object.fromEntries(MOVE_UNITS.map((u) => [u.id, u.label]));
const JOG_MPS = 2.7; // 熱身慢跑約每公里 6 分多；只用來估時間和分鐘制的距離
const n = (v) => Math.max(0, Number(v) || 0);

let seq = 0;
export const newMove = (over = {}) => ({ id: `mv-${Date.now().toString(36)}-${(seq += 1)}`, name: '', sets: 1, amount: 10, unit: 'reps', run: false, cue: '', ...over });

export const isMovesOnly = (blocks = []) => blocks.length > 0 && blocks.every((b) => b.type === 'moves');
/** 整份都是平常的補強（拉力帶、基本操、推牆） */
export const isSuppOnly = (blocks = []) => blocks.length > 0 && blocks.every((b) => b.type === 'supp');

/** 「2×20 公尺」「10 分」；沒寫量就不顯示 */
export function moveDose(it) {
  if (!n(it.amount)) return n(it.sets) > 1 ? `${it.sets} 組` : '';
  return `${n(it.sets) > 1 ? `${it.sets}×` : ''}${it.amount} ${UNIT[it.unit] || ''}`.trim();
}
export const moveText = (it) => [it.name, moveDose(it)].filter(Boolean).join(' ');

/** 跑的動作才算跑量 */
export function moveMeters(it) {
  if (!it.run) return 0;
  const total = Math.max(1, n(it.sets)) * n(it.amount);
  return it.unit === 'm' ? total : it.unit === 'min' ? total * 60 * JOG_MPS : it.unit === 'seconds' ? total * JOG_MPS : 0;
}
function moveSeconds(it) {
  const sets = Math.max(1, n(it.sets));
  const amount = n(it.amount);
  if (!amount) return 120; // 只寫名稱的動作，以兩分鐘估
  const each = { m: it.run ? amount / JOG_MPS : amount / 1.2, min: amount * 60, seconds: amount, sec_side: amount * 2, per_side: amount * 4, reps: amount * 2 }[it.unit] || 0;
  return sets * each + (sets - 1) * 20 + 15;
}
export function summarizeMoves(items = []) {
  const named = items.filter((it) => String(it.name || '').trim());
  return { meters: Math.round(named.reduce((s, it) => s + moveMeters(it), 0)), minutes: named.length ? Math.max(1, Math.round(named.reduce((s, it) => s + moveSeconds(it), 0) / 60)) : 0 };
}

const isRun = (name) => /慢跑|漸速|輕鬆跑|緩和跑|走跑/.test(name);

/** 一行熱身文字拆成動作，例如「慢跑 2000m + 馬克操 + 4×60m 漸速跑」。看不懂的量就只留名稱 */
export function movesFromText(text = '') {
  return String(text).split(/[+＋→、；;\n]/).map((s) => s.trim()).filter(Boolean).map((part) => {
    let m = /(\d+)\s*[×xX*]\s*(\d+)\s*(m|公尺|秒|下|次|分鐘|分)/.exec(part);
    let sets = 1;
    let amount = 0;
    let word = '';
    if (m) [, sets, amount, word] = m;
    else {
      m = /(\d+(?:\.\d+)?)\s*(km|公里|m|公尺|秒|下|次|分鐘|分)/.exec(part);
      if (m) [, amount, word] = m;
    }
    const name = (m ? part.replace(m[0], ' ') : part).replace(/\s+/g, ' ').trim() || part;
    const unit = /^(km|公里|m|公尺)$/.test(word) ? 'm' : word === '秒' ? 'seconds' : /^分/.test(word) ? 'min' : 'reps';
    return newMove({ name, sets: Number(sets), amount: Number(amount) * (/^(km|公里)$/.test(word) ? 1000 : 1), unit, run: isRun(name) });
  });
}
