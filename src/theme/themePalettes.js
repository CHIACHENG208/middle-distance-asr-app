/**
 * 明德田徑多套語意色彩系統（單一真相來源，與 src/styles/ 的 RGB 變數嚴格對齊）
 * 原版保留：
 * - light：紅土紀錄紙（預設，Track Field Paper）
 * - dark：夜跑暗色（Track Night）
 * - stadium：體育場夜賽（Stadium Arena，自己選了才會用）
 * 新增可選：
 * - olympic：奧運藍跑道（淺色，Mondo Blue Track）
 * - forest：森林越野（淺色，Hayward Pine）
 * - sunrise：晨操暖杏（淺色，Warm Copper）
 * - midnight：午夜藍場館（深色，Midnight Arena）
 * 2026-12 新增（不只換主色，連圓角、框線、導覽欄都跟著變，見 src/styles/）：
 * - mono：墨白（版面黑白、細黑框、近直角；狀態色與課表類型色保留）
 * - pro / pro-night：專業白金／專業黑金雙旗艦版（霧面香檳暖金、零金屬反光漸層、建築微倒角、多層次精工卡片與霧面分頁塢）
 * 2026-12 樣張 8 套（isNew）：meadow / mint / brick / navy / lemon / berry / pine / gold。
 *   hero 是深色大塊的顏色，fg.alert 是「要留意」的字色，和主色分開。
 * 2026-12-28 起每套都多了主色的淡色和一個搭配色（用法見 docs/design-guide.md）：
 *   side 側邊欄、band 卡片標題列、cell／cellHard 課表格子、second 搭配色（只給選手回饋和比賽）。
 *
 * 設計原則：分離底色（bg）與文字前景色（fg），確保：
 * 1) 任何 fg 文字落在 paper / surface / subtle 與對應 tint 底色皆 >= WCAG AA 4.5:1（主文字 >= 7:1 AAA）
 * 2) 任何實心按鈕（bg.track / bg.turf / bg.sand / bg.ink）搭配純白字 (#FFFFFF) 皆 >= WCAG AA 4.5:1
 */

export const THEME_OPTIONS = [
  { id: 'meadow', label: '晨間草場', desc: '草綠底、深綠主色，搭奶油黃', isDark: false, isNew: true },
  { id: 'mint', label: '薄荷深青', desc: '薄荷底、深青主色，搭杏橘', isDark: false, isNew: true },
  { id: 'brick', label: '跑道磚紅', desc: '暖米底、磚紅主色，搭天藍', isDark: false, isNew: true },
  { id: 'navy', label: '海軍蜜桃', desc: '淺藍底、海軍藍主色，搭蜜桃', isDark: false, isNew: true },
  { id: 'lemon', label: '石墨檸檬', desc: '暖灰底、石墨主色，搭檸檬黃', isDark: false, isNew: true },
  { id: 'berry', label: '莓果粉白', desc: '粉底、莓紅主色，搭杏色', isDark: false, isNew: true },
  { id: 'pine', label: '夜間松林', desc: '深色，松綠大塊，搭蜂蜜黃', isDark: true, isNew: true },
  { id: 'gold', label: '夜間黑金', desc: '深色，暖黑大塊、霧金重點，搭鋼藍', isDark: true, isNew: true },
  { id: 'light', label: '紅土紀錄紙', desc: '暖紙底、跑道紅，搭天藍', isDark: false },
  { id: 'mono', label: '墨白', desc: '黑白灰、細框直角；狀態和課表類型保留顏色', isDark: false },
  { id: 'pro', label: '專業・白金', desc: '香檳底、霧金主色，搭天藍', isDark: false },
  { id: 'pro-night', label: '專業・黑金', desc: '深色，黑底霧金，搭鋼藍', isDark: true },
  { id: 'olympic', label: '奧運藍跑道', desc: '冰藍底、賽道藍，搭金色', isDark: false },
  { id: 'forest', label: '森林越野', desc: '松綠底、深森綠，搭杏色', isDark: false },
  { id: 'sunrise', label: '晨操暖杏', desc: '米杏底、赤陶主色，搭天藍', isDark: false },
  { id: 'dark', label: '夜跑暗色', desc: '深灰底、亮橘紅主色，搭橘色', isDark: true },
  { id: 'midnight', label: '午夜藍場館', desc: '深藍底、冰藍主色，搭蜂蜜黃', isDark: true },
  { id: 'stadium', label: '體育場夜賽', desc: '黑底、跑道紅，大塊用計分板亮金', isDark: true },
];

/**
 * 外觀選項「選單用深色」打開時：內容區換成淺灰（paper），一般的課表格子換成中性灰（cell），
 * 高強度的課、選手回饋、比賽都用搭配色（accent）。和 src/look.css 一致。
 */
export const NAV_LOOK = {
  meadow: { paper: '#E6EBE2', cell: '#ECECE8', accent: '#CBE3B0', desc: '深綠選單，搭淺草綠' },
  mint: { paper: '#E3EBE7', cell: '#ECECE8', accent: '#A8E0CE', desc: '深青選單，搭薄荷綠' },
  brick: { paper: '#EEE8E1', cell: '#ECECE8', accent: '#FFD0B5', desc: '磚紅選單，搭淺杏' },
  navy: { paper: '#E6EAEA', cell: '#ECECE8', accent: '#FFC29C', desc: '海軍藍選單，搭蜜桃' },
  lemon: { paper: '#EAE9E3', cell: '#ECECE8', accent: '#E4F222', desc: '石墨選單，搭檸檬黃' },
  berry: { paper: '#EEE7E6', cell: '#ECECE8', accent: '#FBCBDC', desc: '莓紅選單，搭淺粉' },
  pine: { paper: '#0E1411', cell: '#2A332C', accent: '#CBE3B0', desc: '深色，松綠選單，搭淺草綠' },
  gold: { paper: '#0C0C0B', cell: '#333029', accent: '#E0B656', desc: '深色，暖黑選單，搭霧金' },
  mono: { paper: '#E9E9E6', cell: '#E6E6E6', accent: '#111111', desc: '黑白灰、細框直角；狀態和課表類型保留顏色' },
  pro: { paper: '#EBE9E1', cell: '#ECECE8', accent: '#D6A63A', desc: '曜石黑選單，搭霧金' },
  'pro-night': { paper: '#0C0C0B', cell: '#33302A', accent: '#D6A63A', desc: '深色，暖黑選單，搭霧金' },
  light: { paper: '#ECE8E1', cell: '#ECECE8', accent: '#A2DEFD', desc: '墨黑選單，搭天藍' },
  dark: { paper: '#0F1012', cell: '#2E3035', accent: '#FBB08E', desc: '深色，炭灰選單，搭淺橘' },
  stadium: { paper: '#090A0D', cell: '#2D3036', accent: '#FFC107', desc: '深色，黑灰選單，搭計分板亮金' },
  olympic: { paper: '#E4EAED', cell: '#ECECE8', accent: '#F4D078', desc: '深藍選單，搭金色' },
  forest: { paper: '#E7EBE2', cell: '#ECECE8', accent: '#FCCA94', desc: '墨綠選單，搭杏色' },
  sunrise: { paper: '#EDE8DF', cell: '#ECECE8', accent: '#A2DEFD', desc: '深褐選單，搭天藍' },
  midnight: { paper: '#0A111D', cell: '#2A3139', accent: '#F7C56D', desc: '深色，深藍選單，搭蜂蜜黃' },
};

export const DARK_THEME_IDS = new Set(THEME_OPTIONS.filter((t) => t.isDark).map((t) => t.id));

export function isValidThemeId(id) {
  return THEME_OPTIONS.some((t) => t.id === id);
}

export function isDarkTheme(id) {
  return DARK_THEME_IDS.has(id);
}

export const THEME_PALETTES = {
  meadow: {
    bg: { paper: '#D5E5D3', surface: '#F8FCF7', subtle: '#DEEBDC', band: '#E0F1DE', side: '#C9E0C6', cell: '#DBECD8', cellHard: '#ABCEA7', second: '#F4E8C3', ink: '#1E3B2C', track: '#1E3B2C', trackDark: '#182F23', trackTint: '#D6E9D3', turf: '#2B6B45', turfTint: '#EAF0EC', sand: '#8F4805', sandTint: '#FDF2E2', split: '#F59E0B', alertTint: '#F7E4DF' },
    fg: { ink: '#1E3B2C', muted: '#576156', track: '#1E3B2C', turf: '#2B6B45', sand: '#8F4805', split: '#8F4805', second: '#5E4B00', alert: '#9B3324', onSolid: '#FFFFFF' },
    border: { line: '#BDCDBB', strong: '#1E3B2C' },
    hero: { bg: '#1E3B2C', fg: '#FFFFFF', soft: '#D5E0D8', accent: '#CBE3B0', onAccent: '#1E3B2C', off: '#456354', mid: '#8FB39C' },
  },
  mint: {
    bg: { paper: '#CAE6E4', surface: '#F5FCFB', subtle: '#D5ECEA', band: '#D6F2EF', side: '#BAE2DE', cell: '#CFEEEB', cellHard: '#91D1CC', second: '#FEE1D2', ink: '#0E4547', track: '#0E4547', trackDark: '#0B3739', trackTint: '#C9EBE8', turf: '#1F6B45', turfTint: '#E9F0EC', sand: '#8F4805', sandTint: '#FDF2E2', split: '#F59E0B', alertTint: '#F9E4DD' },
    fg: { ink: '#0E3A3C', muted: '#516160', track: '#0E4547', turf: '#1F6B45', sand: '#8F4805', split: '#8F4805', second: '#743C1C', alert: '#A8341F', onSolid: '#FFFFFF' },
    border: { line: '#B2CECB', strong: '#0E3A3C' },
    hero: { bg: '#0E4547', fg: '#FFFFFF', soft: '#CFE3E1', accent: '#A8E0CE', onAccent: '#0B3335', off: '#35666A', mid: '#7FB3AE' },
  },
  brick: {
    bg: { paper: '#EFDBD0', surface: '#FEF9F7', subtle: '#F3E3D9', band: '#FBE7DB', side: '#EDD2C2', cell: '#F7E1D5', cellHard: '#E2B9A0', second: '#D0EDFD', ink: '#371A13', track: '#A32E18', trackDark: '#822513', trackTint: '#F7ECEA', turf: '#16653E', turfTint: '#E8F0EC', sand: '#8F4805', sandTint: '#FDF2E2', split: '#F59E0B', alertTint: '#F1DDD5' },
    fg: { ink: '#371A13', muted: '#655A53', track: '#A32E18', turf: '#16653E', sand: '#8F4805', split: '#8F4805', second: '#20536C', alert: '#371A13', onSolid: '#FFFFFF' },
    border: { line: '#D6C3B8', strong: '#371A13' },
    hero: { bg: '#A32E18', fg: '#FFFFFF', soft: '#FFE1D6', accent: '#FFD0B5', onAccent: '#4A150A', off: '#C4614D', mid: '#E39A86' },
  },
  navy: {
    bg: { paper: '#D4E1EE', surface: '#F8FBFE', subtle: '#DDE8F1', band: '#E0EDF9', side: '#C9DBEB', cell: '#DAE8F5', cellHard: '#AAC6E0', second: '#FFE1D0', ink: '#13283A', track: '#13283A', trackDark: '#0F202E', trackTint: '#D6E5F4', turf: '#16653E', turfTint: '#E8F0EC', sand: '#8F4805', sandTint: '#FDF2E2', split: '#F59E0B', alertTint: '#FBE5DD' },
    fg: { ink: '#13283A', muted: '#565D64', track: '#13283A', turf: '#16653E', sand: '#8F4805', split: '#8F4805', second: '#733D18', alert: '#A8341F', onSolid: '#FFFFFF' },
    border: { line: '#BCC9D5', strong: '#13283A' },
    hero: { bg: '#13283A', fg: '#FFFFFF', soft: '#CFDAE3', accent: '#FFC29C', onAccent: '#13283A', off: '#3D5468', mid: '#8299AB' },
  },
  lemon: {
    bg: { paper: '#E2E0D6', surface: '#FBFAF8', subtle: '#E8E6DE', band: '#EEEBE1', side: '#DCD8CB', cell: '#E9E6DC', cellHard: '#C8C3AE', second: '#E9EEB0', ink: '#1A1919', track: '#1A1919', trackDark: '#151414', trackTint: '#E6E3D7', turf: '#16653E', turfTint: '#E8F0EC', sand: '#8F4805', sandTint: '#FDF2E2', split: '#F59E0B', alertTint: '#FAE3DD' },
    fg: { ink: '#1A1919', muted: '#5E5C57', track: '#1A1919', turf: '#16653E', sand: '#8F4805', split: '#8F4805', second: '#4F5106', alert: '#B02A18', onSolid: '#FFFFFF' },
    border: { line: '#CAC7BE', strong: '#1A1919' },
    hero: { bg: '#1A1919', fg: '#FFFFFF', soft: '#D3D1CE', accent: '#E4F222', onAccent: '#1A1919', off: '#4C4B49', mid: '#A5A39F' },
  },
  berry: {
    bg: { paper: '#EFD9E0', surface: '#FEF9FB', subtle: '#F2E1E7', band: '#FAE5EC', side: '#EDCFD9', cell: '#F6DFE7', cellHard: '#E1B4C4', second: '#FCE3C8', ink: '#7A1B45', track: '#7A1B45', trackDark: '#621637', trackTint: '#F5DBE4', turf: '#16653E', turfTint: '#E8F0EC', sand: '#8F4805', sandTint: '#FDF2E2', split: '#F59E0B', alertTint: '#FBE6D6' },
    fg: { ink: '#45132A', muted: '#65585D', track: '#7A1B45', turf: '#16653E', sand: '#8F4805', split: '#8F4805', second: '#694412', alert: '#9A3D08', onSolid: '#FFFFFF' },
    border: { line: '#D6C1C8', strong: '#45132A' },
    hero: { bg: '#7A1B45', fg: '#FFFFFF', soft: '#F3D7E2', accent: '#FBCBDC', onAccent: '#4F0F2B', off: '#A0557A', mid: '#C98BA6' },
  },
  pine: {
    bg: { paper: '#0E1411', surface: '#17211A', subtle: '#2B362F', band: '#1D3124', side: '#0E1811', cell: '#1F3025', cellHard: '#31533D', second: '#3B2B0D', ink: '#23392C', track: '#CBE3B0', trackDark: '#A2B68D', trackTint: '#313B30', turf: '#1D6B49', turfTint: '#1B3227', sand: '#9A4506', sandTint: '#2F2F1F', split: '#F2B867', alertTint: '#3E211A' },
    fg: { ink: '#EDF3EC', muted: '#A1AFA5', track: '#CBE3B0', turf: '#7FD3A0', sand: '#F2B867', split: '#F2B867', second: '#DCB87A', alert: '#FF9B80', onSolid: '#FFFFFF', onTrack: '#14261B' },
    border: { line: '#425046', strong: '#EDF3EC' },
    hero: { bg: '#23392C', fg: '#FFFFFF', soft: '#C5D6C9', accent: '#CBE3B0', onAccent: '#14261B', off: '#48634F', mid: '#7FA38B' },
  },
  gold: {
    bg: { paper: '#0C0C0B', surface: '#211E16', subtle: '#2D2A24', band: '#322A1B', side: '#18140D', cell: '#312B1E', cellHard: '#55492E', second: '#18313F', ink: '#2B2619', track: '#E0B656', trackDark: '#B39245', trackTint: '#332D1D', turf: '#1D6B49', turfTint: '#1A2A20', sand: '#9A4506', sandTint: '#2E2618', split: '#F2B867', alertTint: '#3A1F14' },
    fg: { ink: '#F4F0E6', muted: '#AFAAA0', track: '#E0B656', turf: '#5BC4A6', sand: '#F2B867', split: '#F2B867', second: '#90C6E6', alert: '#FF9468', onSolid: '#FFFFFF', onTrack: '#171206' },
    border: { line: '#4A453A', strong: '#F4F0E6' },
    hero: { bg: '#2B2619', fg: '#F4F0E6', soft: '#D3CBB9', accent: '#E0B656', onAccent: '#171206', off: '#5B5139', mid: '#9C8650' },
  },
  mono: {
    bg: {
      paper: '#DFDFDF',
      surface: '#FAFAFA',
      subtle: '#E6E6E6',
      band: '#EBEBEB', side: '#D8D8D8', cell: '#E6E6E6', cellHard: '#C2C2C2', second: '#E8E8E8',
      ink: '#111111',
      track: '#111110',
      trackDark: '#000000',
      trackTint: '#E3E3E3',
      turf: '#16653E',
      turfTint: '#EAF6EF',
      sand: '#9A4506',
      sandTint: '#FDF3E3',
      split: '#F59E0B',
      alertTint: '#FBE3DB',
    },
    fg: {
      ink: '#0A0A0A',
      muted: '#5D5D5D',
      track: '#111110',
      turf: '#16653E',
      sand: '#9A4506',
      split: '#9A4506',
      alert: '#A8341F',
      second: '#4D4D4D',
      onSolid: '#FFFFFF',
    },
    border: {
      line: '#C7C7C7',
      strong: '#000000',
    },
  },
  pro: {
    bg: {
      paper: '#E7DFCE',
      surface: '#FCFAF6',
      subtle: '#ECE6D8',
      band: '#F3EADA', side: '#E2D7C0', cell: '#EEE5D3', cellHard: '#D2C19D', second: '#D7EBF8',
      ink: '#191816',
      track: '#C89628',
      trackDark: '#B0811D',
      trackTint: '#FBF4E1',
      turf: '#1D6B57',
      turfTint: '#E4F1EC',
      sand: '#9E3E1C',
      sandTint: '#F7E7DF',
      split: '#D4A234',
      alertTint: '#FBE3DB',
    },
    fg: {
      ink: '#161513',
      muted: '#605C52',
      track: '#7B570F',
      turf: '#1D6956',
      sand: '#9E3E1C',
      split: '#855E10',
      alert: '#A8341F',
      second: '#315264',
      onSolid: '#FFFFFF',
      onTrack: '#171206',
    },
    border: {
      line: '#CEC6B6',
      strong: '#9E7620',
    },
  },
  'pro-night': {
    bg: {
      paper: '#0C0C0B',
      surface: '#211E17',
      subtle: '#201E1A',
      band: '#312B1D', side: '#18140E', cell: '#302B1F', cellHard: '#544932', second: '#18313F',
      ink: '#26231E',
      track: '#D6A63A',
      trackDark: '#BC8F29',
      trackTint: '#272011',
      turf: '#1D6B58',
      turfTint: '#10241E',
      sand: '#9C3D1A',
      sandTint: '#2A1710',
      split: '#ECC968',
      alertTint: '#3E211A',
    },
    fg: {
      ink: '#F4F0E6',
      muted: '#AFAAA1',
      track: '#E6BC5A',
      turf: '#5BC4A6',
      sand: '#F08A5D',
      split: '#ECC968',
      alert: '#FF9B80',
      second: '#90C6E6',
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
      paper: '#EADDD0',
      surface: '#FDFAF7',
      subtle: '#EFE4DA',
      band: '#F6E9DC', side: '#E7D5C3', cell: '#F2E3D6', cellHard: '#D9BDA2', second: '#D3ECFA',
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
      muted: '#625B54',
      track: '#AD2F1E',
      turf: '#16653E',
      sand: '#9A4506',
      split: '#9A4506',
      second: '#285368',
      onSolid: '#FFFFFF',
    },
    border: {
      line: '#D2C5B8',
      strong: '#121211',
    },
    heroAccent: { accent: '#A2DEFD', onAccent: '#10222B' },
  },
  dark: {
    bg: {
      paper: '#0F1012',
      surface: '#1C1E23',
      subtle: '#23262C',
      band: '#262B36', side: '#12151A', cell: '#272B35', cellHard: '#424A5D', second: '#43241C',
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
      muted: '#A7ABB3',
      track: '#FF7A66',
      turf: '#4ADE80',
      sand: '#FBBF24',
      split: '#FBBF24',
      second: '#F2A997',
      onSolid: '#FFFFFF',
    },
    border: {
      line: '#32353D',
      strong: '#D6D2C8',
    },
    heroAccent: { accent: '#FBB08E', onAccent: '#2B1B13' },
  },
  stadium: {
    bg: {
      paper: '#090A0D',
      surface: '#1B1E24',
      subtle: '#1C1F26',
      band: '#252B38', side: '#12151B', cell: '#262B36', cellHard: '#404A60', second: '#392C0C',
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
      muted: '#A6ABB4',
      track: '#FF7A66',
      turf: '#34D399',
      sand: '#FFC107',
      split: '#FFC107',
      second: '#D8BA79',
      onSolid: '#FFFFFF',
    },
    border: {
      line: '#2B2F3A',
      strong: '#E5E2DA',
    },
  },
  olympic: {
    bg: {
      paper: '#CFE2F6',
      surface: '#F7FBFE',
      subtle: '#D9E8F8',
      band: '#DDEDFE', side: '#C1DBF8', cell: '#D4E9FF', cellHard: '#9EC7F2', second: '#F7E7BF',
      ink: '#102038',
      track: '#164E96',
      trackDark: '#0F3A73',
      trackTint: '#E8F1FC',
      turf: '#146645',
      turfTint: '#E6F5EE',
      sand: '#9A4506',
      sandTint: '#FDF3E3',
      split: '#F59E0B',
      alertTint: '#FBE3DB',
    },
    fg: {
      ink: '#0E1C30',
      muted: '#535D69',
      track: '#164E96',
      turf: '#146645',
      sand: '#9A4506',
      split: '#9A4506',
      alert: '#A8341F',
      second: '#614900',
      onSolid: '#FFFFFF',
    },
    border: {
      line: '#B7CADD',
      strong: '#102038',
    },
    heroAccent: { accent: '#F4D078', onAccent: '#251E0E' },
  },
  forest: {
    bg: {
      paper: '#D7E4D4',
      surface: '#F8FCF7',
      subtle: '#DFEADC',
      band: '#E2F0DF', side: '#CCDFC7', cell: '#DDEBD9', cellHard: '#AFCCA9', second: '#FFE2C5',
      ink: '#13241B',
      track: '#1B5E3A',
      trackDark: '#13462B',
      trackTint: '#E6F3EC',
      turf: '#1E6641',
      turfTint: '#E8F5ED',
      sand: '#9A4506',
      sandTint: '#FDF3E3',
      split: '#F59E0B',
      alertTint: '#FBE3DB',
    },
    fg: {
      ink: '#112118',
      muted: '#586057',
      track: '#1B5E3A',
      turf: '#1E6641',
      sand: '#9A4506',
      split: '#9A4506',
      alert: '#A8341F',
      second: '#6D4204',
      onSolid: '#FFFFFF',
    },
    border: {
      line: '#BECCBB',
      strong: '#13241B',
    },
    heroAccent: { accent: '#FCCA94', onAccent: '#291D0F' },
  },
  sunrise: {
    bg: {
      paper: '#ECDDC9',
      surface: '#FDFAF5',
      subtle: '#F0E4D4',
      band: '#F8E9D4', side: '#E9D5B9', cell: '#F4E4CE', cellHard: '#DCBD91', second: '#D2EDFC',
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
      muted: '#635B4F',
      track: '#A43C12',
      turf: '#1F6342',
      sand: '#8F4805',
      split: '#8F4805',
      second: '#24536A',
      onSolid: '#FFFFFF',
    },
    border: {
      line: '#D3C5B1',
      strong: '#1F1812',
    },
    heroAccent: { accent: '#A2DEFD', onAccent: '#10222B' },
  },
  midnight: {
    bg: {
      paper: '#0A111D',
      surface: '#171F28',
      subtle: '#1B2840',
      band: '#1D2C40', side: '#0D1520', cell: '#1F2C3D', cellHard: '#314C6E', second: '#3B2B0D',
      ink: '#1E2D47',
      track: '#1D56A8',
      trackDark: '#154182',
      trackTint: '#142642',
      turf: '#16653E',
      turfTint: '#0F2A1E',
      sand: '#9A4506',
      sandTint: '#2E210D',
      split: '#FBBF24',
      alertTint: '#3E211A',
    },
    fg: {
      ink: '#F3F6FA',
      muted: '#A1ACBA',
      track: '#78B7FF',
      turf: '#4ADE80',
      sand: '#FBBF24',
      split: '#FBBF24',
      alert: '#FF9B80',
      second: '#DCB87A',
      onSolid: '#FFFFFF',
    },
    border: {
      line: '#2A3B57',
      strong: '#D4DFEE',
    },
    heroAccent: { accent: '#F7C56D', onAccent: '#271E0E' },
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
