/**
 * 程式索引：先搜摘要，再只讀要改的那一段。
 *   npm run -s map -- find 練後回報 補送          搜檔案和函式
 *   npm run -s map -- show 檔案                   檔案大綱（不印內容）
 *   npm run -s map -- show 檔案#函式              只印那一段，附上它用到的介面
 *   npm run -s map -- uses 檔案#函式              找齊所有用到它的地方（改計算、測驗、課表前一定要跑）
 *   npm run -s map -- tree src/features           資料夾裡有什麼
 * 檔案可以只寫檔名；也可以寫「檔案:行號」。
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, dependentsOf, isTest, loadIndex, resolveExport, resolvePath, usesOf } from './graph.mjs';
import { readLabels, search } from './search.mjs';

const MAX_LINES = 300; // 一次最多印幾行（起始值）；要更多加 --all
const cut = (text, max) => (text.length > max ? `${text.slice(0, max)}…` : text);
const fail = (message) => {
  console.error(message);
  process.exit(1);
};

const args = process.argv.slice(2);
const flags = new Set(args.filter((a) => a.startsWith('--')));
const [command, ...rest] = args.filter((a) => !a.startsWith('--'));
if (!['find', 'show', 'uses', 'tree'].includes(command) || (command !== 'tree' && !rest.length)) {
  fail(/\/\*\*\n([\s\S]*?)\*\//.exec(readFileSync(new URL(import.meta.url), 'utf8'))[1].replace(/^ \* ?/gm, ''));
}

const { files, sources } = loadIndex();
const names = Object.keys(files);
const { labels } = readLabels(readFileSync(join(ROOT, 'CLAUDE.md'), 'utf8'), names);

const summary = (node, max = 60) => cut(node.comment || node.text || '', max);
const fileSummary = (file) => summary(files[file], 90) || [...(labels[file] || [])].join('、');
const symbolLine = (s) => `  ${s.start}-${s.end} ${s.exported ? '*' : ' '}${s.name}${summary(s) ? `｜${summary(s)}` : ''}`;

function pickTarget(input) {
  const [, path, symbol, line] = /^([^#:]+)(?:#([\w$.]+)|:(\d+))?$/.exec(input) || fail(`看不懂「${input}」，請寫成 檔案、檔案#函式 或 檔案:行號`);
  let hits = names.filter((f) => f === path);
  if (!hits.length) hits = names.filter((f) => f.endsWith(`/${path}`) || f.replace(/\.\w+$/, '').endsWith(`/${path}`));
  if (!hits.length && !symbol && !line) {
    // 只給函式名稱
    const own = names.flatMap((f) => files[f].symbols.filter((s) => s.name === path || s.name.endsWith(`.${path}`)).map((s) => ({ file: f, symbol: s })));
    const main = own.filter((o) => !isTest(o.file));
    const list = main.length ? main : own;
    if (list.length === 1) return list[0];
    if (list.length) fail(`有 ${list.length} 個「${path}」，請指定：\n${list.map((o) => `  ${o.file}#${o.symbol.name}`).join('\n')}`);
  }
  if (!hits.length) fail(`找不到「${path}」，先用 find 搜`);
  if (hits.length > 1) fail(`有 ${hits.length} 個檔案符合，請寫完整一點：\n${hits.map((h) => `  ${h}`).join('\n')}`);
  let file = hits[0];
  if (line) {
    const around = files[file].symbols.filter((s) => s.start <= line && s.end >= line).sort((a, b) => a.end - a.start - (b.end - b.start));
    return { file, symbol: around[0] || fail(`${file} 第 ${line} 行不在任何函式裡，請直接讀那幾行`) };
  }
  if (!symbol) return { file };
  const find = (f, name) => files[f].symbols.find((s) => s.name === name) || files[f].symbols.find((s) => s.name.endsWith(`.${name}`));
  let hit = find(file, symbol);
  const origin = resolveExport(files, file, symbol);
  if (origin && (origin.file !== file || !hit)) {
    file = origin.file;
    hit = find(file, origin.name);
  }
  return hit ? { file, symbol: hit } : fail(`${file} 裡沒有「${symbol}」。這個檔有：\n${files[file].symbols.map(symbolLine).join('\n')}`);
}

function outline(file) {
  const f = files[file];
  const { direct, via } = dependentsOf(files, file);
  const app = direct.filter((x) => !isTest(x));
  const tests = [...direct, ...via].filter(isTest);
  const uses = [...new Set(f.imports.map((i) => resolvePath(files, file, i.spec)).filter(Boolean))];
  console.log(`${file}（${f.lines} 行）${fileSummary(file)}`);
  if (labels[file]) console.log(`功能：${[...labels[file]].join('、')}`);
  console.log(`引用 ${uses.length} 個：${uses.join('、') || '無'}`);
  console.log(`被 ${app.length} 個引用：${app.join('、') || '無'}`);
  if (via.some((x) => !isTest(x))) console.log(`經過轉出檔用到它：${via.filter((x) => !isTest(x)).join('、')}`);
  console.log(`相關測試 ${tests.length} 個：${tests.join('、') || '無'}`);
  const forwards = Object.entries(f.exports).filter(([, e]) => e.spec);
  if (forwards.length) console.log(`轉出：${forwards.map(([n, e]) => `${n}（${e.spec}）`).join('、')}`);
  if (f.stars.length) console.log(`整個轉出：${f.stars.join('、')}`);
  console.log(`內容（* 是給別的檔案用的）：\n${f.symbols.map(symbolLine).join('\n')}`);
}

function showSymbol(file, s) {
  const f = files[file];
  const lines = sources[file].split('\n');
  let from = s.start;
  while (from > 1 && /^\s*(\/\/|\/\*|\*|--)/.test(lines[from - 2])) from -= 1;
  const size = s.end - from + 1;
  const last = flags.has('--all') || size <= MAX_LINES ? s.end : from + MAX_LINES - 1;
  console.log(`${file}#${s.name}（第 ${from}-${s.end} 行，全檔 ${f.lines} 行）`);
  for (let n = from; n <= last; n += 1) console.log(`${n}\t${lines[n - 1]}`);
  if (last < s.end) {
    const inner = f.symbols.filter((x) => x.name.startsWith(`${s.name}.`));
    console.log(`…還有 ${s.end - last} 行沒印。加 --all 印完，或只看其中一段：\n${inner.map(symbolLine).join('\n')}`);
  }
  // 它用到的專案內函式：只給簽名和摘要，不給內容
  const seen = new Set();
  const used = [];
  const usedHere = (name) => (f.names[name] || []).some((l) => l >= s.start && l <= s.end);
  for (const i of f.imports) {
    if (!i.name || i.name === '*' || !usedHere(i.local)) continue;
    const hit = resolveExport(files, resolvePath(files, file, i.spec), i.name);
    const sym = hit && files[hit.file].symbols.find((x) => x.name === hit.name);
    if (sym) used.push([hit.file, sym]);
  }
  for (const x of f.symbols) {
    const own = x.start >= s.start && x.end <= s.end;
    const holder = s.start >= x.start && s.end <= x.end;
    const sibling = !x.name.includes('.') || x.name.split('.')[0] === s.name.split('.')[0];
    if (!own && !holder && sibling && usedHere(x.name.split('.').pop())) used.push([file, x]);
  }
  const text = used.filter(([a, x]) => !seen.has(`${a}#${x.name}`) && seen.add(`${a}#${x.name}`)).map(([a, x]) => `  ${a === file ? '本檔' : a}:${x.start} ${cut(x.sig, 200)}${x.comment ? `｜${cut(x.comment, 80)}` : ''}`);
  if (text.length) console.log(`用到的介面：\n${text.join('\n')}`);
  const holder = s.name.includes('.') && f.symbols.find((x) => x.name === s.name.split('.')[0]);
  if (holder) console.log(`外層：${holder.start} ${holder.sig}`);
}

const spots = (list) => list.map((u) => `  ${u.file}:${u.lines.join(',')}`).join('\n');

if (command === 'find') {
  const hits = search(files, labels, rest.join(' '), { tests: flags.has('--tests') });
  if (!hits.length) fail('沒有找到。換個說法，或用 git grep 找畫面上的原文');
  for (const h of hits) {
    console.log(`${h.file}（${files[h.file].lines} 行）${fileSummary(h.file)}`);
    if (h.symbols.length) console.log(h.symbols.map(symbolLine).join('\n'));
  }
} else if (command === 'show') {
  for (const input of rest) {
    const t = pickTarget(input);
    if (t.symbol) showSymbol(t.file, t.symbol);
    else outline(t.file);
  }
} else if (command === 'uses') {
  const t = pickTarget(rest[0]);
  if (!t.symbol) {
    const { direct, via } = dependentsOf(files, t.file);
    console.log(`直接引用 ${t.file} 的 ${direct.length} 個檔案：\n${direct.map((x) => `  ${x}`).join('\n') || '  無'}`);
    if (via.length) console.log(`經過轉出檔用到它的 ${via.length} 個檔案：\n${via.map((x) => `  ${x}`).join('\n')}`);
    console.log('要看用在哪幾行，請指定函式：uses 檔案#函式');
  } else {
    const { sure, maybe, renamed } = usesOf(files, t.file, t.symbol.name);
    console.log(`${t.file}#${t.symbol.name}（第 ${t.symbol.start} 行）`);
    console.log(`確定用到的 ${sure.length} 個檔案：\n${spots(sure) || '  無'}`);
    console.log(`同名、要看過才知道的 ${maybe.length} 個檔案（useApp() 拿的、屬性、字串、資料庫、測試）：\n${spots(maybe) || '  無'}`);
    if (renamed.length) console.log(`換了名字傳出去，要用新名字再找一次：\n${renamed.map((r) => `  ${r.file}:${r.line} 叫 ${r.to}`).join('\n')}`);
  }
} else {
  const dir = (rest[0] || 'src').replace(/\/$/, '');
  const inside = names.filter((f) => f.startsWith(`${dir}/`) && (flags.has('--tests') || !isTest(f)));
  const direct = inside.filter((f) => !f.slice(dir.length + 1).includes('/'));
  const folders = {};
  for (const f of inside) if (!direct.includes(f)) (folders[f.slice(dir.length + 1).split('/')[0]] ||= []).push(f);
  if (!inside.length) fail(`${dir} 裡沒有程式檔`);
  for (const [d, list] of Object.entries(folders)) {
    const tags = [...new Set(list.flatMap((f) => [...(labels[f] || [])]))];
    console.log(`${dir}/${d}/（${list.length} 個檔）${cut(tags.join('、'), 60)}`);
  }
  for (const f of direct) console.log(`${f}（${files[f].lines} 行）${cut(fileSummary(f), 70)}`);
}
