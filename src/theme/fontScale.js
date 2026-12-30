// 字級（整體文字大小）：總管設定教練端／選手端的預設，個人可在自己的裝置上再調整。
// 作用方式：設定 <html data-font-scale>，由 styles/type.css 調整根字級；全站文字都以 rem 計，會一起縮放。

export const FONT_SCALES = [
  { id: 'sm', label: '小', percent: 93.75 },
  { id: 'md', label: '標準', percent: 100 },
  { id: 'lg', label: '大', percent: 112.5 },
  { id: 'xl', label: '特大', percent: 125 },
];

export const DEFAULT_FONT_SCALE = 'md';
export const FONT_SCALE_SIDES = ['coach', 'athlete'];

const VALID_IDS = new Set(FONT_SCALES.map((s) => s.id));
const personalKey = (side) => `mingde_font_scale_${side}`;

export function isValidFontScale(id) {
  return VALID_IDS.has(id);
}

export function fontScaleLabel(id) {
  return FONT_SCALES.find((s) => s.id === id)?.label || '標準';
}

/** 清理 app_config.font_scale：{ coach, athlete } 各自只能是有效選項 */
export function normalizeFontScaleConfig(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  return Object.fromEntries(
    FONT_SCALE_SIDES.map((side) => [side, isValidFontScale(src[side]) ? src[side] : DEFAULT_FONT_SCALE])
  );
}

/** 個人設定（本機）。null 表示跟隨總管預設 */
export function loadPersonalFontScale(side) {
  try {
    const v = localStorage.getItem(personalKey(side));
    return isValidFontScale(v) ? v : null;
  } catch {
    return null;
  }
}

export function savePersonalFontScale(side, id) {
  try {
    if (isValidFontScale(id)) localStorage.setItem(personalKey(side), id);
    else localStorage.removeItem(personalKey(side));
  } catch {
    // 無痕模式等情況無法儲存，仍照常套用
  }
}

/** 實際套用的字級：個人設定優先，否則用總管預設 */
export function resolveFontScale({ side, fontScaleConfig, personal }) {
  if (isValidFontScale(personal)) return personal;
  return normalizeFontScaleConfig(fontScaleConfig)[side] || DEFAULT_FONT_SCALE;
}

export function applyFontScale(id) {
  const valid = isValidFontScale(id) ? id : DEFAULT_FONT_SCALE;
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-font-scale', valid);
  }
  return valid;
}
