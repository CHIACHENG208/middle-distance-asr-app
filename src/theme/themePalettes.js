/**
 * 明德田徑多套語意色彩系統（單一真相來源，與 src/index.css RGB 變數嚴格對齊）
 * 原版保留：
 * - light：紅土紀錄紙（預設，Track Field Paper）
 * - dark：夜跑暗色（Track Night）
 * - stadium：體育場夜賽（Stadium Arena，於 /athlete/race 自動啟用，亦可手動常駐）
 * 新增可選：
 * - olympic：奧運藍跑道（淺色，Mondo Blue Track）
 * - forest：森林越野（淺色，Hayward Pine）
 * - sunrise：晨操暖杏（淺色，Warm Copper）
 * - midnight：午夜藍場館（深色，Midnight Arena）
 * 2026-12 新增（不只換主色，連圓角、框線、導覽欄都跟著變，見 index.css）：
 * - mono：墨白（版面黑白、細黑框、近直角；狀態色與課表類型色保留）
 * - pro / pro-night：專業日夜兩版（象牙白＋黑導覽／純黑、金牌金（主色按鈕用深色字 onTrack）、直角、格線底、窄體標題、等寬數字、不用玻璃）
 *
 * 設計原則：分離底色（bg）與文字前景色（fg），確保：
 * 1) 任何 fg 文字落在 paper / surface / subtle 與對應 tint 底色皆 >= WCAG AA 4.5:1（主文字 >= 7:1 AAA）
 * 2) 任何實心按鈕（bg.track / bg.turf / bg.sand / bg.ink）搭配純白字 (#FFFFFF) 皆 >= WCAG AA 4.5:1
 */

export const THEME_OPTIONS = [
  { id: 'light', label: '紅土紀錄紙', desc: '經典原版暖紙與跑道紅', isDark: false },
  { id: 'mono', label: '墨白', desc: '版面黑白、細框直角；狀態與課表類型保留顏色', isDark: false },
  { id: 'pro', label: '專業・日（黑金）', desc: '象牙白內容＋黑色導覽、金牌金強調、直角窄體字', isDark: false },
  { id: 'pro-night', label: '專業・夜（黑金）', desc: '純黑底、金牌金強調、直角窄體字，夜間不刺眼', isDark: true },
  { id: 'olympic', label: '奧運藍跑道', desc: '清爽冰白與柏林藍賽道', isDark: false },
  { id: 'forest', label: '森林越野', desc: '柔和松綠紙感與護眼深森', isDark: false },
  { id: 'sunrise', label: '晨操暖杏', desc: '暖陽米杏與古銅赤陶', isDark: false },
  { id: 'dark', label: '夜跑暗色', desc: '經典深灰與高對比亮橘紅', isDark: true },
  { id: 'midnight', label: '午夜藍場館', desc: '深海夜空與冰藍計時燈', isDark: true },
  { id: 'stadium', label: '體育場夜賽', desc: '極黑大賽模式與計分板亮金', isDark: true },
];

export const DARK_THEME_IDS = new Set(THEME_OPTIONS.filter((t) => t.isDark).map((t) => t.id));

export function isValidThemeId(id) {
  return THEME_OPTIONS.some((t) => t.id === id);
}

export function isDarkTheme(id) {
  return DARK_THEME_IDS.has(id);
}

export const THEME_PALETTES = {
  mono: {
    bg: {
      paper: '#FFFFFF',
      surface: '#FFFFFE',
      subtle: '#EEEEEE',
      ink: '#111111',
      track: '#111110',
      trackDark: '#000000',
      trackTint: '#EBEBEC',
      turf: '#16653E',
      turfTint: '#EAF6EF',
      sand: '#9A4506',
      sandTint: '#FDF3E3',
      split: '#F59E0B',
    },
    fg: {
      ink: '#0A0A0A',
      muted: '#5C5C5C',
      track: '#111110',
      turf: '#16653E',
      sand: '#9A4506',
      split: '#9A4506',
      onSolid: '#FFFFFF',
    },
    border: {
      line: '#C8C8C8',
      strong: '#000000',
    },
  },
  pro: {
    bg: {
      paper: '#F4F3EF',
      surface: '#FFFFFF',
      subtle: '#E8E6DF',
      ink: '#141412',
      track: '#C9A227',
      trackDark: '#B08A1A',
      trackTint: '#FAF1D6',
      turf: '#1F6F5C',
      turfTint: '#E1EEE8',
      sand: '#A1401C',
      sandTint: '#F5E3DA',
      split: '#D4AF37',
    },
    fg: {
      ink: '#111110',
      muted: '#57554F',
      track: '#806208',
      turf: '#1F6F5D',
      sand: '#A1401D',
      split: '#806208',
      onSolid: '#FFFFFF',
      onTrack: '#1A1406',
    },
    border: {
      line: '#D9D5CA',
      strong: '#111110',
    },
  },
  'pro-night': {
    bg: {
      paper: '#0B0B0A',
      surface: '#151412',
      subtle: '#211F1B',
      ink: '#2A2722',
      track: '#D4AF37',
      trackDark: '#B8952A',
      trackTint: '#2A2312',
      turf: '#1D6B58',
      turfTint: '#10241E',
      sand: '#9C3D1A',
      sandTint: '#2A1710',
      split: '#F3D774',
    },
    fg: {
      ink: '#F2EEE4',
      muted: '#A8A296',
      track: '#E6C35C',
      turf: '#5BC4A6',
      sand: '#F08A5D',
      split: '#F3D774',
      onSolid: '#FFFFFF',
      onTrack: '#1A1406',
    },
    border: {
      line: '#35322B',
      strong: '#F2EEE4',
    },
  },
  light: {
    bg: {
      paper: '#F2F2F7',
      surface: '#FFFFFF',
      subtle: '#E5E5EA',
      ink: '#1C1C1E',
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
      ink: '#1C1C1E',
      muted: '#636366',
      track: '#B83220',
      turf: '#16653E',
      sand: '#9A4506',
      split: '#9A4506',
      onSolid: '#FFFFFF',
    },
    border: {
      line: '#D1D1D6',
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
  olympic: {
    bg: {
      paper: '#F2F6FA',
      surface: '#FFFFFF',
      subtle: '#E4ECF5',
      ink: '#102038',
      track: '#164E96',
      trackDark: '#0F3A73',
      trackTint: '#E8F1FC',
      turf: '#146645',
      turfTint: '#E6F5EE',
      sand: '#9A4506',
      sandTint: '#FDF3E3',
      split: '#F59E0B',
    },
    fg: {
      ink: '#0E1C30',
      muted: '#4A596E',
      track: '#164E96',
      turf: '#146645',
      sand: '#9A4506',
      split: '#9A4506',
      onSolid: '#FFFFFF',
    },
    border: {
      line: '#CFDCEB',
      strong: '#102038',
    },
  },
  forest: {
    bg: {
      paper: '#F2F5F0',
      surface: '#FFFFFF',
      subtle: '#E3EAE0',
      ink: '#13241B',
      track: '#1B5E3A',
      trackDark: '#13462B',
      trackTint: '#E6F3EC',
      turf: '#1E6641',
      turfTint: '#E8F5ED',
      sand: '#9A4506',
      sandTint: '#FDF3E3',
      split: '#F59E0B',
    },
    fg: {
      ink: '#112118',
      muted: '#4B5B51',
      track: '#1B5E3A',
      turf: '#1E6641',
      sand: '#9A4506',
      split: '#9A4506',
      onSolid: '#FFFFFF',
    },
    border: {
      line: '#D0DBC9',
      strong: '#13241B',
    },
  },
  sunrise: {
    bg: {
      paper: '#FAF5EC',
      surface: '#FFFFFF',
      subtle: '#F0E6D6',
      ink: '#1F1812',
      track: '#A63D12',
      trackDark: '#822D0B',
      trackTint: '#FDF0E8',
      turf: '#1F6342',
      turfTint: '#EAF5EE',
      sand: '#8F4805',
      sandTint: '#FCF2E0',
      split: '#F59E0B',
    },
    fg: {
      ink: '#1D1610',
      muted: '#5C5044',
      track: '#A63D12',
      turf: '#1F6342',
      sand: '#8F4805',
      split: '#8F4805',
      onSolid: '#FFFFFF',
    },
    border: {
      line: '#E2D5C1',
      strong: '#1F1812',
    },
  },
  midnight: {
    bg: {
      paper: '#0A111D',
      surface: '#121C2D',
      subtle: '#1B2840',
      ink: '#1E2D47',
      track: '#1D56A8',
      trackDark: '#154182',
      trackTint: '#142642',
      turf: '#16653E',
      turfTint: '#0F2A1E',
      sand: '#9A4506',
      sandTint: '#2E210D',
      split: '#FBBF24',
    },
    fg: {
      ink: '#F3F6FA',
      muted: '#A8B5C8',
      track: '#78B7FF',
      turf: '#4ADE80',
      sand: '#FBBF24',
      split: '#FBBF24',
      onSolid: '#FFFFFF',
    },
    border: {
      line: '#2A3B57',
      strong: '#D4DFEE',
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
