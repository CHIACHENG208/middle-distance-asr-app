/**
 * 平常的補強：基本操、拉力帶、環形短拉力帶、等長推牆。
 * 組數、次數、秒數都是起始值，教練在課表裡改；拉力帶輕重不先幫教練選。
 */
export const SUPP_PATTERNS = [
  { id: 'basic', label: '基本操', type: 'supp', equip: 'band', unit: 'm' },
  { id: 'band', label: '拉力帶', type: 'supp', equip: 'band', unit: 'reps' },
  { id: 'loop', label: '環形短拉力帶', type: 'supp', equip: 'loop', unit: 'per_side' },
  { id: 'isowall', label: '等長推牆', type: 'supp', equip: '', unit: 'seconds' },
];
const PATTERN = Object.fromEntries(SUPP_PATTERNS.map((p) => [p.id, p]));

const B = (id, name, pattern, sets, reps, unit, cue = '') => ({ id, name, pattern, sets, reps, unit, cue, equip: PATTERN[pattern].equip, level: 1 });

export const SUPP_RAW = [
  B('sb-askip1', '單腳 A Skip', 'basic', 2, 20, 'm', '只有一隻腳抬，另一隻腳輕輕墊步；回程換腳'),
  B('sb-bskip1', '單腳 B Skip', 'basic', 2, 20, 'm', '抬腿、往前伸、往下扒；回程換腳'),
  B('sb-kicklift', '一腳踢一腳抬', 'basic', 2, 20, 'm', '回程換腳'),

  B('bd-legcurl', '腿後收', 'band', 2, 15, 'reps', '收快、放慢，不要被帶子拉回去'),
  B('bd-crunch', '仰臥捲腹', 'band', 2, 15, 'reps', '下背貼地，慢慢躺回去'),
  B('bd-kneelift', '站姿提膝', 'band', 2, 12, 'per_side', '膝蓋抬到髖部高度，身體不要往後倒'),
  B('bd-hipext', '站姿後抬腿', 'band', 2, 12, 'per_side', '用臀部往後推，腰不要跟著動'),
  B('bd-adduct', '站姿腿內收', 'band', 2, 12, 'per_side', '身體站直，慢慢放回去'),
  B('bd-kneeext', '坐姿腿伸直', 'band', 2, 12, 'per_side', '伸直停 1 秒再放'),
  B('bd-row', '坐姿拉帶划船', 'band', 2, 15, 'reps', '肩膀往後夾，身體不要後仰'),

  B('lp-side', '側向走', 'loop', 2, 10, 'per_side', '膝蓋對準腳尖，帶子一直保持有拉力'),
  B('lp-monster', '前後斜向走', 'loop', 2, 10, 'm', '微蹲，步伐小，膝蓋不要往內夾'),
  B('lp-clam', '側躺蚌殼開合', 'loop', 2, 15, 'per_side', '骨盆不要往後轉'),
  B('lp-bridge', '臀橋撐膝', 'loop', 2, 12, 'reps', '頂端膝蓋往外撐，停 1 秒'),
  B('lp-abduct', '站姿側抬腿', 'loop', 2, 12, 'per_side', '身體不要歪一邊'),
  B('lp-march', '仰臥交替提膝', 'loop', 2, 10, 'per_side', '帶子套在腳掌，下背貼地'),

  B('iw-two', '雙腳推牆', 'isowall', 3, 20, 'seconds', '身體往前斜，從頭到腳一直線；用力推，照常呼吸'),
  B('iw-knee', '抬腿推牆', 'isowall', 2, 20, 'sec_side', '一腳抬到髖部高度，用力推；照常呼吸'),
  B('iw-lunge', '弓步推牆', 'isowall', 2, 20, 'sec_side', '後腳用力往地上踩；照常呼吸'),
];

/**
 * 動作庫別的分類已經有、平常補強也會做的動作：在補強的分類裡直接沿用，不另外多開一個同名動作。
 * 原本的分類和劑量不動。
 */
export const SUPP_BORROW = {
  'a-skip': { pattern: 'basic', sets: 2, reps: 20, unit: 'm' },
  'b-skip': { pattern: 'basic', sets: 2, reps: 20, unit: 'm' },
  'anti-rotation': { pattern: 'band', name: '抗旋轉', sets: 2, reps: 8, unit: 'per_side' },
  'wall-iso': { pattern: 'isowall', name: '踮腳半蹲推牆', sets: 3, reps: 20, unit: 'seconds' },
};

/** 整組一次加入：分類裡最前面、最常做的幾個 */
export const SUPP_SETS = [
  { id: 'basic', label: '基本操', picks: ['a-skip', 'b-skip', 'sb-askip1', 'sb-bskip1', 'sb-kicklift'] },
  { id: 'band', label: '拉力帶', picks: ['bd-legcurl', 'bd-crunch', 'bd-kneelift', 'bd-hipext', 'bd-adduct'] },
  { id: 'loop', label: '環形短拉力帶', picks: ['lp-side', 'lp-monster', 'lp-clam', 'lp-bridge'] },
  { id: 'isowall', label: '等長推牆', picks: ['iw-two', 'iw-knee', 'iw-lunge'] },
];

/** 課表庫裡的四份補強；名稱和輔助訓練的快速按鈕共用 */
export const SUPP_SPECS = [
  { id: 'sp-basic', code: 'B01', name: '基本操（拉力帶）', set: 'basic' },
  { id: 'sp-band', code: 'B02', name: '拉力帶補強', set: 'band' },
  { id: 'sp-loop', code: 'B03', name: '環形短拉力帶', set: 'loop' },
  { id: 'sp-wall', code: 'B04', name: '等長推牆', set: 'isowall' },
];
