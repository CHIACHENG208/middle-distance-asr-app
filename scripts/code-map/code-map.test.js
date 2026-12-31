import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import { ROOT, dependentsOf, indexFrom, readProject, resolveExport, usesOf } from './graph.mjs';
import { readLabels, search } from './search.mjs';

const { files } = indexFrom({
  'src/engine/calc.js': `/** 算跑量 */\nexport function volume(n) {\n  return n;\n}\nexport default function main() { return volume(1); }\n`,
  'src/engine/index.js': `export { volume as runVolume } from './calc';\nexport * from './calc';\n`,
  'src/pages/A.jsx': `import { runVolume } from '../engine';\nexport function A() {\n  const save = () => runVolume(2);\n  return <B onSave={save} calc={runVolume} />;\n}\n`,
  'src/pages/B.jsx': `import * as all from '../engine/calc';\nexport const B = () => all.volume(3);\n`,
  'src/pages/C.jsx': `import { useApp } from '../ctx';\nexport function C() {\n  const { volume } = useApp();\n  return volume(4);\n}\n`,
  'src/app/lazy.js': `import { lazy } from 'react';\nexport const Main = lazy(() => import('../engine/calc'));\n`,
  'src/app/Routes.jsx': `import { Main } from './lazy';\nexport const Routes = () => <Main />;\n`,
  'src/pages/A.test.jsx': `vi.mock('../engine/calc', () => ({ volume: () => 1 }));\n`,
});
const lines = (list) => Object.fromEntries(list.map((u) => [u.file, u.lines]));

describe('程式索引：找齊用到的地方', () => {
  const uses = usesOf(files, 'src/engine/calc.js', 'volume');

  test('穿過轉出檔、換過名字、整包引用都找得到', () => {
    expect(lines(uses.sure)).toEqual({
      'src/engine/calc.js': [5],
      'src/engine/index.js': [1],
      'src/pages/A.jsx': [1, 3, 4],
      'src/pages/B.jsx': [2],
    });
  });

  test('不是 import 進來的同名字另外列出，不會漏掉', () => {
    expect(lines(uses.maybe)).toEqual({ 'src/pages/C.jsx': [3, 4], 'src/pages/A.test.jsx': [1] });
  });

  test('換名字傳出去的會提醒要用新名字再找', () => {
    expect(uses.renamed).toContainEqual({ file: 'src/pages/A.jsx', line: 4, to: 'calc' });
  });

  test('用到才下載的頁面也追得到', () => {
    expect(resolveExport(files, 'src/app/lazy.js', 'Main')).toEqual({ file: 'src/engine/calc.js', name: 'main' });
    expect(lines(usesOf(files, 'src/engine/calc.js', 'main').sure)).toHaveProperty(['src/app/Routes.jsx']);
  });

  test('檔案層級：直接引用和經過轉出檔的分開列', () => {
    const { direct, via } = dependentsOf(files, 'src/engine/calc.js');
    expect(direct.sort()).toEqual(['src/app/lazy.js', 'src/engine/index.js', 'src/pages/A.test.jsx', 'src/pages/B.jsx']);
    expect(via.sort()).toEqual(['src/app/Routes.jsx', 'src/pages/A.jsx']);
  });

  test('函式的起訖行和裡面那一層都記得', () => {
    expect(files['src/engine/calc.js'].symbols[0]).toMatchObject({ name: 'volume', start: 2, end: 4, comment: '算跑量', exported: true });
    expect(files['src/pages/A.jsx'].symbols.map((s) => s.name)).toEqual(['A', 'A.save']);
  });
});

describe('程式索引：整個專案', () => {
  const sources = readProject();
  const index = indexFrom(sources);
  const names = Object.keys(sources);
  const { labels, missing } = readLabels(readFileSync(join(ROOT, 'CLAUDE.md'), 'utf8'), names);

  test('CLAUDE.md 功能表寫的完整路徑都還在', () => {
    expect(missing).toEqual([]);
  });

  test('平常會問的功能搜得到', () => {
    const cases = [
      ['發布 週課表 publish', 'src/features/weekly-board/usePlanActions.js'],
      ['減量 fatigue reduction', 'src/engine/core/fatigueReduction.js'],
      ['測驗草稿 testing draft', 'src/features/testing/useTestingDrafts.js'],
      ['離線 補送 queue', 'src/utils/offlineQueue.js'],
    ];
    for (const [query, file] of cases) expect(search(index.files, labels, query).map((h) => h.file), query).toContain(file);
  });

  test('重要的計算：程式裡出現那個名字的每一行都列得出來', () => {
    const targets = [
      'src/engine/core/fatigueReduction.js',
      'src/domain/workouts/tiredPlan.js',
      'src/services/assessmentService.js',
    ];
    for (const file of targets) {
      for (const s of index.files[file].symbols.filter((x) => x.exported)) {
        const { sure, maybe } = usesOf(index.files, file, s.name);
        const got = new Set([`${file}:${s.start}`, ...[...sure, ...maybe].flatMap((u) => u.lines.map((l) => `${u.file}:${l}`))]);
        for (const [other, source] of Object.entries(sources)) {
          source.split('\n').forEach((line, i) => {
            const code = line.replace(/\/\/.*$|\{?\/\*.*$|^\s*\*.*$/, '');
            if (new RegExp(`(?<![\\w$])${s.name}(?![\\w$])`).test(code)) expect(got, `${s.name} 漏了 ${other}:${i + 1}`).toContain(`${other}:${i + 1}`);
          });
        }
      }
    }
  });
});
