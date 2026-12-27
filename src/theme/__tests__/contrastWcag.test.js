import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { THEME_OPTIONS, THEME_PALETTES, contrastRatio, hexToRgbTuple } from '../themePalettes';

const ROOT = path.resolve(process.cwd());

describe('v6.0 三套語意主題 WCAG AA / AAA 對比度數學護欄', () => {
  for (const [themeName, pal] of Object.entries(THEME_PALETTES)) {
    it(`[${themeName}] 主文字與次文字在 paper / surface / subtle / tint 底色全數 >= WCAG AA 4.5:1`, () => {
      // 主文字 ink 須達 AAA 7:1 以上
      for (const bgKey of ['paper', 'surface', 'subtle', 'trackTint', 'turfTint', 'sandTint']) {
        const ratio = contrastRatio(pal.fg.ink, pal.bg[bgKey]);
        expect(ratio, `${themeName}: fg.ink on bg.${bgKey}`).toBeGreaterThanOrEqual(7.0);
      }

      // 次文字 muted 在主要底色須達 AA 4.5:1 以上
      for (const bgKey of ['paper', 'surface', 'subtle']) {
        const ratio = contrastRatio(pal.fg.muted, pal.bg[bgKey]);
        expect(ratio, `${themeName}: fg.muted on bg.${bgKey}`).toBeGreaterThanOrEqual(4.5);
      }
    });

    it(`[${themeName}] 強調色文字（track / turf / sand）在主要底色與自身 tint 底色全數 >= WCAG AA 4.5:1`, () => {
      for (const bgKey of ['paper', 'surface', 'trackTint']) {
        expect(contrastRatio(pal.fg.track, pal.bg[bgKey]), `${themeName}: fg.track on ${bgKey}`).toBeGreaterThanOrEqual(4.5);
      }
      for (const bgKey of ['paper', 'surface', 'turfTint']) {
        expect(contrastRatio(pal.fg.turf, pal.bg[bgKey]), `${themeName}: fg.turf on ${bgKey}`).toBeGreaterThanOrEqual(4.5);
      }
      for (const bgKey of ['paper', 'surface', 'sandTint']) {
        expect(contrastRatio(pal.fg.sand, pal.bg[bgKey]), `${themeName}: fg.sand on ${bgKey}`).toBeGreaterThanOrEqual(4.5);
      }
    });

    it(`[${themeName}] 實心按鈕與深色標頭（bg.track / bg.turf / bg.sand / bg.ink）配純白字全數 >= WCAG AA 4.5:1`, () => {
      for (const solidKey of ['track', 'trackDark', 'turf', 'sand', 'ink']) {
        // 金色這類亮色主色配白字讀不清楚，主題可另訂 fg.onTrack（深色字），主色按鈕改用它來檢查
        const onColor = (solidKey === 'track' || solidKey === 'trackDark') && pal.fg.onTrack ? pal.fg.onTrack : pal.fg.onSolid;
        const ratio = contrastRatio(onColor, pal.bg[solidKey]);
        expect(ratio, `${themeName}: text on bg.${solidKey}`).toBeGreaterThanOrEqual(4.5);
      }
      // 計分板琥珀字在 bg.ink 底色亦須清晰高對比
      expect(contrastRatio('#F59E0B', pal.bg.ink), `${themeName}: split amber on bg.ink`).toBeGreaterThanOrEqual(4.5);
    });
  }

  it('新 8 套：深色大塊與「要留意」的字都讀得清楚', () => {
    const fresh = Object.entries(THEME_PALETTES).filter(([, pal]) => pal.hero);
    expect(fresh).toHaveLength(8);
    for (const [name, { bg, fg, hero }] of fresh) {
      for (const key of ['fg', 'soft', 'accent']) expect(contrastRatio(hero[key], hero.bg), `${name}: hero.${key}`).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(hero.onAccent, hero.accent), `${name}: 按鈕字`).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(hero.mid, hero.bg), `${name}: 只填練前那一段`).toBeGreaterThanOrEqual(3);
      for (const key of ['surface', 'alertTint']) expect(contrastRatio(fg.alert, bg[key]), `${name}: alert on ${key}`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('原本的 10 套都還在，選單裡新的排前面', () => {
    const old = ['light', 'mono', 'pro', 'pro-night', 'olympic', 'forest', 'sunrise', 'dark', 'midnight', 'stadium'];
    expect(THEME_OPTIONS.filter((o) => !o.isNew).map((o) => o.id)).toEqual(old);
    expect(THEME_OPTIONS.slice(0, 8).every((o) => o.isNew && THEME_PALETTES[o.id])).toBe(true);
  });

  it('src/index.css 內宣告之 RGB 變數與 themePalettes.js 完全一致', () => {
    const css = fs.readFileSync(path.join(ROOT, 'src/index.css'), 'utf-8');
    for (const [, pal] of Object.entries(THEME_PALETTES)) {
      for (const hex of [pal.bg.paper, pal.bg.surface, pal.fg.ink, pal.fg.track, pal.fg.turf, pal.fg.sand, ...(pal.hero ? [pal.fg.alert, ...Object.values(pal.hero)] : [])]) {
        const tuple = hexToRgbTuple(hex).join(' ');
        expect(css).toContain(tuple);
      }
    }
  });
});
