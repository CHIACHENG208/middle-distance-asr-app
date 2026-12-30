import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  TESTING_DRAFTS_STORAGE_KEY,
  parseStrict3000mSec,
  pruneEmptyDrafts,
  readTestingDrafts,
  readTestingSettings,
  writeTestingDrafts,
} from '../batchTestingModel';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}

function walkSourceFiles(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === '__tests__' || entry.name === 'node_modules') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkSourceFiles(full, out);
    else if (/\.(js|jsx)$/.test(entry.name)) out.push(full);
  }
  return out;
}

describe('batchTestingModel: 3000m 冒號防呆與本機草稿保護', () => {
  it('accepts valid mm:ss and full-width colon inputs', () => {
    expect(parseStrict3000mSec('10:35')).toEqual({ ok: true, sec: 635, normalized: '10:35' });
    expect(parseStrict3000mSec('9:05')).toEqual({ ok: true, sec: 545, normalized: '9:05' });
    expect(parseStrict3000mSec('10：35.4')).toEqual({ ok: true, sec: 635.4, normalized: '10:35.4' });
  });

  it('rejects missing-colon 1035 / 945 instead of saving 1035 seconds (17:15)', () => {
    const r1 = parseStrict3000mSec('1035');
    expect(r1.ok).toBe(false);
    expect(r1.error).toContain('10:35');

    const r2 = parseStrict3000mSec('945');
    expect(r2.ok).toBe(false);
    expect(r2.error).toContain('9:45');
  });

  it('rejects >= 60 seconds and unrealistic 3000m times', () => {
    expect(parseStrict3000mSec('10:72').ok).toBe(false);
    expect(parseStrict3000mSec('3:40').ok).toBe(false);
    expect(parseStrict3000mSec('35:00').ok).toBe(false);
  });

  it('persists drafts, strips blank fields, and preserves invalid rows on partial save', () => {
    const storage = createMemoryStorage();
    writeTestingDrafts(
      {
        mas3000m: { a1: '10:20', a2: '1035', a3: '   ' },
        fly30m: { a1: '' },
      },
      storage
    );
    expect(readTestingDrafts(storage)).toEqual({
      mas3000m: { a1: '10:20', a2: '1035' },
    });

    // 模擬儲存後只留下格式錯誤的 a2
    const current = readTestingDrafts(storage).mas3000m;
    const remaining = {};
    for (const [id, raw] of Object.entries(current)) {
      if (!parseStrict3000mSec(raw).ok) remaining[id] = raw;
    }
    writeTestingDrafts({ mas3000m: remaining }, storage);
    expect(readTestingDrafts(storage)).toEqual({
      mas3000m: { a2: '1035' },
    });

    // 全部清空時移除 storage key
    writeTestingDrafts({ mas3000m: {} }, storage);
    expect(storage.getItem(TESTING_DRAFTS_STORAGE_KEY)).toBeNull();
    expect(pruneEmptyDrafts(null)).toEqual({});
  });

  const settings = { testType: 'fly30m', testDate: '2026-12-20', timingSource: 'HAND_RAW', fps: 60, surface: 'sand', draftDates: { fly30m: '2026-12-20' } };

  it('草稿連同日期、計時方式、fps、地面一起還原', () => {
    const storage = createMemoryStorage();
    writeTestingDrafts({ fly30m: { a1: '3.45' } }, storage, settings);
    expect(readTestingDrafts(storage)).toEqual({ fly30m: { a1: '3.45' } });
    expect(readTestingSettings(storage)).toEqual(settings);

    writeTestingDrafts({ fly30m: {} }, storage, settings);
    expect(readTestingSettings(storage)).toBeNull();
  });

  it('舊版草稿沒有設定，或設定不合理時回傳 null，數字仍保留', () => {
    const storage = createMemoryStorage();
    writeTestingDrafts({ fly30m: { a1: '3.45' } }, storage);
    expect(readTestingSettings(storage)).toBeNull();
    for (const bad of [{ testDate: '' }, { testDate: '2026-02-31' }, { timingSource: 'X' }, { fps: 30 }, { draftDates: {} }]) {
      writeTestingDrafts({ fly30m: { a1: '3.45' } }, storage, { ...settings, ...bad });
      expect(readTestingSettings(storage)).toBeNull();
      expect(readTestingDrafts(storage)).toEqual({ fly30m: { a1: '3.45' } });
    }
    storage.setItem(TESTING_DRAFTS_STORAGE_KEY, '{壞掉');
    expect(readTestingSettings(storage)).toBeNull();
  });
});

describe('全站視覺收官防線：零原生 confirm/alert 且保留簽名黑墨水', () => {
  const srcRoot = path.resolve(__dirname, '../../..');
  const files = walkSourceFiles(srcRoot);

  it('contains zero window.confirm or window.alert calls in src/', () => {
    const hits = [];
    for (const f of files) {
      const text = fs.readFileSync(f, 'utf8');
      if (/\bwindow\.(confirm|alert)\s*\(/.test(text)) {
        hits.push(path.relative(srcRoot, f));
      }
    }
    expect(hits).toEqual([]);
  });

  it('preserves black ink (#121211) on SignaturePad while removing hardcoded #EFECE4 / #C83E2B', () => {
    const sigText = fs.readFileSync(path.join(srcRoot, 'components/common/SignaturePad.jsx'), 'utf8');
    expect(sigText).toContain('#121211');

    const badHexHits = [];
    for (const f of files) {
      const text = fs.readFileSync(f, 'utf8');
      if (/#EFECE4|accent-\[#C83E2B\]|accent-\[#111110\]/i.test(text)) {
        badHexHits.push(path.relative(srcRoot, f));
      }
    }
    expect(badHexHits).toEqual([]);
  });
});
