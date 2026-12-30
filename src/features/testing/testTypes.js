/** 測驗登錄的項目：名稱、單位、填寫範例，以及數字是不是越小越好 */
export const TEST_TYPES = [
  { id: 'fly30m', label: 'Flying 30m', unit: '秒', placeholder: '例：3.45', lowerIsBetter: true },
  { id: 'mas3000m', label: '3000m', unit: '分:秒', placeholder: '例：10:35', lowerIsBetter: true },
  { id: 'rmSquat', label: '深蹲', unit: '公斤，或重量x下數', placeholder: '例：80 或 70x5', lowerIsBetter: false },
  { id: 'rmClean', label: '上搏', unit: '公斤，1–3 下的實際重量', placeholder: '例：55', lowerIsBetter: false },
  { id: 'cmj3avg', label: '垂直跳', unit: '公分，跳三次', placeholder: '例：42,43,42.5', lowerIsBetter: false },
  { id: 'heightCm', label: '身高', unit: '公分', placeholder: '例：168.5', lowerIsBetter: false },
];
