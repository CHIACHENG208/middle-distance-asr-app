import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === '__tests__' || entry.name === 'node_modules') continue;
      out.push(...walk(full));
    } else if (/\.(js|jsx)$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

describe('全站日期規範', () => {
  it('src/ 內禁止使用 UTC toISOString() 取今天日期', () => {
    const srcRoot = path.resolve(process.cwd(), 'src');
    const offenders = [];
    for (const file of walk(srcRoot)) {
      const content = fs.readFileSync(file, 'utf8');
      if (/new Date\(\)\.toISOString\(\)\.(slice\(0,\s*10\)|split\(['"]T['"]\)\[0\])/.test(content)) {
        offenders.push(path.relative(srcRoot, file));
      }
    }
    expect(offenders).toEqual([]);
  });
});
