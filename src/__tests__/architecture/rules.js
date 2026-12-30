/**
 * 分層檢查的規則。全部是純函式：吃「檔名 → 原始碼」的表，吐出違規清單，不讀硬碟。
 * 讀硬碟的只有 layers.test.js。
 */
import { parseAst, transformWithEsbuild } from 'vite';

/** 下層：課表共用計算（domain）、訓練計算、資料、工具、雲端存取、配色和固定文字。不可以知道畫面的存在。 */
export const LOWER_LAYERS = ['domain', 'engine', 'utils', 'services', 'data', 'lib', 'theme', 'constants'];
/** 上層：畫面和畫面用的狀態。 */
export const UPPER_LAYERS = ['app', 'features', 'components', 'pages', 'contexts', 'hooks', 'layouts'];
/** 直接放在 src/ 底下的檔案，算上層。 */
export const ROOT_FILES = ['App.jsx', 'main.jsx'];

const EXTENSIONS = ['.js', '.jsx', '.mjs', '.cjs', '.ts', '.tsx', '.mts', '.cts'];
const CODE_FILE = /\.[cm]?[jt]sx?$/;
/** src/ 底下第一層的名字：資料夾名，或直接放在 src/ 的檔名。 */
const layerOf = (file) => (file.startsWith('src/') ? file.split('/')[1] : '');
const isUpper = (file) => UPPER_LAYERS.includes(layerOf(file)) || ROOT_FILES.includes(layerOf(file));

/** 只看正式程式碼，測試檔不算。 */
export function isSourceFile(file) {
  return CODE_FILE.test(file) && !/(^|\/)__tests__\//.test(file) && !/\.(test|spec)\.[cm]?[jt]sx?$/.test(file);
}

/** 用語法樹找引用，註解和字串裡長得像 import 的文字不會誤算。 */
export async function readImports(file, source) {
  const { code } = await transformWithEsbuild(source, file, {
    // .js 檔裡也可能寫 JSX，一律用 jsx 讀；TypeScript 照副檔名
    loader: /\.[cm]?ts$/.test(file) ? 'ts' : /\.tsx$/.test(file) ? 'tsx' : 'jsx',
    tsconfigRaw: { compilerOptions: { verbatimModuleSyntax: true } }, // 沒用到的引用也要留著檢查
    jsx: 'automatic',
    target: 'esnext',
    sourcemap: false,
  });
  const found = [];
  const visit = (node) => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      node.forEach(visit);
      return;
    }
    if (
      ['ImportDeclaration', 'ExportNamedDeclaration', 'ExportAllDeclaration'].includes(node.type) &&
      node.source
    ) {
      found.push({ spec: node.source.value, dynamic: false });
    } else if (node.type === 'ImportExpression') {
      const literal = node.source.type === 'Literal' ? node.source.value : null;
      const template =
        node.source.type === 'TemplateLiteral' && node.source.expressions.length === 0
          ? node.source.quasis[0].value.cooked
          : null;
      found.push({ spec: literal ?? template, dynamic: true });
    }
    Object.values(node).forEach(visit);
  };
  visit(parseAst(code));
  return found;
}

/** 把相對路徑換成 src/ 開頭的檔名；套件回傳 null。 */
function resolveSpec(from, spec, has) {
  if (!/^[./]/.test(spec)) return null;
  // 「/src/…」是從專案根目錄算起
  const parts = spec.startsWith('/') ? [] : from.split('/').slice(0, -1);
  for (const seg of spec.split(/[?#]/)[0].split('/')) {
    if (seg === '..') parts.pop();
    else if (seg !== '.' && seg !== '') parts.push(seg);
  }
  const base = parts.join('/');
  const hit = [
    base,
    ...EXTENSIONS.map((ext) => base + ext),
    ...EXTENSIONS.map((ext) => `${base}/index${ext}`),
  ].find(has);
  return { target: hit || base, exists: Boolean(hit) };
}

/**
 * @param {Record<string, string>} files 檔名 → 原始碼
 * @returns {Promise<{ files: string[], edges: {from: string, to: string, dynamic: boolean}[], unreadable: string[] }>}
 *   unreadable：看不懂的引用（路徑不是固定文字，或指到不存在的程式檔）。有這種就代表檢查有漏洞。
 */
export async function buildGraph(files) {
  const names = Object.keys(files).filter(isSourceFile).sort();
  const has = (name) => Object.hasOwn(files, name);
  const perFile = await Promise.all(names.map((name) => readImports(name, files[name])));
  const edges = [];
  const unreadable = [];
  names.forEach((from, i) => {
    for (const { spec, dynamic } of perFile[i]) {
      if (spec === null) {
        unreadable.push(`${from}：import() 裡的路徑不是固定文字`);
        continue;
      }
      const hit = resolveSpec(from, spec, has);
      if (!hit) continue;
      if (hit.exists) {
        if (isSourceFile(hit.target)) edges.push({ from, to: hit.target, dynamic });
        else if (CODE_FILE.test(hit.target)) unreadable.push(`${from}：正式程式引用了測試檔 ${hit.target}`);
      } else if (!/\.(css|woff2?|svg|png|jpe?g|webp|json)$/.test(hit.target)) {
        unreadable.push(`${from}：找不到 ${spec}`);
      }
    }
  });
  return { files: names, edges, unreadable };
}

const unique = (list) => [...new Set(list)].sort();

/** 下層引用上層，一對檔案算一筆，格式「下層檔 -> 上層檔」。 */
export function findLayerViolations(graph) {
  return unique(
    graph.edges
      .filter((e) => LOWER_LAYERS.includes(layerOf(e.from)) && isUpper(e.to))
      .map((e) => `${e.from} -> ${e.to}`)
  );
}

/** 還沒決定是上層還是下層的位置。不分類的話，下層可以繞過它去引用上層。 */
export function findUnclassified(graph) {
  return graph.files.filter((f) => !LOWER_LAYERS.includes(layerOf(f)) && !isUpper(f));
}

/** 循環引用（只看靜態引用；import() 是用到才載入，不會卡住啟動）。每一圈回報一次實際走法。 */
export function findCycles(graph) {
  const next = new Map(graph.files.map((f) => [f, []]));
  for (const e of graph.edges) if (!e.dynamic) next.get(e.from).push(e.to);
  const state = new Map();
  const path = [];
  const cycles = [];
  const walk = (file) => {
    state.set(file, 'open');
    path.push(file);
    for (const to of next.get(file)) {
      if (state.get(to) === 'open') cycles.push([...path.slice(path.indexOf(to)), to].join(' -> '));
      else if (!state.has(to)) walk(to);
    }
    path.pop();
    state.set(file, 'done');
  };
  graph.files.forEach((f) => state.has(f) || walk(f));
  return unique(cycles);
}

/** 從入口一路跟著引用走（含 import()），走不到的檔案。 */
export function findUnreachable(graph, entry = 'src/main.jsx') {
  const next = new Map(graph.files.map((f) => [f, []]));
  for (const e of graph.edges) next.get(e.from).push(e.to);
  const seen = new Set();
  const todo = next.has(entry) ? [entry] : [];
  while (todo.length) {
    const file = todo.pop();
    if (seen.has(file)) continue;
    seen.add(file);
    todo.push(...next.get(file));
  }
  return graph.files.filter((f) => !seen.has(f));
}

/** 現況和清單比對：added 是清單外的新問題，gone 是已經修好、該從清單刪掉的。 */
export function compareWithKnown(current, known) {
  return {
    added: current.filter((x) => !known.includes(x)),
    gone: known.filter((x) => !current.includes(x)),
    repeated: known.filter((x, i) => known.indexOf(x) !== i),
  };
}

const LIST_FILE = 'src/__tests__/architecture/known.js';
const lines = (items) => items.map((x) => `  - ${x}`).join('\n');

function describeStale({ gone, repeated }, listName) {
  const out = [];
  if (gone.length) {
    out.push(
      `這幾筆已經不存在了（做得好）。請從 ${LIST_FILE} 的 ${listName} 刪掉，清單只能越來越短：\n${lines(gone)}`
    );
  }
  if (repeated.length) out.push(`${LIST_FILE} 的 ${listName} 有重複，請刪掉多的：\n${lines(repeated)}`);
  return out;
}

/** 以下三個回傳要給人看的訊息；沒問題就是空字串。 */
export function explainLayers(graph, known) {
  const diff = compareWithKnown(findLayerViolations(graph), known);
  const out = [];
  if (diff.added.length) {
    out.push(
      `有下層檔案引用了上層（左邊引用右邊）：\n${lines(diff.added)}\n` +
        `${LOWER_LAYERS.map((l) => `src/${l}`).join('、')} 不可以引用 ${UPPER_LAYERS.join('、')}，也不可以引用 ${ROOT_FILES.join('、')}。\n` +
        '怎麼修：把右邊檔案裡被用到的計算搬到 src/engine 或 src/utils，兩邊都從那裡引用；' +
        '或由畫面把需要的值、函式當參數傳進來。不要把新的一筆加進清單；' +
        `只有把清單裡的檔案改名或拆開時，才到 ${LIST_FILE} 換掉原本那一筆，總筆數不可變多。`
    );
  }
  return [...out, ...describeStale(diff, 'KNOWN_LAYER_VIOLATIONS')].join('\n\n');
}

export function explainUnclassified(graph) {
  const files = findUnclassified(graph);
  if (!files.length) return '';
  return (
    `這幾個檔案放在還沒分層的位置：\n${lines(files)}\n` +
    '怎麼修：搬進現有的資料夾；真的需要新資料夾時，在 src/__tests__/architecture/rules.js 把它加進 ' +
    'LOWER_LAYERS（計算、資料）或 UPPER_LAYERS（畫面）。'
  );
}

export function explainCycles(graph) {
  const cycles = findCycles(graph);
  if (!cycles.length) return '';
  return (
    `有檔案互相引用繞成一圈：\n${lines(cycles)}\n` +
    '怎麼修：把兩邊都要用的部分搬到第三個檔案，兩邊都改成引用那個檔案。'
  );
}

export function explainUnreachable(graph, known) {
  const diff = compareWithKnown(findUnreachable(graph), known);
  const out = [];
  if (diff.added.length) {
    out.push(
      `這幾個檔案從 src/main.jsx 走不到，網站不會用到：\n${lines(diff.added)}\n` +
        '怎麼修：新檔案請在要用的地方引用它；如果是搬家後留下的舊檔，確認沒人用再刪掉。'
    );
  }
  return [...out, ...describeStale(diff, 'KNOWN_UNREACHABLE')].join('\n\n');
}
