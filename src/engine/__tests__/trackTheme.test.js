import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { FONT_PRESETS, applyFontPreset } from '../../theme/fontPresets';
import { normalizeAppConfig } from '../../utils/storage';

const ROOT = path.resolve(process.cwd());

function walkFiles(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === '__tests__' || entry.name === 'node_modules') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkFiles(full, out);
    else if (/\.(js|jsx|css)$/.test(entry.name)) out.push(full);
  }
  return out;
}

describe('v3.0 Track Editorial × Precision Timing 視覺與字體系統', () => {
  it('提供三組完整字體排印預設並對無效值安全退回 editorial', () => {
    const ids = FONT_PRESETS.map((p) => p.id);
    expect(ids).toEqual(['editorial', 'precision', 'instant']);
    for (const p of FONT_PRESETS) {
      expect(p.name.length).toBeGreaterThan(2);
      expect(p.subtitle.length).toBeGreaterThan(4);
      expect(p.tag.length).toBeGreaterThan(1);
    }
    expect(applyFontPreset('precision')).toBe('precision');
    expect(applyFontPreset('instant')).toBe('instant');
    expect(applyFontPreset('invalid-preset')).toBe('editorial');
  });

  it('app_config 預設套用 editorial 字體組合並能保留自訂選擇', () => {
    const defCfg = normalizeAppConfig({});
    expect(defCfg.coach_ui_layout.fontPreset).toBe('editorial');

    const customCfg = normalizeAppConfig({
      coach_ui_layout: { fontPreset: 'precision' },
    });
    expect(customCfg.coach_ui_layout.fontPreset).toBe('precision');
  });

  it('index.html 與 vite.config.js 正確配置三階字體與 CJK 離線切片快取上限 (>=100)', () => {
    const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf-8');
    expect(html).toContain('data-font-preset="editorial"');
    // 2026-12 介面翻新：不再載入思源宋體（大標改黑體，也省一套中文字型下載）
    expect(html).not.toContain('Noto+Serif+TC');
    expect(html).toContain('Barlow+Condensed');
    expect(html).toContain('Chiron+Hei+HK');
    expect(html).toContain('JetBrains+Mono');
    expect(html).toContain('#111110');

    const viteCfg = fs.readFileSync(path.join(ROOT, 'vite.config.js'), 'utf-8');
    expect(viteCfg).toContain('google-fonts-stylesheets');
    expect(viteCfg).toContain('google-fonts-webfonts');
    const match = viteCfg.match(/cacheName:\s*'google-fonts-webfonts'[\s\S]*?maxEntries:\s*(\d+)/);
    expect(match).not.toBeNull();
    expect(Number(match[1])).toBeGreaterThanOrEqual(100);
  });

  it('全站去 AI 化與統一 Track Editorial 視覺防線：零 Sparkles、零毛玻璃、零漸層、零舊版藍紫圓角殘留、零禁用詞', () => {
    const files = walkFiles(path.join(ROOT, 'src'));
    const sparklesHits = [];
    const blurHits = [];
    const gradHits = [];
    const legacyColorHits = [];
    const legacyRoundedHits = [];
    const forbiddenWordHits = [];

    for (const file of files) {
      const content = fs.readFileSync(file, 'utf-8');
      const rel = path.relative(ROOT, file);
      if (/\bSparkles\b/.test(content)) sparklesHits.push(rel);
      // 例外：iOS 原生風格的底部分頁列依 Apple HIG 使用半透明材質（.liquid-glass 液態玻璃，只寫在 src/styles/glass.css）
      if (/backdrop-blur/.test(content)) blurHits.push(rel);
      if (/bg-gradient-to-/.test(content)) gradHits.push(rel);
      if (/\b(bg|text)-(blue|indigo|cyan|violet)-/.test(content)) legacyColorHits.push(rel);
      if (/\brounded-(xl|2xl|3xl)\b/.test(content)) legacyRoundedHits.push(rel);
      if (/叮嚀/.test(content)) forbiddenWordHits.push(rel);
    }

    expect(sparklesHits).toEqual([]);
    expect(blurHits).toEqual([]);
    expect(gradHits).toEqual([]);
    expect(legacyColorHits).toEqual([]);
    expect(legacyRoundedHits).toEqual([]);
    expect(forbiddenWordHits).toEqual([]);
  });
});
