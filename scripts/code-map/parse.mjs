/**
 * 把一個檔案拆成節點：檔案本身、每個函式、元件、常數。只讀文字，不執行程式。
 * 摘要不另外寫：取程式旁邊的註解，沒有註解才取它畫面上的中文字，所以不會跟程式脫節。
 */
import { parse } from '@babel/parser';

const HAN = /[\u3400-\u9fff]/;
const WORD = /^[A-Za-z_$][\w$]*$/;
const SKIP = new Set(['loc', 'start', 'end', 'extra', 'leadingComments', 'trailingComments', 'innerComments']);
const FUNCTION = /^(FunctionDeclaration|FunctionExpression|ArrowFunctionExpression|ClassMethod|ObjectMethod)$/;

const oneLine = (text) => text.replace(/\s+/g, ' ').trim();
const cut = (text, max) => (text.length > max ? `${text.slice(0, max)}…` : text);

function commentText(node) {
  const all = node?.leadingComments || [];
  // 只取緊貼在上面的那一段，隔了空行的是別人的註解
  const near = [];
  let edge = node?.loc?.start.line;
  for (const c of [...all].reverse()) {
    if (c.loc.end.line < edge - 1) break;
    near.unshift(c);
    edge = c.loc.start.line;
  }
  return oneLine(near.map((c) => c.value.replace(/^\s*\*+ ?/gm, '')).join(' '));
}

function children(node, visit) {
  for (const key of Object.keys(node)) {
    if (SKIP.has(key)) continue;
    const value = node[key];
    if (Array.isArray(value)) value.forEach((v) => v && typeof v.type === 'string' && visit(v, node, key));
    else if (value && typeof value.type === 'string') visit(value, node, key);
  }
}

/** useCallback(() => …)、memo(function …) 這類包一層的，也算函式。 */
function innerFunction(init) {
  if (!init) return null;
  if (FUNCTION.test(init.type)) return init;
  if (init.type !== 'CallExpression') return null;
  for (const arg of init.arguments) {
    const found = innerFunction(arg);
    if (found) return found;
  }
  return null;
}

/** lazy(() => import('…').then((m) => ({ default: m.名字 })))：等於把那個檔案轉出來。 */
function lazyTarget(init) {
  if (init?.type !== 'CallExpression' || !/^(lazy|React\.lazy)$/.test(init.callee.name || `${init.callee.object?.name}.${init.callee.property?.name}`)) return null;
  let spec = null;
  let name = 'default';
  const visit = (node) => {
    if (node.type === 'ImportExpression' || (node.type === 'CallExpression' && node.callee.type === 'Import')) {
      spec = (node.source || node.arguments[0])?.value ?? null;
    }
    if (node.type === 'ObjectProperty' && node.key.name === 'default' && node.value.type === 'MemberExpression') name = node.value.property.name;
    children(node, visit);
  };
  visit(init);
  return spec && { spec, name };
}

/**
 * @returns {{ lines: number, comment: string, text: string, symbols: object[], imports: object[],
 *   exports: Record<string, object>, stars: string[], paths: {spec: string, line: number}[], names: Record<string, number[]> }}
 *   names 是這個檔裡每個名字出現在哪幾行（變數、屬性、標籤、字串裡的單字都算），找「誰用到它」就靠這張表。
 */
export function parseCode(source) {
  const ast = parse(source, { sourceType: 'module', plugins: ['jsx'], allowReturnOutsideFunction: true });
  const symbols = [];
  const imports = [];
  const exports = {};
  const stars = [];
  const paths = [];
  const names = Object.create(null);
  const renames = []; // 換名字傳出去：onSave={publish}、{ save: commitChange }
  const texts = []; // { line, text }：畫面文字和註解

  const addName = (name, line) => {
    const list = (names[name] ||= []);
    if (list[list.length - 1] !== line && !list.includes(line)) list.push(line);
  };
  const addRename = (value, to, line) => {
    if (value?.type === 'Identifier' && to && value.name !== to) renames.push({ from: value.name, to, line });
  };
  const addText = (text, line) => {
    const clean = oneLine(text);
    if (HAN.test(clean)) texts.push({ line, text: clean });
  };

  const addSymbol = (name, node, fn, owner, parent) => {
    const end = node.loc.end.line;
    const start = node.loc.start.line;
    const bodyStart = fn?.body?.type === 'BlockStatement' ? fn.body.start : fn ? fn.body.start : Math.min(node.end, node.start + 160);
    symbols.push({
      name: owner ? `${owner}.${name}` : name,
      kind: node.type === 'ClassDeclaration' ? 'class' : fn ? 'function' : 'const',
      start,
      end,
      sig: cut(oneLine(source.slice(node.start, bodyStart)).replace(/[{(]$/, ''), 400),
      comment: cut(commentText(parent || node) || commentText(node), 600),
      exported: false,
    });
    return symbols[symbols.length - 1];
  };

  /** 函式裡面再取一層有名字的函式，例如 hook 裡的 publish，才能只讀那一段。 */
  const nested = (fn, owner) => {
    const visit = (node, parent) => {
      if (node.type === 'FunctionDeclaration' && node.id) return void addSymbol(node.id.name, node, node, owner);
      if (node.type === 'VariableDeclaration') {
        for (const d of node.declarations) {
          const f = innerFunction(d.init);
          if (f && d.id.type === 'Identifier') addSymbol(d.id.name, node.declarations.length > 1 ? d : node, f, owner, parent);
        }
        return;
      }
      if (/^(BlockStatement|IfStatement|TryStatement)$/.test(node.type)) children(node, visit);
    };
    if (fn?.body?.type === 'BlockStatement') fn.body.body.forEach((n) => visit(n, null));
  };

  const topLevel = (node, wrapper) => {
    if (node.type === 'FunctionDeclaration') {
      const name = node.id?.name || 'default';
      addSymbol(name, node, node, '', wrapper);
      nested(node, name);
      return [name];
    }
    if (node.type === 'ClassDeclaration') {
      const name = node.id?.name || 'default';
      addSymbol(name, node, null, '', wrapper);
      for (const m of node.body.body) if (FUNCTION.test(m.type) && m.key?.name) addSymbol(m.key.name, m, m, name);
      return [name];
    }
    if (node.type === 'VariableDeclaration') {
      const found = [];
      for (const d of node.declarations) {
        if (d.id.type !== 'Identifier') {
          children(d.id, function pick(n) {
            if (n.type === 'Identifier') found.push(n.name);
            children(n, pick);
          });
          continue;
        }
        const f = innerFunction(d.init);
        const s = addSymbol(d.id.name, node.declarations.length > 1 ? d : node, f, '', wrapper || node);
        const lazy = lazyTarget(d.init);
        if (lazy) s.lazy = lazy;
        nested(f, d.id.name);
        found.push(d.id.name);
      }
      return found;
    }
    return [];
  };

  for (const node of ast.program.body) {
    if (node.type === 'ImportDeclaration') {
      const line = node.loc.start.line;
      if (!node.specifiers.length) imports.push({ spec: node.source.value, name: null, local: null, line });
      for (const s of node.specifiers) {
        const name = s.type === 'ImportDefaultSpecifier' ? 'default' : s.type === 'ImportNamespaceSpecifier' ? '*' : s.imported.name || s.imported.value;
        imports.push({ spec: node.source.value, name, local: s.local.name, line });
      }
    } else if (node.type === 'ExportAllDeclaration') {
      stars.push(node.source.value);
    } else if (node.type === 'ExportNamedDeclaration') {
      if (node.declaration) {
        for (const name of topLevel(node.declaration, node)) {
          const lazy = symbols.find((s) => s.name === name)?.lazy;
          exports[name] = lazy ? { spec: lazy.spec, name: lazy.name, local: name } : { local: name };
        }
      }
      for (const s of node.specifiers) {
        const out = s.exported.name || s.exported.value;
        if (s.type === 'ExportNamespaceSpecifier') exports[out] = { spec: node.source.value, name: '*' };
        else if (node.source) exports[out] = { spec: node.source.value, name: s.local.name || s.local.value };
        else exports[out] = { local: s.local.name };
      }
    } else if (node.type === 'ExportDefaultDeclaration') {
      const d = node.declaration;
      if (/Declaration$/.test(d.type)) exports.default = { local: topLevel(d, node)[0] };
      else if (d.type === 'Identifier') exports.default = { local: d.name };
      else {
        const f = innerFunction(d);
        const inner = d.type === 'CallExpression' && d.arguments.find((a) => a.type === 'Identifier');
        if (!f && inner) exports.default = { local: inner.name };
        else {
          addSymbol('default', d, f, '', node);
          nested(f, 'default');
          exports.default = { local: 'default' };
        }
      }
    } else topLevel(node);
  }

  const walk = (node) => {
    const line = node.loc.start.line;
    if (node.type === 'Identifier' || node.type === 'JSXIdentifier') addName(node.name, line);
    else if (node.type === 'StringLiteral' || node.type === 'TemplateElement') {
      const value = node.type === 'StringLiteral' ? node.value : node.value.cooked || '';
      if (/^(\.{1,2}\/|\/?src\/|netlify\/)/.test(value)) paths.push({ spec: value, line });
      if (WORD.test(value)) addName(value, line);
      else if (value.length < 4000) for (const w of value.match(/[A-Za-z_$][\w$]{2,}/g) || []) addName(w, line);
      addText(value, line);
    } else if (node.type === 'JSXText') addText(node.value, line);
    else if (node.type === 'RegExpLiteral') for (const w of node.pattern.match(/[A-Za-z_$][\w$]{2,}/g) || []) addName(w, line);
    else if (node.type === 'ObjectProperty') addRename(node.value, node.key.name || node.key.value, line);
    else if (node.type === 'JSXAttribute') addRename(node.value?.expression, node.name.name, line);
    else if (node.type === 'VariableDeclarator') addRename(node.init, node.id.name, line);
    children(node, walk);
  };
  walk(ast.program);
  for (const c of ast.comments) addText(c.value.replace(/^\s*\*+ ?/gm, ''), c.loc.start.line);

  for (const s of symbols) {
    s.text = cut(texts.filter((t) => t.line >= s.start && t.line <= s.end).map((t) => t.text).join(' '), 1500);
    if (Object.values(exports).some((e) => e.local === s.name)) s.exported = true;
  }
  const first = ast.program.body[0];
  // 檔頭說明：第一個 import 上面，或 import 之後第一段獨立的註解
  const head = ast.comments.find((c) => !first || c.start < first.start);
  const lead = head || ast.comments.find((c) => c.type === 'CommentBlock' && c.value.startsWith('*'));
  return {
    lines: source.split('\n').length,
    comment: cut(oneLine((lead?.value || '').replace(/^\s*\*+ ?/gm, '')), 600),
    text: cut(texts.map((t) => t.text).join(' '), 6000),
    symbols,
    imports,
    exports,
    stars,
    paths,
    names,
    renames,
  };
}

/** 資料庫檔：每張表、函式、規則各算一個節點。 */
export function parseSql(source) {
  const lines = source.split('\n');
  const symbols = [];
  const re = /^\s*create\s+(?:or\s+replace\s+)?(?:unique\s+)?(table|function|view|policy|trigger|index)\s+(?:if\s+not\s+exists\s+)?("[^"]+"|[\w.]+)/i;
  lines.forEach((line, i) => {
    const m = re.exec(line);
    if (!m) return;
    let end = i;
    if (/function/i.test(m[1])) {
      const tag = lines.slice(i).findIndex((l) => /\$\w*\$/.test(l));
      if (tag >= 0) {
        const mark = /\$\w*\$/.exec(lines[i + tag])[0];
        const close = lines.slice(i + tag + 1).findIndex((l) => l.includes(mark));
        if (lines[i + tag].split(mark).length > 2) end = i + tag;
        else if (close >= 0) end = i + tag + 1 + close;
      }
    }
    while (end < lines.length - 1 && !/;\s*(--.*)?$/.test(lines[end])) end += 1;
    const note = /^\s*--/.test(lines[i - 1] || '') ? lines[i - 1].replace(/^\s*-+\s*/, '') : '';
    symbols.push({ name: m[2].replace(/"/g, '').replace(/^public\./, ''), kind: m[1].toLowerCase(), start: i + 1, end: end + 1, sig: cut(oneLine(line), 200), comment: note, exported: false, text: '' });
  });
  const names = Object.create(null);
  lines.forEach((line, i) => {
    for (const w of new Set(line.match(/[A-Za-z_][\w]{2,}/g) || [])) (names[w] ||= []).push(i + 1);
  });
  const head = lines.slice(0, 12).filter((l) => /^\s*--/.test(l)).map((l) => l.replace(/^\s*[-=\s]+/, '')).join(' ');
  return { lines: lines.length, comment: cut(oneLine(head), 400), text: '', symbols, imports: [], exports: {}, stars: [], paths: [], names, renames: [] };
}

/** 樣式檔：每段註解算一個節點，範圍到下一段註解為止。 */
export function parseCss(source) {
  const lineAt = (index) => source.slice(0, index).split('\n').length;
  const lines = source.split('\n').length;
  const found = [...source.matchAll(/^\s*\/\*([\s\S]*?)\*\//gm)].map((m) => ({ start: lineAt(m.index + m[0].indexOf('/*')), text: oneLine(m[1].replace(/[-=*]{2,}/g, ' ')) }));
  const symbols = found.filter((c) => c.text).map((c, i, all) => ({
    name: `L${c.start}`, kind: 'css', start: c.start, end: Math.max(c.start, (all[i + 1]?.start || lines + 1) - 1), sig: '', comment: cut(c.text, 300), exported: false, text: '',
  }));
  const names = Object.create(null);
  source.split('\n').forEach((line, i) => {
    for (const w of new Set(line.match(/[A-Za-z_][\w]{2,}/g) || [])) (names[w] ||= []).push(i + 1);
  });
  return { lines, comment: symbols[0]?.comment || '', text: '', symbols, imports: [], exports: {}, stars: [], paths: [], names, renames: [] };
}
