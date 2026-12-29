/**
 * 黃金測試的文字格式：把結果攤平成「一行一個欄位」，失敗時直接看得出是哪個欄位。
 *
 * 規則
 * - 欄位照名稱排序，所以只是換了物件裡的書寫順序不算改變；陣列順序有意義，照原樣。
 * - 小數留 9 位有效數字：足以抓到任何真的改動，又不會因為 Node 版本不同、最後一位捨入不同而失敗。
 * - NaN 照字面寫出來，和 null 分得開（JSON 會把它們混在一起）。
 * - 物件裡值是 undefined 的欄位等於沒有這個欄位，不記（存檔時本來就會消失）。
 * - 只含簡單值、又夠短的小物件寫在同一行。
 */
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { expect } from 'vitest';

const INLINE_MAX = 150;

function scalar(v) {
  if (v === undefined) return 'undefined';
  if (typeof v === 'number') {
    if (Object.is(v, -0)) return '0';
    return Number.isFinite(v) && !Number.isInteger(v) ? String(Number(v.toPrecision(9))) : String(v);
  }
  if (typeof v === 'function') return '[函式]';
  return JSON.stringify(v);
}

const isScalar = (v) => v === null || typeof v !== 'object';
const keysOf = (v) => Object.keys(v).filter((k) => v[k] !== undefined).sort();
const isText = (v) => typeof v === 'string' && v.includes('\n');

function inlineOf(v) {
  if (Array.isArray(v)) return v.every((x) => isScalar(x) && !isText(x)) ? `[${v.map(scalar).join(', ')}]` : null;
  const keys = keysOf(v);
  return keys.every((k) => isScalar(v[k]) && !isText(v[k])) ? `{${keys.map((k) => `${k}: ${scalar(v[k])}`).join(', ')}}` : null;
}

/** 攤平成 [[欄位路徑, 文字], …]。skip 收到路徑，回傳 true 的欄位不記 */
export function flatten(value, path = '', skip = () => false, out = []) {
  if (skip(path)) return out;
  if (value instanceof Date) out.push([path, `日期 ${value.toISOString()}`]);
  else if (value instanceof Map) flatten([...value.entries()], path, skip, out);
  else if (value instanceof Set) flatten([...value], path, skip, out);
  else if (isText(value)) value.split('\n').forEach((line, i) => out.push([`${path}.第${String(i + 1).padStart(2, '0')}行`, line]));
  else if (isScalar(value)) out.push([path, scalar(value)]);
  else {
    const entries = Array.isArray(value) ? value.map((v, i) => [`[${i}]`, v]) : keysOf(value).map((k) => [path ? `.${k}` : k, value[k]]);
    const inline = path && entries.every(([k]) => !skip(path + k)) ? inlineOf(value) : null;
    if (inline !== null && (inline.length <= INLINE_MAX || !entries.length)) out.push([path, inline]);
    else entries.forEach(([k, v]) => flatten(v, path + k, skip, out));
  }
  return out;
}

export const linesOf = (value, path = '', skip = undefined) => flatten(value, path, skip).map(([k, v]) => `${k} = ${v}`);

/** 選手 × 狀態的組合名稱：全部相同寫「全部」，否則寫「甲乙·一般」這種 */
function labelOf(hits, athletes, states) {
  const has = (a, s) => hits.has(`${a}|${s}`);
  if (hits.size === athletes.length * states.length) return '全部';
  const byStates = new Map(); // 狀態組合 → 選手
  for (const a of athletes) {
    const key = states.filter((s) => has(a, s)).join('＋');
    if (key) byStates.set(key, (byStates.get(key) || '') + a);
  }
  return [...byStates].map(([s, a]) => [s, a.length === athletes.length ? '全部' : a])
    .map(([s, who]) => (s === states.join('＋') ? who : `${who}·${s}`)).join('、');
}

/**
 * 同一份課、好幾位選手和狀態的結果合在一起寫；數值一樣的只寫一行，行首標是誰。
 * results：[{ athlete: '甲', state: '一般', value }]
 */
export function groupedLines(results, { skip } = {}) {
  const athletes = [...new Set(results.map((r) => r.athlete))];
  const states = [...new Set(results.map((r) => r.state))];
  const fields = new Map(); // 路徑 → (文字 → 組合)
  for (const r of results) {
    for (const [path, text] of flatten(r.value, '', skip)) {
      if (!fields.has(path)) fields.set(path, new Map());
      const texts = fields.get(path);
      if (!texts.has(text)) texts.set(text, new Set());
      texts.get(text).add(`${r.athlete}|${r.state}`);
    }
  }
  // 不同選手的欄位可能不一樣多，排序後位置才固定
  const order = new Intl.Collator('en', { numeric: true }).compare;
  return [...fields.keys()].sort((a, b) => order(a, b) || (a < b ? -1 : 1)).flatMap((path) =>
    [...fields.get(path)].map(([text, hits]) => `[${labelOf(hits, athletes, states)}] ${path} = ${text}`));
}

/** 只有明確加 -u 才准寫快照；平常（不管是不是 CI）少了檔案就失敗，不會自己補一份 */
const isUpdating = () => expect.getState().snapshotState?._updateSnapshot === 'all';

export async function matchGolden(lines, relPath) {
  const file = fileURLToPath(new URL(`./snapshots/${relPath}`, import.meta.url));
  if (!isUpdating() && !existsSync(file)) {
    throw new Error(`缺少快照 snapshots/${relPath}。確認結果正確後，用 npx vitest run src/__tests__/golden -u 產生。`);
  }
  await expect(`${lines.join('\n')}\n`).toMatchFileSnapshot(file);
}
