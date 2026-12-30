import { readFileSync, readdirSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { beforeAll, describe, expect, test } from 'vitest';
import { KNOWN_LAYER_VIOLATIONS, KNOWN_UNREACHABLE } from './known';
import {
  buildGraph,
  explainCycles,
  explainLayers,
  explainUnclassified,
  explainUnreachable,
  findCycles,
  findLayerViolations,
  findUnreachable,
  isSourceFile,
} from './rules';

const ROOT = resolve(__dirname, '../../..');

function readProject() {
  const files = {};
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      const name = relative(ROOT, full).split(sep).join('/');
      if (entry.isDirectory()) walk(full);
      else if (isSourceFile(name)) files[name] = readFileSync(full, 'utf8');
    }
  };
  walk(join(ROOT, 'src'));
  return files;
}

describe('專案的分層', () => {
  let graph;
  beforeAll(async () => {
    graph = await buildGraph(readProject());
  }, 60_000);

  test('每一個引用都看得懂，檢查沒有漏洞', () => {
    expect(graph.files).toContain('src/main.jsx');
    expect(graph.unreadable, `這些引用檢查不到：\n${graph.unreadable.join('\n')}`).toEqual([]);
  });

  test('每個檔案都放在分好層的資料夾', () => {
    const message = explainUnclassified(graph);
    expect(message === '', message).toBe(true);
  });

  test('下層不引用上層，舊的違規只會減少', () => {
    const message = explainLayers(graph, KNOWN_LAYER_VIOLATIONS);
    expect(message === '', message).toBe(true);
  });

  test('沒有循環引用', () => {
    const message = explainCycles(graph);
    expect(message === '', message).toBe(true);
  });

  test('沒有新增走不到的檔案', () => {
    const message = explainUnreachable(graph, KNOWN_UNREACHABLE);
    expect(message === '', message).toBe(true);
  });
});

// 以下用記憶體裡的假檔案，確認檢查真的會抓到問題
describe('檢查規則本身', () => {
  const clean = {
    'src/main.jsx': "import App from './pages/App';\nexport default <App />;",
    'src/pages/App.jsx': "import { add } from '../engine/add';\nexport default () => <p>{add(1, 2)}</p>;",
    'src/engine/add.js': 'export const add = (a, b) => a + b;',
    'src/features/x/model.js': 'export const model = 1;',
  };
  const withModelUsed = {
    ...clean,
    'src/pages/App.jsx': `import '../features/x/model';\n${clean['src/pages/App.jsx']}`,
  };
  const OLD = 'src/engine/add.js -> src/features/x/model.js';

  test('乾淨的專案沒有訊息', async () => {
    const graph = await buildGraph(withModelUsed);
    expect([
      explainUnclassified(graph),
      explainLayers(graph, []),
      explainCycles(graph),
      explainUnreachable(graph, []),
    ]).toEqual(['', '', '', '']);
  });

  test.each([
    ['import', "import { model } from '../features/x/model';"],
    ['只執行的 import', "import '../features/x/model.js';"],
    ['export from', "export { model } from '../features/x/model';"],
    ['export *', "export * from '../features/x/model';"],
    ['import()', "export const load = () => import('../features/x/model');"],
    ['樣板字串的 import()', 'export const load = () => import(`../features/x/model`);'],
    ['跨行的 import', "import {\n  model,\n} from\n  '../features/x/model';"],
  ])('加了違規會失敗：%s', async (_name, code) => {
    const graph = await buildGraph({ ...withModelUsed, 'src/engine/add.js': `${code}\nexport const add = 1;` });
    expect(findLayerViolations(graph)).toEqual([OLD]);
    expect(explainLayers(graph, [])).toContain(OLD);
    expect(explainLayers(graph, [])).toContain('怎麼修');
    expect(explainLayers(graph, [OLD])).toBe('');
  });

  test.each(['engine', 'utils', 'services', 'data', 'lib', 'theme', 'constants'])('src/%s 引用任何一個上層都算違規', async (low) => {
    const uppers = ['app', 'features', 'components', 'pages', 'contexts', 'hooks', 'layouts'];
    const files = Object.fromEntries(uppers.map((u) => [`src/${u}/a.jsx`, 'export default 1;']));
    files[`src/${low}/deep/b.js`] = uppers.map((u) => `import '../../${u}/a';`).join('\n');
    expect(findLayerViolations(await buildGraph(files))).toHaveLength(uppers.length);
  });

  test.each(['lib', 'theme', 'constants'])('不能從 src/%s 繞過去引用上層', async (via) => {
    const graph = await buildGraph({
      ...withModelUsed,
      'src/engine/add.js': `export * from '../${via}/bridge';`,
      [`src/${via}/bridge.js`]: "export * from '../features/x/model';",
    });
    expect(explainLayers(graph, [])).toContain(`src/${via}/bridge.js -> src/features/x/model.js`);
  });

  test('下層引用 App.jsx 也算違規；「/src/…」的寫法一樣抓得到', async () => {
    const graph = await buildGraph({
      'src/App.jsx': 'export default 1;',
      'src/engine/a.js': "import '../App';",
      'src/engine/b.js': "import '/src/App.jsx';",
    });
    expect(findLayerViolations(graph)).toEqual(['src/engine/a.js -> src/App.jsx', 'src/engine/b.js -> src/App.jsx']);
  });

  test.each(['js', 'jsx', 'mjs', 'cjs', 'ts', 'tsx', 'mts', 'cts'])('.%s 檔也會檢查', async (ext) => {
    const file = `src/engine/typed.${ext}`;
    const graph = await buildGraph({
      ...withModelUsed,
      'src/engine/add.js': "export * from './typed';\nexport const add = 1;",
      [file]: "import { model } from '../features/x/model';",
    });
    expect(findLayerViolations(graph)).toEqual([`${file} -> src/features/x/model.js`]);
    expect(findUnreachable(graph)).toEqual([]);
  });

  test.each(['src/shared/bridge.js', 'src/shared/bridge.ts', 'src/bridge.js', 'src/assets/bridge.js'])(
    '沒分層的位置會失敗：%s',
    async (file) => {
      const message = explainUnclassified(await buildGraph({ ...withModelUsed, [file]: 'export default 1;' }));
      expect(message).toContain(file);
      expect(message).toContain('怎麼修');
    }
  );

  test('註解、字串、測試檔裡的引用不算', async () => {
    const graph = await buildGraph({
      ...withModelUsed,
      'src/engine/add.js':
        "// import '../features/x/model';\nexport const add = \"import '../features/x/model'\";",
      'src/engine/__tests__/add.test.js': "import '../../features/x/model';",
    });
    expect(findLayerViolations(graph)).toEqual([]);
  });

  test('清單過期會失敗，並說要從哪裡刪掉', async () => {
    const message = explainLayers(await buildGraph(withModelUsed), [OLD]);
    expect(message).toContain(OLD);
    expect(message).toContain('KNOWN_LAYER_VIOLATIONS 刪掉');
  });

  test('清單寫了兩次會失敗', async () => {
    const graph = await buildGraph({ ...withModelUsed, 'src/engine/add.js': "import '../features/x/model';" });
    expect(explainLayers(graph, [OLD, OLD])).toContain('重複');
  });

  test('循環會失敗；用 import() 晚點載入的不算', async () => {
    const loop = (back) => ({
      'src/main.jsx': "import './utils/a';",
      'src/utils/a.js': "import './b';",
      'src/utils/b.js': "export * from './c';",
      'src/utils/c.js': back,
    });
    const bad = await buildGraph(loop("import './a';"));
    expect(findCycles(bad)).toEqual(['src/utils/a.js -> src/utils/b.js -> src/utils/c.js -> src/utils/a.js']);
    expect(explainCycles(bad)).toContain('怎麼修');
    expect(findCycles(await buildGraph(loop("export const go = () => import('./a');")))).toEqual([]);
  });

  test('多了走不到的檔案會失敗，清單過期也會失敗', async () => {
    const orphan = 'src/features/x/model.js';
    const graph = await buildGraph(clean);
    expect(findUnreachable(graph)).toEqual([orphan]);
    expect(explainUnreachable(graph, [])).toContain(orphan);
    expect(explainUnreachable(graph, [orphan])).toBe('');
    expect(explainUnreachable(await buildGraph(withModelUsed), [orphan])).toContain('KNOWN_UNREACHABLE 刪掉');
  });

  test('只被走不到的檔案引用，也算走不到', async () => {
    const graph = await buildGraph({ ...clean, 'src/features/x/user.js': "import './model';" });
    expect(findUnreachable(graph)).toEqual(['src/features/x/model.js', 'src/features/x/user.js']);
  });

  test('看不懂的引用會列出來，不會默默略過', async () => {
    const graph = await buildGraph({
      'src/main.jsx': "const n = 'a';\nimport(`./${n}.js`);\nimport './nope';\nimport './look.css';\nimport 'react';",
    });
    expect(graph.unreadable).toHaveLength(2);
  });
});
