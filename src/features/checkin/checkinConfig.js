// 回報頁的固定選項與樣式。只放資料，不含邏輯。

export const CR10_VALUES = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
export const HOOPER_CHOICES = [1, 2, 3, 4, 5];

export const REDFLAG_CHECKS = [
  { key: 'focalBoneTendernessLt5cm', label: '小腿前側或局部單點壓痛 (<5cm)' },
  { key: 'singleLegHopPain', label: '單腳輕跳誘發明顯局部不適' },
  { key: 'nightPain', label: '夜間靜止時局部疼痛或影響睡眠' },
  { key: 'growthPlateRed', label: '膝下或腳跟生長階段局部不適且影響跑步' },
  { key: 'hamstringAcutePull', label: '大腿後側急性拉扯感或無法加速' },
];

export const PVL_PRESETS = [
  { id: 'low', label: '原地小跳、跳繩', wf: 1.0, defaultContacts: 20 },
  { id: 'med', label: '跨步跳、連續跳欄架', wf: 2.0, defaultContacts: 10 },
  { id: 'dj', label: '下落跳、單腳跳', wf: 3.0, defaultContacts: 6 },
  { id: 'tj', label: '全程三級跳', wf: 4.0, defaultContacts: 3 },
];

export const SPRINT_FIELDS = [
  { key: 'd60_79', label: '六到八成（m）' },
  { key: 'd80_89', label: '八到九成（m）' },
  { key: 'd90_94', label: '九成以上（m）' },
  { key: 'd95Plus', label: '全速（m）' },
];

export const FIELD_CLASS =
  'w-full h-11 px-3 rounded-xs border border-line bg-surface text-base font-bold text-ink num-precision';

export function cr10Tone(value) {
  if (value >= 8) return 'border-track bg-track text-white';
  if (value >= 5) return 'border-ink bg-ink text-white';
  return 'border-turf bg-turf text-white';
}
