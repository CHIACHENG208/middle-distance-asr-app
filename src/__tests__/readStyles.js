import fs from 'node:fs';
import path from 'node:path';

const SRC = path.join(process.cwd(), 'src');
const IMPORT = /@import '\.\/styles\/([\w-]+\.css)';/g;

/** index.css 依序引用的檔名 */
export const styleFiles = () => [...fs.readFileSync(path.join(SRC, 'index.css'), 'utf-8').matchAll(IMPORT)].map((m) => m[1]);

/** 原本的樣子：把 src/styles/ 照 index.css 的順序接起來 */
export const readStyles = () => styleFiles().map((f) => fs.readFileSync(path.join(SRC, 'styles', f), 'utf-8')).join('\n');
