/** 讀整個專案、建索引、沿著引用找出「誰用到它」。索引放在 node_modules/.cache，不進版本庫。 */
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseCode, parseCss, parseSql } from './parse.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
export const ROOT = join(HERE, '../..');
const CACHE = join(ROOT, 'node_modules/.cache/code-map.json');
const CODE = /\.(jsx?|mjs)$/;
const EXTENSIONS = ['', '.js', '.jsx', '.mjs', '/index.js', '/index.jsx', '/index.mjs'];

export const isTest = (file) => /(^|\/)__tests__\/|\.(test|spec)\.\w+$/.test(file);
const sha = (text) => createHash('sha1').update(text).digest('hex');

/** 版本庫裡的檔案，加上剛新增還沒 commit 的。 */
export function readProject(root = ROOT) {
  const list = execFileSync('git', ['ls-files', '-co', '--exclude-standard', '-z'], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 26 });
  const files = {};
  for (const f of new Set(list.split('\0'))) {
    if (!f || !(CODE.test(f) || /\.(sql|css)$/.test(f)) || f.startsWith('supabase/archive/')) continue;
    if (existsSync(join(root, f))) files[f] = readFileSync(join(root, f), 'utf8');
  }
  return files;
}

/** 內容沒變的檔案直接用上次的結果，只重讀改過的，所以索引永遠跟程式一致。 */
export function loadIndex({ cache = true } = {}) {
  const sources = readProject();
  const version = sha(['parse.mjs', 'graph.mjs'].map((f) => readFileSync(join(HERE, f), 'utf8')).join(''));
  let old = { files: {} };
  if (cache) {
    try {
      const saved = JSON.parse(readFileSync(CACHE, 'utf8'));
      if (saved.version === version) old = saved;
    } catch { /* 還沒有索引，或寫到一半壞掉：重建 */ }
  }
  const files = {};
  let changed = Object.keys(old.files).length !== Object.keys(sources).length;
  for (const [name, source] of Object.entries(sources)) {
    const hash = sha(source);
    if (old.files[name]?.hash === hash) files[name] = old.files[name];
    else {
      files[name] = { hash, ...parseFile(name, source) };
      changed = true;
    }
  }
  if (cache && changed) {
    mkdirSync(dirname(CACHE), { recursive: true });
    writeFileSync(`${CACHE}.${process.pid}`, JSON.stringify({ version, files }));
    renameSync(`${CACHE}.${process.pid}`, CACHE);
  }
  return { files, sources };
}

function parseFile(name, source) {
  try {
    if (name.endsWith('.css')) return parseCss(source);
    return name.endsWith('.sql') ? parseSql(source) : parseCode(source);
  } catch (error) {
    throw new Error(`讀不懂 ${name}：${error.message}`);
  }
}

/** 給測試用：直接吃「檔名 → 原始碼」。 */
export function indexFrom(sources) {
  return { sources, files: Object.fromEntries(Object.entries(sources).map(([n, s]) => [n, parseFile(n, s)])) };
}

export function resolvePath(files, from, spec) {
  let base;
  if (/^\/?(src|netlify)\//.test(spec)) base = spec.replace(/^\//, '');
  else if (/^\.{1,2}\//.test(spec)) {
    const parts = from.split('/').slice(0, -1);
    for (const seg of spec.split(/[?#]/)[0].split('/')) {
      if (seg === '..') parts.pop();
      else if (seg !== '.' && seg !== '') parts.push(seg);
    }
    base = parts.join('/');
  } else return null;
  for (const ext of EXTENSIONS) if (Object.hasOwn(files, base + ext)) return base + ext;
  return null;
}

/** 從某個檔案拿某個名字，一路穿過「只轉出」的檔案，回傳真正寫在哪裡。 */
export function resolveExport(files, file, name, seen = new Set()) {
  if (!file || !files[file] || seen.has(`${file}#${name}`)) return null;
  seen.add(`${file}#${name}`);
  if (name === '*') return { file, name: '*' };
  const e = files[file].exports[name];
  if (e?.spec) return resolveExport(files, resolvePath(files, file, e.spec), e.name, seen);
  if (e) {
    const via = files[file].imports.find((i) => i.local === e.local);
    if (via) return resolveExport(files, resolvePath(files, file, via.spec), via.name, seen);
    return { file, name: e.local };
  }
  if (name === 'default') return null;
  for (const spec of files[file].stars) {
    const hit = resolveExport(files, resolvePath(files, file, spec), name, seen);
    if (hit) return hit;
  }
  return null;
}

/** 直接引用這個檔案的檔案（import、轉出、動態載入、測試裡 mock 的路徑都算）。 */
export function importersOf(files, target) {
  const out = [];
  for (const [file, f] of Object.entries(files)) {
    if (file !== target && f.paths.some((p) => resolvePath(files, file, p.spec) === target)) out.push(file);
  }
  return out;
}

/** 用到這個檔案的所有檔案，連「從轉出檔拿」的也算。via：不是直接引用的。 */
export function dependentsOf(files, target) {
  const direct = importersOf(files, target);
  const via = [];
  for (const [file, f] of Object.entries(files)) {
    if (file === target || direct.includes(file)) continue;
    const hit = f.imports.some((i) => {
      const from = resolvePath(files, file, i.spec);
      if (!from || !i.name) return false;
      const wanted = i.name === '*' ? Object.keys(files[from].exports) : [i.name];
      return wanted.some((n) => resolveExport(files, from, n)?.file === target);
    });
    if (hit) via.push(file);
  }
  return { direct, via };
}

/**
 * 找齊一個名字用在哪裡。
 * sure：順著 import 確定是同一個東西。
 * maybe：名字相同，但不是從 import 進來的（useApp() 拿的、元件屬性、物件欄位、字串、資料庫），要看過才知道。
 * 寧可多列，不可漏列。
 */
export function usesOf(files, target, symbol) {
  const short = symbol.split('.').pop();
  const nested = symbol.includes('.');
  const sure = [];
  const aliases = new Set([short]);
  const direct = {};
  if (!nested) {
    for (const [file, f] of Object.entries(files)) {
      const lines = new Set();
      for (const i of f.imports) {
        const from = resolvePath(files, file, i.spec);
        if (!from) continue;
        if (i.name === '*') {
          // import * as x：看它有沒有用到轉出的那個名字
          const outs = Object.keys(files[from].exports).concat(short);
          for (const out of new Set(outs)) {
            const hit = resolveExport(files, from, out);
            if (hit?.file === target && hit.name === symbol) (f.names[out] || []).forEach((l) => lines.add(l));
          }
          continue;
        }
        if (!i.name) continue;
        const hit = resolveExport(files, from, i.name);
        if (hit?.file === target && hit.name === symbol) {
          (f.names[i.local] || [i.line]).forEach((l) => lines.add(l));
          aliases.add(i.local);
        }
      }
      for (const [out, e] of Object.entries(f.exports)) {
        if (!e.spec) continue;
        const hit = resolveExport(files, file, out);
        if (hit?.file === target && hit.name === symbol) {
          (f.names[e.local || out] || []).forEach((l) => lines.add(l));
          if (out !== 'default') aliases.add(out);
        }
      }
      if (lines.size) direct[file] = lines;
    }
  }
  const own = files[target].symbols.find((s) => s.name === symbol);
  const inside = (files[target].names[short] || []).filter((l) => l !== own?.start);
  if (inside.length) direct[target] = new Set([...(direct[target] || []), ...inside]);
  for (const [file, lines] of Object.entries(direct)) sure.push({ file, lines: [...lines].sort((a, b) => a - b) });

  // 換了名字傳出去的，用新名字才找得到後面的人
  const renamed = sure.flatMap(({ file }) =>
    files[file].renames.filter((r) => aliases.has(r.from) && !aliases.has(r.to) && direct[file].has(r.line)).map((r) => ({ file, line: r.line, to: r.to }))
  );

  const maybe = [];
  for (const [file, f] of Object.entries(files)) {
    const lines = new Set();
    for (const name of aliases) {
      if (name === 'default') continue;
      for (const l of f.names[name] || []) if (!direct[file]?.has(l) && !(file === target && l === own?.start)) lines.add(l);
    }
    if (lines.size) maybe.push({ file, lines: [...lines].sort((a, b) => a - b) });
  }
  const order = (a, b) => isTest(a.file) - isTest(b.file) || a.file.localeCompare(b.file);
  return { sure: sure.sort(order), maybe: maybe.sort(order), renamed };
}
