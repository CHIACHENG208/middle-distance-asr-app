export const FONT_PRESETS = [
  {
    id: 'editorial',
    name: '清爽黑體',
    subtitle: '一般情況用這個',
    tag: '預設',
  },
  {
    id: 'precision',
    name: '清楚黑體',
    subtitle: '字比較粗，太陽下比較好認',
    tag: '較粗',
  },
  {
    id: 'instant',
    name: '手機內建字',
    subtitle: '不用下載字體，網路慢的時候用',
    tag: '最快',
  },
];

const STORAGE_KEY = 'mingde_font_preset';

export function applyFontPreset(presetId = 'editorial') {
  const valid = FONT_PRESETS.some((p) => p.id === presetId) ? presetId : 'editorial';
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-font-preset', valid);
  }
  try {
    localStorage.setItem(STORAGE_KEY, valid);
  } catch {
    // 忽略無痕模式儲存限制
  }
  return valid;
}

export function loadSavedFontPreset() {
  try {
    return localStorage.getItem(STORAGE_KEY) || 'editorial';
  } catch {
    return 'editorial';
  }
}
