import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { COPY_REGISTRY } from '../registry';

function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === '__tests__' || entry.name === 'node_modules') continue;
      out.push(...walk(full));
    } else if (/\.(js|jsx)$/.test(entry.name)) out.push(full);
  }
  return out;
}

describe('介面文字清單', () => {
  it('程式裡用到的每個文字代碼都已登錄', () => {
    const used = new Set();
    for (const file of walk(path.resolve(process.cwd(), 'src'))) {
      const src = fs.readFileSync(file, 'utf8');
      for (const m of src.matchAll(/\bt\('((?:athlete|coach)\.[A-Za-z0-9_.]+)'/g)) used.add(m[1]);
    }
    const missing = [...used].filter((k) => !COPY_REGISTRY[k]);
    expect(missing).toEqual([]);
    expect(used.size).toBeGreaterThan(60);
  });

  it('預設文字不超過自己的字數上限', () => {
    const tooLong = Object.entries(COPY_REGISTRY).filter(([, e]) => e.default.length > e.max).map(([k]) => k);
    expect(tooLong).toEqual([]);
  });
});
