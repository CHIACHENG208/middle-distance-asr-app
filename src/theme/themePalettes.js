/**
 * 明德田徑三套語意色彩系統（單一真相來源，與 src/index.css RGB 變數嚴格對齊）
 * - light：日間紀錄紙模式（Track Field Paper）
 * - dark：夜間高對比暗色模式（Track Night）
 * - stadium：比賽日沉浸式體育場模式（Stadium Arena，於 /athlete/race 自動啟用）
 *
 * 設計原則：分離底色（bg）與文字前景色（fg），確保：
 * 1) 任何 fg 文字落在 paper / surface / subtle 與對應 tint 底色皆 >= WCAG AA 4.5:1（主文字 >= 15:1 AAA）
 * 2) 任何實心按鈕（bg.track / bg.turf / bg.sand / bg.ink）搭配純白字 (#FFFFFF) 皆 >= WCAG AA 4.5:1
 */

export const THEME_PALETTES = {
  light: {
    bg: {
      paper: '#F5F2EA',
      surface: '#FFFFFF',
      subtle: '#ECE8DE',
      ink: '#141518',
      track: '#B83220',
      trackDark: '#962718',
      trackTint: '#FCEEEB',
      turf: '#16653E',
      turfTint: '#EAF6EF',
      sand: '#9A4506',
      sandTint: '#FDF3E3',
      split: '#F59E0B',
    },
    fg: {
      ink: '#121211',
      muted: '#524E48',
      track: '#B83220',
      turf: '#16653E',
      sand: '#9A4506',
      split: '#9A4506',
      onSolid: '#FFFFFF',
    },
    border: {
      line: '#DCD6CA',
      strong: '#121211',
    },
  },
  dark: {
    bg: {
      paper: '#0F1012',
      surface: '#191B1F',
      subtle: '#23262C',
      ink: '#282C34',
      track: '#B83220',
      trackDark: '#962718',
      trackTint: '#311715',
      turf: '#16653E',
      turfTint: '#11291D',
      sand: '#9A4506',
      sandTint: '#2D210E',
      split: '#F59E0B',
    },
    fg: {
      ink: '#F4F2EC',
      muted: '#B0ABA0',
      track: '#FF7A66',
      turf: '#4ADE80',
      sand: '#FBBF24',
      split: '#FBBF24',
      onSolid: '#FFFFFF',
    },
    border: {
      line: '#32353D',
      strong: '#D6D2C8',
    },
  },
  stadium: {
    bg: {
      paper: '#090A0D',
      surface: '#13151A',
      subtle: '#1C1F26',
      ink: '#1A1E26',
      track: '#B83220',
      trackDark: '#962718',
      trackTint: '#361513',
      turf: '#16653E',
      turfTint: '#0F2A1E',
      sand: '#9A4506',
      sandTint: '#30220C',
      split: '#FFC107',
    },
    fg: {
      ink: '#FFFFFF',
      muted: '#B8B4AA',
      track: '#FF7A66',
      turf: '#34D399',
      sand: '#FFC107',
      split: '#FFC107',
      onSolid: '#FFFFFF',
    },
    border: {
      line: '#2B2F3A',
      strong: '#E5E2DA',
    },
  },
};

export function hexToRgbTuple(hex) {
  const clean = String(hex || '').replace('#', '').trim();
  const num = parseInt(clean, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

/** W3C WCAG 2.1 相對亮度（Relative Luminance） */
export function relativeLuminance(hex) {
  const [r, g, b] = hexToRgbTuple(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** W3C WCAG 2.1 對比度（1 ~ 21） */
export function contrastRatio(hexA, hexB) {
  const l1 = relativeLuminance(hexA);
  const l2 = relativeLuminance(hexB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}
