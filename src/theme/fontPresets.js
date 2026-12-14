export const FONT_PRESETS = [
  {
    id: 'editorial',
    name: '田徑公報混搭（預設）',
    subtitle: '思源宋體大標 · Barlow 計時數字 · JetBrains 讀秒',
    tag: 'NYT × 賽事感',
  },
  {
    id: 'precision',
    name: '精密儀表黑體',
    subtitle: '昭源黑體 · Barlow 計時數字 · JetBrains 讀秒',
    tag: '高密度專注',
  },
  {
    id: 'instant',
    name: '零延遲原生系統字',
    subtitle: '不載入外部字體，操場弱網環境極速渲染',
    tag: 'McMaster 極速',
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
