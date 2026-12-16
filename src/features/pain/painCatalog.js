// 痛點紀錄的選項目錄。純資料，不含邏輯。
// 部位清單是「標準部位」，選手可以用「其他（自行輸入）」新增任何部位，不必等教練。

export const INJURY_SITE_GROUPS = [
  {
    id: 'lower',
    label: '下肢',
    sites: [
      { code: 'achilles', label: '阿基里斯腱' },
      { code: 'heel_plantar', label: '腳跟／足底筋膜' },
      { code: 'ankle', label: '踝關節' },
      { code: 'shin_front', label: '小腿前側（脛骨）' },
      { code: 'calf', label: '小腿後側（腓腸肌）' },
      { code: 'knee_front', label: '膝前（髕腱）' },
      { code: 'knee', label: '膝關節（其他）' },
      { code: 'hamstring', label: '大腿後側（膕繩肌）' },
      { code: 'quad', label: '大腿前側（股四頭肌）' },
      { code: 'adductor', label: '大腿內側（內收肌）' },
      { code: 'it_band', label: '大腿外側（髂脛束）' },
      { code: 'hip_groin', label: '髖部／鼠蹊' },
      { code: 'glute', label: '臀部' },
      { code: 'toes_forefoot', label: '腳趾／前掌' },
    ],
  },
  {
    id: 'trunk',
    label: '軀幹與上肢',
    sites: [
      { code: 'low_back', label: '下背' },
      { code: 'pelvis', label: '骨盆／薦髂' },
      { code: 'abdomen', label: '腹部' },
      { code: 'neck', label: '頸部' },
      { code: 'shoulder_arm', label: '肩膀／手臂' },
      { code: 'wrist_hand', label: '手腕／手' },
    ],
  },
];

/**
 * 骨骼壓力傷害可能發生的部位。青少年的痛感高低看不出傷勢輕重，所以不論幾分都要先由人確認。
 * 這份清單是保守的起始值，需由教練與防護員審核；不是診斷。
 */
export const BONE_CHECK_SITES = new Set([
  'shin_front',
  'ankle',
  'heel_plantar',
  'toes_forefoot',
  'hip_groin',
  'pelvis',
  'low_back',
]);

export const CUSTOM_SITE = { code: 'custom', label: '其他（自行輸入）' };

export const PAIN_TYPES = [
  { id: 'sharp', label: '刺痛' },
  { id: 'ache', label: '痠痛' },
  { id: 'dull', label: '悶痛' },
  { id: 'tight', label: '緊繃' },
  { id: 'stiff', label: '僵硬' },
  { id: 'pull', label: '拉扯感' },
  { id: 'tender', label: '按壓會痛' },
  { id: 'burning', label: '灼熱' },
  { id: 'numb', label: '麻或刺麻' },
  { id: 'cramp', label: '抽筋' },
];

export const PAIN_SIDES = [
  { id: 'left', label: '左' },
  { id: 'right', label: '右' },
  { id: 'both', label: '雙側' },
  { id: 'unknown', label: '不確定' },
];

export const PAIN_TIMINGS = [
  { id: 'during', label: '活動中' },
  { id: 'after', label: '活動後' },
  { id: 'morning', label: '隔天早上' },
  { id: 'night', label: '夜間' },
  { id: 'rest', label: '休息時' },
];

export const MAX_PAIN_ENTRIES = 12;

/** 程度的白話說明（NRS 0–10） */
export function nrsBand(nrs) {
  if (nrs <= 0) return { id: 'none', label: '無痛' };
  if (nrs <= 3) return { id: 'mild', label: '輕微' };
  if (nrs <= 6) return { id: 'moderate', label: '中等' };
  return { id: 'severe', label: '嚴重' };
}

export function findSiteLabel(code) {
  if (code === CUSTOM_SITE.code) return CUSTOM_SITE.label;
  for (const group of INJURY_SITE_GROUPS) {
    const hit = group.sites.find((s) => s.code === code);
    if (hit) return hit.label;
  }
  return code;
}

export function findTypeLabel(id) {
  return PAIN_TYPES.find((t) => t.id === id)?.label || id;
}

export function findTimingLabel(id) {
  return PAIN_TIMINGS.find((t) => t.id === id)?.label || id;
}
