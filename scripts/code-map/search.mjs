/**
 * 用中文或英文搜摘要。算法是 BM25（常見的關鍵字排序）：中文拆成兩個字一組，英文依大小寫拆開。
 * 全部在本機算，不連外、不用金鑰。它認字不認意思，所以另外把 CLAUDE.md 功能表的中文名稱掛到對應的檔案上。
 */
import { isTest } from './graph.mjs';

/** 平常的說法 → 程式裡的說法。搜不到、最後靠別的字找到時，把那組字加進來。 */
const SAME = [
  ['沒網路', '斷線', '離線', 'offline'],
  ['忘記密碼', '密碼', '登入碼', 'pin'],
  ['跨欄', '欄架', 'hurdle'],
  ['跳高', 'highjump'],
  ['顏色', '配色', '主題', 'theme', 'palette'],
  ['救回', '復原', '還原', '垃圾桶', 'trash'],
  ['重量', '肌力', '最大肌力', 'strength', 'resistance'],
  ['秒數', '配速', 'pace'],
  ['推播', '提醒', 'push', 'reminder'],
  ['動態島', '安全區', 'safe area'],
  ['請假', 'leave'],
  ['手錶', 'garmin'],
  ['上下移', '移動', 'move'],
  ['全能', 'combined'],
  ['同意書', 'consent'],
  ['日誌', 'journal'],
  ['週期', 'periodization'],
  ['測驗', 'testing', 'assessment'],
];
/** 查詢的字，加上同義字。同義字的分數打折（起始值 0.5），原本的字優先。 */
export function expandQuery(query) {
  const own = new Set(tokenize(query));
  const weights = new Map([...own].map((t) => [t, 1]));
  for (const group of SAME) {
    if (!group.some((w) => (/[a-z]/.test(w) ? tokenize(w).every((t) => own.has(t)) : query.includes(w)))) continue;
    for (const t of group.flatMap(tokenize)) if (!weights.has(t)) weights.set(t, 0.5);
  }
  return weights;
}

export function tokenize(text) {
  const out = [];
  for (const run of text.match(/[\u3400-\u9fff]+|[A-Za-z0-9]+/g) || []) {
    if (/[\u3400-\u9fff]/.test(run)) {
      if (run.length === 1) out.push(run);
      for (let i = 0; i < run.length - 1; i += 1) out.push(run.slice(i, i + 2));
    } else {
      const parts = run.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2').split(' ');
      for (const p of parts) out.push(p.toLowerCase());
      if (parts.length > 1) out.push(run.toLowerCase());
    }
  }
  return out;
}

/** 讀 CLAUDE.md 的表格：「| 功能 | `路徑`… |」→ 每個檔案屬於哪些功能。對不上的路徑放在 missing。 */
export function readLabels(markdown, fileNames) {
  const labels = {};
  const missing = [];
  for (const row of markdown.split('\n')) {
    const m = /^\| ([^|]+) \| (.*) \|$/.exec(row);
    if (!m || !/`(src|netlify|supabase)\//.test(m[2])) continue;
    let dir = '';
    for (const [, token] of m[2].matchAll(/`([^`]+)`/g)) {
      if (!/^[\w./*-]+$/.test(token) || !/[./]/.test(token)) continue;
      const full = /^(src|netlify|supabase)\//.test(token);
      const bases = full ? [''] : [dir, dir.replace(/[^/]+\/$/, '')];
      const hits = bases.map((b) => {
        const path = b + token;
        const re = new RegExp(`^${path.replace(/[.]/g, '\\.').replace(/\*/g, '[^/]*')}${path.endsWith('/') ? '' : '$'}`);
        return fileNames.filter((f) => re.test(f));
      }).find((h) => h.length);
      if (full) dir = token.replace(/[^/]*$/, '');
      if (hits) for (const f of hits) (labels[f] ||= new Set()).add(m[1].trim());
      else if (full) missing.push(token);
    }
  }
  return { labels, missing };
}

function score(docs, query) {
  const df = new Map();
  for (const d of docs) for (const t of d.tf.keys()) df.set(t, (df.get(t) || 0) + 1);
  const avg = docs.reduce((n, d) => n + d.len, 0) / docs.length || 1;
  // k1、b 是 BM25 的常用預設值
  const k1 = 1.2;
  const b = 0.75;
  for (const d of docs) {
    d.score = 0;
    for (const [t, weight] of query) {
      const tf = d.tf.get(t);
      if (tf) d.score += weight * Math.log(1 + (docs.length - df.get(t) + 0.5) / (df.get(t) + 0.5)) * ((tf * (k1 + 1)) / (tf + k1 * (1 - b + (b * d.len) / avg)));
    }
  }
}

function makeDoc(ref, fields) {
  const tf = new Map();
  let len = 0;
  for (const [text, weight] of fields) {
    for (const t of tokenize(text)) {
      tf.set(t, (tf.get(t) || 0) + weight);
      len += weight;
    }
  }
  return { ...ref, tf, len };
}

/** 找最相關的檔案，每個檔案附上最相關的幾個函式。名稱、註解的權重比內文高（權重是起始值）。 */
export function search(files, labels, query, { limit = 6, tests = false } = {}) {
  const terms = expandQuery(query);
  const fileDocs = [];
  const symbolDocs = [];
  for (const [file, f] of Object.entries(files)) {
    if ((!tests && isTest(file)) || file.startsWith('scripts/')) continue;
    fileDocs.push(makeDoc({ file }, [[file, 3], [[...(labels[file] || [])].join(' '), 3], [f.comment, 3], [f.symbols.map((s) => `${s.name} ${s.comment}`).join(' '), 1], [f.text, 1]]));
    for (const s of f.symbols) symbolDocs.push(makeDoc({ file, symbol: s }, [[s.name, 3], [s.comment, 3], [s.sig, 1], [s.text, 1]]));
  }
  score(fileDocs, terms);
  score(symbolDocs, terms);
  const best = new Map();
  for (const d of symbolDocs) if (d.score > 0) best.set(d.file, [...(best.get(d.file) || []), d]);
  return fileDocs
    .map((d) => {
      const symbols = (best.get(d.file) || []).sort((x, y) => y.score - x.score).slice(0, 3);
      return { file: d.file, score: d.score + (symbols[0]?.score || 0), symbols: symbols.map((s) => s.symbol) };
    })
    .filter((d) => d.score > 0)
    .sort((x, y) => y.score - x.score)
    .slice(0, limit);
}
