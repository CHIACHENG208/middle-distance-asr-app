/**
 * 明德田徑多套語意色彩系統（單一真相來源，與 src/index.css RGB 變數嚴格對齊）
 * 原版保留：
 * - light：紅土紀錄紙（預設，Track Field Paper）
 * - dark：夜跑暗色（Track Night）
 * - stadium：體育場夜賽（Stadium Arena，自己選了才會用）
 * 新增可選：
 * - olympic：奧運藍跑道（淺色，Mondo Blue Track）
 * - forest：森林越野（淺色，Hayward Pine）
 * - sunrise：晨操暖杏（淺色，Warm Copper）
 * - midnight：午夜藍場館（深色，Midnight Arena）
 * 2026-12 新增（不只換主色，連圓角、框線、導覽欄都跟著變，見 index.css）：
 * - mono：墨白（版面黑白、細黑框、近直角；狀態色與課表類型色保留）
 * - pro / pro-night：專業白金／專業黑金雙旗艦版（霧面香檳暖金、零金屬反光漸層、建築微倒角、多層次精工卡片與霧面分頁塢）
 * 2026-12 樣張 8 套（isNew）：meadow / mint / brick / navy / lemon / berry / pine / gold。
 *   hero 是深色大塊的顏色，fg.alert 是「要留意」的字色，和主色分開。
 *
 * 設計原則：分離底色（bg）與文字前景色（fg），確保：
 * 1) 任何 fg 文字落在 paper / surface / subtle 與對應 tint 底色皆 >= WCAG AA 4.5:1（主文字 >= 7:1 AAA）
 * 2) 任何實心按鈕（bg.track / bg.turf / bg.sand / bg.ink）搭配純白字 (#FFFFFF) 皆 >= WCAG AA 4.5:1
 */

export const THEME_OPTIONS = [
  { id: 'meadow', label: '晨間草場', desc: '淺草綠底、深綠主色、嫩綠重點', isDark: false, isNew: true },
  { id: 'mint', label: '薄荷深青', desc: '淡薄荷底、深青主色', isDark: false, isNew: true },
  { id: 'brick', label: '跑道磚紅', desc: '暖米底、磚紅主色、淡橘重點', isDark: false, isNew: true },
  { id: 'navy', label: '海軍蜜桃', desc: '冷灰底、海軍藍主色、蜜桃重點', isDark: false, isNew: true },
  { id: 'lemon', label: '石墨檸檬', desc: '暖灰底、石墨主色、檸檬黃重點', isDark: false, isNew: true },
  { id: 'berry', label: '莓果粉白', desc: '粉白底、莓紅主色', isDark: false, isNew: true },
  { id: 'pine', label: '夜間松林', desc: '深色，松綠大塊、嫩綠重點', isDark: true, isNew: true },
  { id: 'gold', label: '夜間黑金', desc: '深色，暖黑大塊、霧金重點', isDark: true, isNew: true },
  { id: 'light', label: '紅土紀錄紙', desc: '經典原版暖紙與跑道紅', isDark: false },
  { id: 'mono', label: '墨白', desc: '版面黑白、細框直角；狀態與課表類型保留顏色', isDark: false },
  { id: 'pro', label: '專業・白金', desc: '暖白瓷 × 霧面香檳金，無金屬反光、立體精工卡片', isDark: false },
  { id: 'pro-night', label: '專業・黑金', desc: '曜石黑 × 霧面琥珀金，無金屬反光、高對比儀表板', isDark: true },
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
  meadow: {
    bg: { paper: '#E7ECE4', surface: '#FFFFFF', subtle: '#E4E9E1', ink: '#1E3B2C', track: '#1E3B2C', trackDark: '#182F23', trackTint: '#EBEDEC', turf: '#2B6B45', turfTint: '#EAF0EC', sand: '#8F4805', sandTint: '#FDF2E2', split: '#F59E0B', alertTint: '#F7E4DF' },
    fg: { ink: '#1E3B2C', muted: '#55625A', track: '#1E3B2C', turf: '#2B6B45', sand: '#8F4805', split: '#8F4805', alert: '#9B3324', onSolid: '#FFFFFF' },
    border: { line: '#CBD3CD', strong: '#1E3B2C' },
    hero: { bg: '#1E3B2C', fg: '#FFFFFF', soft: '#D5E0D8', accent: '#CBE3B0', onAccent: '#1E3B2C', off: '#456354', mid: '#8FB39C' },
  },
  mint: {
    bg: { paper: '#E2EDEB', surface: '#FFFFFF', subtle: '#DFE9E8', ink: '#0E4547', track: '#0E4547', trackDark: '#0B3739', trackTint: '#E9EEEE', turf: '#1F6B45', turfTint: '#E9F0EC', sand: '#8F4805', sandTint: '#FDF2E2', split: '#F59E0B', alertTint: '#F9E4DD' },
    fg: { ink: '#0E3A3C', muted: '#4C6163', track: '#0E4547', turf: '#1F6B45', sand: '#8F4805', split: '#8F4805', alert: '#A8341F', onSolid: '#FFFFFF' },
    border: { line: '#C4D1D0', strong: '#0E3A3C' },
    hero: { bg: '#0E4547', fg: '#FFFFFF', soft: '#CFE3E1', accent: '#A8E0CE', onAccent: '#0B3335', off: '#35666A', mid: '#7FB3AE' },
  },
  brick: {
    bg: { paper: '#F5ECE8', surface: '#FFFFFF', subtle: '#F0E3DE', ink: '#371A13', track: '#A32E18', trackDark: '#822513', trackTint: '#F7ECEA', turf: '#16653E', turfTint: '#E8F0EC', sand: '#8F4805', sandTint: '#FDF2E2', split: '#F59E0B', alertTint: '#F1DDD5' },
    fg: { ink: '#371A13', muted: '#6E5750', track: '#A32E18', turf: '#16653E', sand: '#8F4805', split: '#8F4805', alert: '#371A13', onSolid: '#FFFFFF' },
    border: { line: '#DCCECA', strong: '#371A13' },
    hero: { bg: '#A32E18', fg: '#FFFFFF', soft: '#FFE1D6', accent: '#FFD0B5', onAccent: '#4A150A', off: '#C4614D', mid: '#E39A86' },
  },
  navy: {
    bg: { paper: '#EAEEF1', surface: '#FFFFFF', subtle: '#E3E8EC', ink: '#13283A', track: '#13283A', trackDark: '#0F202E', trackTint: '#EAECED', turf: '#16653E', turfTint: '#E8F0EC', sand: '#8F4805', sandTint: '#FDF2E2', split: '#F59E0B', alertTint: '#FBE5DD' },
    fg: { ink: '#13283A', muted: '#536270', track: '#13283A', turf: '#16653E', sand: '#8F4805', split: '#8F4805', alert: '#A8341F', onSolid: '#FFFFFF' },
    border: { line: '#C9D1D7', strong: '#13283A' },
    hero: { bg: '#13283A', fg: '#FFFFFF', soft: '#CFDAE3', accent: '#FFC29C', onAccent: '#13283A', off: '#3D5468', mid: '#8299AB' },
  },
  lemon: {
    bg: { paper: '#F0EEEB', surface: '#FFFFFF', subtle: '#E8E5E1', ink: '#1A1919', track: '#1A1919', trackDark: '#151414', trackTint: '#EAEAEA', turf: '#16653E', turfTint: '#E8F0EC', sand: '#8F4805', sandTint: '#FDF2E2', split: '#F59E0B', alertTint: '#FAE3DD' },
    fg: { ink: '#1A1919', muted: '#62605D', track: '#1A1919', turf: '#16653E', sand: '#8F4805', split: '#8F4805', alert: '#B02A18', onSolid: '#FFFFFF' },
    border: { line: '#D1CFCC', strong: '#1A1919' },
    hero: { bg: '#1A1919', fg: '#FFFFFF', soft: '#D3D1CE', accent: '#E4F222', onAccent: '#1A1919', off: '#4C4B49', mid: '#A5A39F' },
  },
  berry: {
    bg: { paper: '#F6EBEF', surface: '#FFFFFF', subtle: '#F1E3E9', ink: '#7A1B45', track: '#7A1B45', trackDark: '#621637', trackTint: '#F3EAEE', turf: '#16653E', turfTint: '#E8F0EC', sand: '#8F4805', sandTint: '#FDF2E2', split: '#F59E0B', alertTint: '#FBE6D6' },
    fg: { ink: '#45132A', muted: '#725863', track: '#7A1B45', turf: '#16653E', sand: '#8F4805', split: '#8F4805', alert: '#9A3D08', onSolid: '#FFFFFF' },
    border: { line: '#DDCCD3', strong: '#45132A' },
    hero: { bg: '#7A1B45', fg: '#FFFFFF', soft: '#F3D7E2', accent: '#FBCBDC', onAccent: '#4F0F2B', off: '#A0557A', mid: '#C98BA6' },
  },
  pine: {
    bg: { paper: '#0E1411', surface: '#1A221D', subtle: '#2B362F', ink: '#23392C', track: '#CBE3B0', trackDark: '#A2B68D', trackTint: '#313B30', turf: '#1D6B49', turfTint: '#1B3227', sand: '#9A4506', sandTint: '#2F2F1F', split: '#F2B867', alertTint: '#3E211A' },
    fg: { ink: '#EDF3EC', muted: '#A3B0A6', track: '#CBE3B0', turf: '#7FD3A0', sand: '#F2B867', split: '#F2B867', alert: '#FF9B80', onSolid: '#FFFFFF', onTrack: '#14261B' },
    border: { line: '#425046', strong: '#EDF3EC' },
    hero: { bg: '#23392C', fg: '#FFFFFF', soft: '#C5D6C9', accent: '#CBE3B0', onAccent: '#14261B', off: '#48634F', mid: '#7FA38B' },
  },
  gold: {
    bg: { paper: '#0C0C0B', surface: '#191815', subtle: '#2D2A24', ink: '#2B2619', track: '#E0B656', trackDark: '#B39245', trackTint: '#332D1D', turf: '#1D6B49', turfTint: '#1A2A20', sand: '#9A4506', sandTint: '#2E2618', split: '#F2B867', alertTint: '#3A1F14' },
    fg: { ink: '#F4F0E6', muted: '#ADA699', track: '#E0B656', turf: '#5BC4A6', sand: '#F2B867', split: '#F2B867', alert: '#FF9468', onSolid: '#FFFFFF', onTrack: '#171206' },
    border: { line: '#4A453A', strong: '#F4F0E6' },
    hero: { bg: '#2B2619', fg: '#F4F0E6', soft: '#D3CBB9', accent: '#E0B656', onAccent: '#171206', off: '#5B5139', mid: '#9C8650' },
  },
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
      paper: '#F4F1EA',
      surface: '#FFFFFF',
      subtle: '#EAE5DA',
      ink: '#191816',
      track: '#C89628',
      trackDark: '#B0811D',
      trackTint: '#FBF4E1',
      turf: '#1D6B57',
      turfTint: '#E4F1EC',
      sand: '#9E3E1C',
      sandTint: '#F7E7DF',
      split: '#D4A234',
    },
    fg: {
      ink: '#161513',
      muted: '#5C574E',
      track: '#855E10',
      turf: '#1D6B57',
      sand: '#9E3E1C',
      split: '#855E10',
      onSolid: '#FFFFFF',
      onTrack: '#171206',
    },
    border: {
      line: '#DFD9CC',
      strong: '#9E7620',
    },
  },
  'pro-night': {
    bg: {
      paper: '#0C0C0B',
      surface: '#151412',
      subtle: '#201E1A',
      ink: '#26231E',
      track: '#D6A63A',
      trackDark: '#BC8F29',
      trackTint: '#272011',
      turf: '#1D6B58',
      turfTint: '#10241E',
      sand: '#9C3D1A',
      sandTint: '#2A1710',
      split: '#ECC968',
    },
    fg: {
      ink: '#F4F0E6',
      muted: '#A8A194',
      track: '#E6BC5A',
      turf: '#5BC4A6',
      sand: '#F08A5D',
      split: '#ECC968',
      onSolid: '#FFFFFF',
      onTrack: '#171206',
    },
    border: {
      line: '#2D2A24',
      strong: '#C89B32',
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
