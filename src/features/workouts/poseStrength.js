/** 重訓、核心、補強的姿勢資料，寫法見 poseVisual.js。at 是器材跟著身體哪裡走 */
const FEET = [2, -2, 90];
const plate = { kind: 'plate', at: 'hand', r: 10 };
const barNeck = { kind: 'plate', at: 'neck', r: 9 };
const db = { kind: 'db', at: 'hand' };
const kb = { kind: 'kb', at: 'hand' };
const medball = { kind: 'ball', at: 'hand', r: 7 };
const wall = { kind: 'wall', x: 30 };
const bench = { kind: 'bench', x: -16, h: 16, w: 52 };
const band = (from, at) => ({ kind: 'band', from, at });
const box = (h, x, w = 40) => ({ kind: 'box', h, x, w });

const BACK_ARMS = [-35, 150]; // 手扶背後的槓
const backSquat = (l, t) => [{ t: 4, a: BACK_ARMS, l: FEET, props: [barNeck] }, { t, a: BACK_ARMS, l, props: [barNeck] }];
const SUPINE = { t: -90, l: [135, 45, 90], wide: true };
const TABLE = [175, 90, 180]; // 躺著，髖和膝都彎 90 度
const front = (f) => ({ front: true, t: 0, a: [10, 5], A: [-10, -5], l: [7, 2, 90], L: [-7, -2, -90], ...f });
const prone = (l, L = l) => ({ t: 90, a: [80, 80], l, L, wide: true });
const DOWN = [-90, -90, -80];

export const STRENGTH_POSES = {
  // 爆發力
  'back-push-press': { title: '槓放背後，用腿蹬，順勢推過頭', frames: [{ t: 6, a: BACK_ARMS, l: [32, -20, 90], props: [barNeck] }, { t: 0, a: [176, 178], l: FEET, props: [plate] }] },
  'kneeling-snatch': { title: '跪著把髖往前頂，順勢把槓舉過頭', frames: [{ t: 25, a: [18, 22], l: [62, -92, -85], props: [plate] }, { t: 0, a: [174, 178], l: [0, -90, -85], props: [plate] }] },
  'kb-swing': { title: '髖往後坐，再往前頂，把壺鈴帶到胸口高', frames: [{ t: 58, a: [-25, -28], l: [35, -18, 90], props: [kb] }, { t: 0, a: [84, 86], l: FEET, props: [kb] }] },

  // 蹲
  'quarter-squat': { title: '往下蹲一點點就停住，馬上蹬起來', frames: backSquat([40, -20, 90], 16) },
  'half-squat': { title: '蹲到坐椅子的高度', frames: backSquat([78, -26, 90], 34) },
  'full-squat': { title: '蹲到大腿低於膝蓋，膝蓋對準腳尖', frames: backSquat([104, -34, 90], 42) },
  'goblet-squat': { title: '重量抱在胸前往下蹲', frames: [{ t: 2, a: [25, 140], l: FEET, props: [kb] }, { t: 28, a: [35, 140], l: [96, -32, 90], props: [kb] }] },
  'kbox-squat': { title: '快速站起，往下時用力煞住', frames: [{ t: 4, a: [30, 100], l: FEET, on: 5, props: [box(5, 0, 50), band([0, -5], 'hip')] }, { t: 30, a: [45, 100], l: [80, -28, 90], on: 5, props: [box(5, 0, 50), band([0, -5], 'hip')] }] },

  // 硬舉與單腳
  'landmine-rdl': { title: '單腳站，髖往後推，另一腳往後伸', frames: [{ t: 2, a: [8, 14], l: FEET, x: -16, props: [{ kind: 'landmine', to: [46, -3] }] }, { t: 72, a: [0, 0], l: [14, -10, 90], L: [-72, -72, -10], x: -14, props: [{ kind: 'landmine', to: [52, -3] }] }] },
  'iso-kbox': { title: '帶子拉緊，全力往上拉住不動', frames: [{ t: 42, a: [0, 0], l: [52, -22, 90], on: 5, props: [box(5, 0, 50), band([12, -5], 'hand')] }] },
  'kb-abduction': { title: '單腳站穩，另一腳往旁邊抬', frames: [front({ props: [{ kind: 'kb', at: 'foot' }] }), front({ l: [48, 48, 90], props: [{ kind: 'kb', at: 'foot' }] })] },

  // 腿後與小腿
  nordic: { title: '腳踝固定，身體一直線慢慢往前倒', frames: [{ t: 0, a: [20, 80], l: [0, -90, -85], props: [{ kind: 'hold', at: 'ankle' }] }, { t: 52, a: [70, 95], l: [-52, -90, -85], props: [{ kind: 'hold', at: 'ankle' }] }] },
  'slow-curl': { title: '趴著，慢慢收、慢慢放', frames: [prone(DOWN), prone([-90, -172, 170])] },
  'single-curl': { title: '一次一隻腳，腳跟往臀部收', frames: [prone(DOWN), prone([-90, -172, 170], DOWN)] },
  'iso-calf': { title: '踮到最高撐住不動', frames: [{ t: 0, a: [5, 12], l: [2, -2, 38] }] },

  // 上半身
  'shoulder-press': { title: '從肩膀旁邊往上推直', frames: [front({ a: [62, 176], A: [-62, -176], props: [db, { ...db, at: 'handFar' }] }), front({ a: [150, 172], A: [-150, -172], props: [db, { ...db, at: 'handFar' }] })] },
  'lateral-raise': { title: '兩手往旁邊抬到肩膀高度', frames: [front({ a: [24, 14], A: [-24, -14], props: [db, { ...db, at: 'handFar' }] }), front({ a: [86, 88], A: [-86, -88], props: [db, { ...db, at: 'handFar' }] })] },
  triceps: { title: '上臂不動，只伸直手肘', frames: [{ t: 0, a: [168, -35], l: FEET, props: [db] }, { t: 0, a: [172, 178], l: FEET, props: [db] }] },
  'roman-iso': { title: '身體撐成水平，停住', frames: [{ t: 88, a: [120, -60], l: [-90, -90, -80], on: 24, wide: true, props: [{ kind: 'bench', x: -14, h: 24, w: 34 }, { kind: 'hold', at: 'ankle' }] }] },

  // 核心
  deadbug: { title: '下背貼地，對側的手和腳慢慢伸出去', frames: [{ t: -90, a: [178, 178], l: TABLE, wide: true, props: [{ kind: 'ball', x: 2, h: 33, r: 10 }] }, { t: -90, a: [178, 178], A: [-100, -98], l: [98, 96, 180], L: TABLE, wide: true, props: [{ kind: 'ball', x: -8, h: 33, r: 10 }] }] },
  'v-up': { title: '手和腳同時抬起來，在中間碰', frames: [{ t: -90, a: [-92, -92], l: [90, 90, 175], wide: true }, { t: -45, a: [112, 112], l: [132, 132, 150], wide: true }] },
  'reverse-crunch': { title: '膝蓋往胸口收，臀部離地', frames: [{ t: -90, a: [92, 92], l: TABLE, wide: true }, { t: -112, a: [100, 100], l: [215, 112, 200], wide: true }] },
  'saw-plank': { title: '棒式撐著，身體前後小幅度移動', frames: [{ t: 84, a: [18, 90], l: [-85, -85, 5], wide: true }, { t: 84, a: [-22, 90], l: [-85, -85, 5], wide: true }] },
  'anti-rotation': { title: '帶子從旁邊拉，手往前推直，身體不要轉', frames: [front({ a: [38, -62], A: [-38, 62], props: [band([54, -58], 'hand')] })] },
  'medball-slam': { title: '躺著拿球過頭，坐起來往前砸', frames: [{ ...SUPINE, a: [-95, -95], props: [medball] }, { t: 8, a: [105, 95], l: [135, 45, 90], wide: true, props: [medball] }] },
  'medball-side': { title: '球帶到一側，轉身往另一側拋', frames: [front({ a: [-25, -50], A: [-48, -58], l: [14, -4, 90], L: [-14, 4, -90], props: [medball] }), front({ a: [70, 78], A: [38, 72], l: [14, -4, 90], L: [-14, 4, -90], props: [medball] })] },
  'single-bridge': { title: '一腳踩地，另一腳伸直，髖往上頂', frames: [{ ...SUPINE, a: [90, 90], L: [120, 120, 180] }, { t: -126, a: [98, 92], l: [98, 0, 90], L: [120, 120, 180], wide: true }] },
  'seated-leg-raise': { title: '坐著手撐後面，兩腳伸直往上抬', frames: [{ t: -22, a: [-28, -20], l: [90, 90, 175], wide: true }, { t: -22, a: [-28, -20], l: [116, 116, 190], wide: true }] },

  // 跳躍
  'broad-jump': { title: '往前跳遠，落地站穩', frames: [{ t: 38, a: [-55, -45], l: [66, -30, 90] }, { t: 32, a: [135, 145], l: [-12, -28, 10], up: 14 }, { t: 30, a: [60, 75], l: [72, -22, 90] }] },
  'double-broad': { title: '往前跳，落地馬上再跳一次', frames: [{ t: 38, a: [-55, -45], l: [66, -30, 90] }, { t: 32, a: [135, 145], l: [-12, -28, 10], up: 14, label: '×2' }, { t: 30, a: [60, 75], l: [72, -22, 90] }] },
  'tuck-jump': { title: '往上跳，膝蓋收到胸前', frames: [{ t: 30, a: [-40, -30], l: [60, -28, 90] }, { t: 12, a: [70, 80], l: [112, -20, 70], up: 24 }] },
  rope: { title: '用腳踝跳，膝蓋少彎', frames: [{ t: 0, a: [-8, 62], l: [4, -6, 50], up: 7, props: [{ kind: 'rope' }] }] },

  // 負重走與雪橇
  suitcase: { title: '只提一邊，身體不要歪', frames: [front({ a: [24, 8], props: [kb] })] },
  'bag-squat': { title: '沙袋抱在胸前往下蹲', frames: [{ t: 2, a: [30, 95], l: FEET, props: [{ kind: 'bag', at: 'hand' }] }, { t: 30, a: [40, 95], l: [94, -32, 90], props: [{ kind: 'bag', at: 'hand' }] }] },
  'bag-throw': { title: '用腿蹬，把沙袋往頭後方拋', frames: [{ t: 52, a: [5, 8], l: [72, -26, 90], props: [{ kind: 'bag', at: 'hand' }] }, { t: -10, a: [188, 200], l: [2, -4, 45], props: [{ kind: 'bag', at: 'hand' }] }] },
  'sled-back-walk': { title: '坐低，往後退著拉', frames: [{ t: -14, a: [72, 78], l: [62, 6, 90], L: [48, -18, 90], x: -24, wide: true, props: [{ kind: 'pushsled', x: 50, low: true }, band([44, -8], 'hand')] }] },

  // 補強
  'sb-askip1': { title: '只有一隻腳抬，另一隻腳輕輕墊步', frames: [{ t: 0, a: [20, 60], A: [-25, 10], l: [4, -4, 60] }, { t: 0, a: [-25, 10], A: [30, 90], l: [90, 0, 95], L: [2, -4, 50] }] },
  'sb-bskip1': { title: '同一隻腳：抬腿、往前伸、往下扒', frames: [{ t: 0, a: [-25, 10], A: [30, 90], l: [90, 0, 95], L: [2, -4, 50] }, { t: -3, a: [-15, 15], A: [20, 70], l: [72, 62, 150], L: [2, -4, 60] }, { t: 2, a: [10, 40], A: [-10, 20], l: [6, 0, 90], L: [-6, -14, 60] }] },
  'sb-kicklift': { title: '一腳伸直往前踢，下一步另一腳提膝', frames: [{ t: 0, a: [-25, 0], A: [30, 70], l: [62, 62, 150], L: [-2, -4, 60] }, { t: 0, a: [30, 90], A: [-25, 10], l: [-2, -4, 60], L: [90, 0, 95] }] },
  'bd-legcurl': { title: '帶子綁腳踝，腳跟往臀部收，慢慢放', frames: [{ ...prone(DOWN), props: [band([-66, -4], 'ankle')] }, { ...prone([-90, -172, 170]), props: [band([-66, -4], 'ankle')] }] },
  'bd-crunch': { title: '膝蓋彎，上背捲起來，下背貼地', frames: [{ ...SUPINE, a: [-60, 60] }, { ...SUPINE, t: -62, a: [-20, 120] }] },
  'bd-kneelift': { title: '帶子從後面拉，膝蓋抬到髖部高度', frames: [{ t: 0, a: [5, 20], l: [-6, -16, 60], L: FEET, props: [band([-46, -4], 'ankle')] }, { t: 0, a: [5, 20], l: [90, 0, 95], L: FEET, props: [band([-46, -4], 'ankle')] }] },
  'bd-hipext': { title: '帶子從前面拉，腿往後推，腰不動', frames: [{ t: 6, a: [40, 80], l: [14, 6, 90], L: FEET, props: [band([48, -4], 'ankle')] }, { t: 10, a: [40, 80], l: [-34, -40, 40], L: FEET, props: [band([48, -4], 'ankle')] }] },
  'bd-adduct': { title: '帶子從旁邊拉，腿往中間收', frames: [front({ l: [32, 32, 90], props: [band([52, -4], 'ankle')] }), front({ l: [-2, -4, 90], props: [band([52, -4], 'ankle')] })] },
  'bd-kneeext': { title: '坐著把膝蓋伸直，停 1 秒再放', frames: [{ t: 0, a: [-10, 5], l: [88, -5, 90], x: 4, props: [box(19, -8, 34), band([-30, -4], 'ankle')] }, { t: 0, a: [-10, 5], l: [88, 86, 170], L: [88, -5, 90], x: 4, props: [box(19, -20, 34), band([-34, -4], 'ankle')] }] },
  'bd-row': { title: '坐著往後拉，肩膀往後夾', frames: [{ t: 2, a: [78, 82], l: [90, 90, 178], wide: true, props: [band([34, -8], 'hand')] }, { t: 0, a: [-42, 82], l: [90, 90, 178], wide: true, props: [band([34, -8], 'hand')] }] },
  'lp-side': { title: '微蹲往旁邊走，膝蓋對準腳尖', frames: [front({ l: [14, -4, 90], L: [-14, 4, -90], props: [{ kind: 'loop' }] }), front({ l: [36, 14, 90], L: [-24, 0, -90], props: [{ kind: 'loop' }] })] },
  'lp-monster': { title: '微蹲往斜前方走，再斜著退回來', frames: [front({ l: [22, 4, 90], L: [-22, -4, -90], props: [{ kind: 'loop' }] })] },
  'lp-clam': { title: '側躺膝蓋彎，腳跟靠著，上面膝蓋打開', frames: [{ top: true, t: -90, a: [-100, -80], l: [45, 135, 60], wide: true, props: [{ kind: 'loop' }] }, { top: true, t: -90, a: [-100, -80], l: [135, 45, 60], L: [45, 135, 60], wide: true, props: [{ kind: 'loop' }] }] },
  'lp-abduct': { title: '單腳站穩，另一腳往旁邊抬', frames: [front({ props: [{ kind: 'loop', ankle: true }] }), front({ l: [36, 36, 90], props: [{ kind: 'loop', ankle: true }] })] },
  'iw-two': { title: '雙腳踩地，身體斜一直線，用力推住', frames: [{ t: 26, a: [86, 90], l: [-26, -26, 60], props: [wall] }] },
  'iw-knee': { title: '一腳抬到髖部高度，用力推住', frames: [{ t: 25, a: [88, 90], l: [85, -5, 80], L: [-25, -25, 55], props: [wall] }] },

  // 跳部的分解
  'hj-drive': { title: '墊一步，擺動腿膝蓋抬到水平，停住', frames: [{ t: 0, a: [-20, 10], l: [-14, -30, 45], L: [12, 2, 90] }, { t: 0, a: [-20, 40], A: [60, 120], l: [90, 0, 95], L: [2, -2, 60] }] },
  'hj-plant': { title: '全腳掌踩在身體前面，腿撐直', frames: [{ t: -8, a: [-30, -10], l: [28, 26, 92], L: [-14, -40, 40] }, { t: 0, a: [30, 90], l: [2, -2, 90], L: [90, 0, 95] }] },
  'straight-bound': { title: '膝蓋伸直，腳往下往後扒', frames: [{ t: 0, a: [-30, -5], A: [30, 65], l: [38, 38, 120], L: [-14, -14, 50] }, { t: 0, a: [30, 65], A: [-30, -5], l: [-14, -14, 50], L: [38, 38, 120] }] },
};
