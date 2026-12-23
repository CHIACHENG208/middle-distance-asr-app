/**
 * CSCS 教練規範（cscs-1.0）
 *
 * 來源：教練依 NSCA《肌力與體能訓練》（Essentials of Strength Training and Conditioning，第四版）整理的規範。
 * 每條規則都附 `src`：
 *   - cscs：教練規範（CSCS 第四版，章節寫在 ch）
 *   - acsm2026：ACSM 2026 阻力訓練立場聲明，只在和 CSCS 不同時當補充說明
 *   - design：系統為了能計算而設的起始值
 * 規範與研究不一致時，系統一律照 CSCS 當預設。
 */

export const CSCS_RULES_VERSION = 'cscs-1.0';

export const SOURCE_LABELS = {
  cscs: '教練規範（CSCS 第四版）',
  acsm2026: '研究（ACSM 2026）',
  design: '設計值',
  nsca2009: 'NSCA 2009 青少年立場聲明',
};

export const CSCS_BOOK = 'NSCA《肌力與體能訓練》第四版（Essentials of Strength Training and Conditioning, 4th ed.）';

/** 訓練目標 × 重量、次數、組數、休息（第 17 章）。數字照原表，國中生由教練斟酌 */
export const CSCS_GOALS = {
  strength: { label: '最大肌力', pct: [85, 100], reps: [1, 6], sets: [2, 6], restSec: [120, 300], note: '重量重、次數少、休息充分', defaults: { sets: 4, reps: 5, pct: 85, restSec: 180 } },
  power_single: { label: '爆發力（單次）', pct: [80, 90], reps: [1, 2], sets: [3, 5], restSec: [120, 300], note: '每下都全力，休息到完全恢復', defaults: { sets: 4, reps: 2, pct: 85, restSec: 180 } },
  power_multi: { label: '爆發力（多次）', pct: [75, 85], reps: [3, 5], sets: [3, 5], restSec: [120, 300], note: '每下都要快，不做到力竭', defaults: { sets: 4, reps: 4, pct: 80, restSec: 180 } },
  hypertrophy: { label: '肌肥大', pct: [67, 85], reps: [6, 12], sets: [3, 6], restSec: [30, 90], note: '中高重量、量多、休息短', defaults: { sets: 4, reps: 10, pct: 70, restSec: 60 } },
  endurance: { label: '肌耐力', pct: [0, 67], reps: [12, 30], sets: [2, 3], restSec: [0, 30], note: '重量輕、次數多、休息很短', defaults: { sets: 2, reps: 15, pct: 60, restSec: 30 } },
};
export const GOAL_SRC = { src: 'cscs', ch: '第 17 章' };
// 預設值（defaults）取原表區間內的一個數字，屬設計值

/** 每週重訓次數（第 17 章） */
export const CSCS_FREQUENCY = [
  { who: '初學者／青少年基礎期', perWeek: '2–3 次（不連續兩天）', goal: '學會動作、神經適應、穩定' },
  { who: '中階', perWeek: '3–4 次', goal: '肌力與肌肥大一起發展' },
  { who: '進階：休賽期', perWeek: '4–6 次', goal: '最大肌力、肌肥大、基礎體能' },
  { who: '進階：賽季前', perWeek: '3–4 次', goal: '專項體能與專項爆發力' },
  { who: '進階：賽季中', perWeek: '1–3 次', goal: '維持肌力與爆發力、控制疲勞' },
  { who: '進階：賽季後', perWeek: '1–3 次', goal: '積極休息、修復、低量維持' },
];

/**
 * 加重：2-for-2（第 17 章）。連續兩次課，最後一組都比目標多做 2 下以上（動作標準），下次加重。
 * 上肢加 2.5–5%，下肢或進階者加 5–10%。
 */
export function cscsLoadIncrease({ targetReps, lastSetReps = [], loadKg = null, lowerBody = true, advanced = false } = {}) {
  const t = Number(targetReps);
  const done = (lastSetReps || []).map(Number).filter(Number.isFinite);
  if (!Number.isFinite(t) || t <= 0 || done.length < 2) return { increase: false, reason: 'not_enough_data' };
  if (!done.slice(-2).every((d) => d >= t + 2)) return { increase: false, reason: 'not_yet' };
  const [lo, hi] = lowerBody || advanced ? [5, 10] : [2.5, 5];
  const kg = Number(loadKg);
  const round = (x) => Math.round(x * 2) / 2;
  return {
    increase: true,
    pctRange: [lo, hi],
    kgRange: Number.isFinite(kg) && kg > 0 ? [round(kg * (1 + lo / 100)), round(kg * (1 + hi / 100))] : null,
    text: `連續兩次最後一組都多做 2 下以上，下次加重 ${lo}–${hi}%。`,
    src: 'cscs',
  };
}

/** 國中（U15）規範（第 7 章） */
export const CSCS_YOUTH = {
  sets: [1, 3],
  reps: [6, 15],
  perWeek: '2–3 次，不連續兩天',
  loadStepPct: [5, 10],
  points: [
    '青春期前後肌力進步主要來自神經適應，不是肌肉變大；不排以肌肥大為目標、每組做到力竭的課。',
    '先用很輕的重量（徒手或木棍）學動作，動作標準後再加重，每次加 5–10%。',
    '大重量的過頭動作一定要有人看著做。',
    '不一定要測 1RM：可以用 5RM、10RM 推估，或用垂直跳、立定跳遠、握力追蹤肌力。真的要測 1RM，NSCA 2009 的條件是：選手先熟悉動作一段時間，每一次測都有合格教練在旁邊；沒有人看著絕對不能自己測。',
    '建檔時確認有訓練前健康篩檢；定期留意營養、喝水和睡眠；避免太早只練單一項目。',
  ],
};

/**
 * NSCA 2009 青少年立場聲明（Faigenbaum 等，JSCR 23 Suppl 5）的建議（已讀全文）
 * 給教練參考；系統的目標表仍照 CSCS 原表，不自動套用。
 */
export const NSCA_YOUTH_2009 = {
  general: '每次先做 5–10 分鐘動態熱身；肌力 1–3 組 × 6–15 下、爆發力 1–3 組 × 3–6 下；每週 2–3 次、不連續兩天；肌力進步後加重 5–10%。',
  strength: [
    { level: '初學', pct: '50–70%', sets: '1–2', reps: '10–15', rest: '1 分', perWeek: '2–3' },
    { level: '中階', pct: '60–80%', sets: '2–3', reps: '8–12', rest: '1–2 分', perWeek: '2–3' },
    { level: '進階', pct: '70–85%', sets: '3 以上', reps: '6–10', rest: '2–3 分', perWeek: '3–4' },
  ],
  power: [
    { level: '初學', sets: '1–2', reps: '3–6', rest: '1 分', perWeek: '2' },
    { level: '中階', sets: '2–3', reps: '3–6', rest: '1–2 分', perWeek: '2–3' },
    { level: '進階', sets: '3 以上', reps: '1–6', rest: '2–3 分', perWeek: '2–3' },
  ],
  points: [
    '健康的青少年可以安全地做 1RM 測驗，前提是先熟悉動作，而且每次都有合格教練在旁邊。',
    '過去生長板的傷害，大多和動作不正確、做最大重量、沒有人監督有關；設計良好、有監督的研究沒有發現生長板受傷，也沒有證據顯示重訓影響長高。',
    '上搏、抓舉這類舉重動作，在合格指導下循序漸進地教，是安全而且有效的。',
    '每次訓練都要有合格的大人監督，前幾週要更多人看著。',
  ],
  ages: '兒童：大約女生 11 歲、男生 13 歲以前；青少年：女生 12–18 歲、男生 14–18 歲。',
};

/** 增強式（第 18 章）：每堂課觸地次數上限 */
export const CSCS_PLYO = {
  contactsPerSession: { beginner: [80, 100], intermediate: [100, 120], advanced: [120, 140] },
  levelLabels: { beginner: '初學', intermediate: '中階', advanced: '進階' },
  boxLandingCm: [45.7, 61],
  intensity: '雙腳比單腳輕；跳箱越高、速度越快、加負重，強度越高',
};

export function plyoContactLimit(level = 'beginner') {
  return CSCS_PLYO.contactsPerSession[level] || CSCS_PLYO.contactsPerSession.beginner;
}

/** 速度（第 19 章）：全速衝刺每趟之間完全恢復 */
export const CSCS_SPRINT_REST_MIN = [3, 5];

/** 測驗順序（第 12、13 章）：同一天測多項時照這個順序，避免疲勞影響後面的結果 */
export const TEST_TIERS = [
  { tier: 1, label: '不會累的測驗', examples: '身高、體重、BMI、體圍／皮脂、坐姿體前彎、過頭深蹲、BESS 平衡（閉眼、雙手插腰）' },
  { tier: 2, label: '敏捷', examples: 'T 字測驗、505、六角形測驗' },
  { tier: 3, label: '最大爆發力與最大肌力', examples: '垂直跳、立定跳遠、RSI、上搏 1RM、深蹲／臥推 1RM' },
  { tier: 4, label: '直線衝刺', examples: '30m、40 碼衝刺' },
  { tier: 5, label: '局部肌耐力', examples: '捲腹、伏地挺身、YMCA 臥推' },
  { tier: 6, label: '無氧能力', examples: '300 碼來回跑' },
  { tier: 7, label: '有氧能力（一定最後）', examples: '1.5 英里、12 分鐘跑、Yo-Yo、MAS 測驗' },
];

/** 內建測驗項目；教練可以再自己新增（存在 app_config.test_day_items） */
export const BUILTIN_TESTS = [
  { id: 'height', name: '身高', tier: 1, unit: 'cm' },
  { id: 'weight', name: '體重', tier: 1, unit: 'kg' },
  { id: 'sit-reach', name: '坐姿體前彎', tier: 1, unit: 'cm' },
  { id: 'oh-squat', name: '過頭深蹲（動作評估）', tier: 1, unit: '分' },
  { id: 'bess', name: 'BESS 平衡（閉眼、雙手插腰）', tier: 1, unit: '錯誤次數' },
  { id: 't-test', name: 'T 字測驗', tier: 2, unit: '秒' },
  { id: 'pro-505', name: '505 測驗', tier: 2, unit: '秒' },
  { id: 'hexagon', name: '六角形測驗', tier: 2, unit: '秒' },
  { id: 'cmj', name: '垂直跳（CMJ）', tier: 3, unit: 'cm' },
  { id: 'slj', name: '立定跳遠', tier: 3, unit: 'cm' },
  { id: 'rsi', name: '反應力量指數 RSI', tier: 3, unit: 'm/s' },
  { id: 'squat-rm', name: '深蹲 1RM 或 5RM', tier: 3, unit: 'kg' },
  { id: 'clean-rm', name: '上搏 1–3RM', tier: 3, unit: 'kg' },
  { id: 'sprint30', name: '30m 衝刺', tier: 4, unit: '秒' },
  { id: 'fly30', name: 'Flying 30m', tier: 4, unit: '秒' },
  { id: 'pushup', name: '伏地挺身', tier: 5, unit: '下' },
  { id: 'crunch', name: '捲腹', tier: 5, unit: '下' },
  { id: 'shuttle300', name: '300 碼來回跑', tier: 6, unit: '秒' },
  { id: 'run12', name: '12 分鐘跑', tier: 7, unit: 'm' },
  { id: 'yoyo', name: 'Yo-Yo 間歇恢復跑', tier: 7, unit: 'm' },
  { id: 'mas3000', name: '3000m（MAS）', tier: 7, unit: '分:秒' },
];

/** 依順位排序（同順位保持原本先後） */
export function sortTestsByTier(tests = []) {
  return tests
    .map((t, i) => ({ t, i, tier: Math.min(7, Math.max(1, Number(t?.tier) || 1)) }))
    .sort((a, b) => a.tier - b.tier || a.i - b.i)
    .map((x) => x.t);
}

/** 有沒有排錯順序：回傳被放在較高順位項目之後的項目 */
export function testOrderProblems(tests = []) {
  const out = [];
  let maxTier = 0;
  let maxName = '';
  tests.forEach((t) => {
    const tier = Number(t?.tier) || 1;
    if (tier < maxTier) out.push({ name: t.name, after: maxName });
    if (tier > maxTier) { maxTier = tier; maxName = t.name; }
  });
  return out;
}

/** RSI = 跳躍高度（公尺）÷ 觸地時間（秒）（第 13 章） */
export function calcRsi(jumpHeightCm, contactMs) {
  const h = Number(jumpHeightCm) / 100;
  const c = Number(contactMs) / 1000;
  if (!(h > 0) || !(c > 0)) return null;
  return Number((h / c).toFixed(2));
}

/**
 * 目標心率（Karvonen，第 20 章）。有實測最大心率就用實測；沒有才用 220 − 年齡，並標為估計值。
 */
export function karvonenTarget({ hrMax = null, age = null, rhr, intensityPct }) {
  const measured = Number(hrMax) > 0;
  const max = measured ? Number(hrMax) : Number(age) > 0 ? 220 - Number(age) : null;
  const rest = Number(rhr);
  const pct = Number(intensityPct) / 100;
  if (!max || !(rest > 0) || !(pct > 0) || rest >= max) return null;
  return { bpm: Math.round((max - rest) * pct + rest), hrMax: max, estimated: !measured };
}

/** 補水（第 9、10 章）：每少 1 公斤體重，分次補 1.25–1.5 公升 */
export function rehydrationLiters(preKg, postKg) {
  const lost = Number(preKg) - Number(postKg);
  if (!(Number(preKg) > 0) || !(Number(postKg) > 0)) return null;
  if (lost <= 0) return { lostKg: 0, liters: [0, 0] };
  const r = (x) => Math.round(x * 100) / 100;
  return { lostKg: r(lost), liters: [r(lost * 1.25), r(lost * 1.5)] };
}

/** 停練（第 6 章）：給教練看的說明 */
export const CSCS_DETRAINING = '訓練有素的耐力選手停練 4 週內，最大攝氧量可能下降 4–14%；超過 4 週可能下降 6–20%。停練期間建議安排維持課或積極恢復。';

/** 有氧課五種（第 20 章） */
export const CSCS_AEROBIC_TYPES = [
  { label: '長距離慢跑（LSD）', intensity: '約 70% 最大攝氧量（約 80% 最大心率，用力程度 4–5）', time: '30–120 分', purpose: '有氧基礎' },
  { label: '配速／節奏跑', intensity: '比賽配速或乳酸閾值附近，或略高', time: '20–30 分（連續或分段）', purpose: '提高乳酸閾值、比賽配速' },
  { label: '間歇', intensity: '接近最大攝氧量（90–100%）', time: '每趟 3–5 分，跑休約 1:1', purpose: '提高最大攝氧量' },
  { label: '高強度間歇（HIIT）', intensity: '高於最大攝氧量', time: '短衝刺搭配動態恢復', purpose: '無氧與高強度心肺' },
  { label: '法特雷克', intensity: '低、中、高強度交替', time: '20–60 分', purpose: '模擬比賽變速' },
];

/** 和 ACSM 2026 不同的地方（照 CSCS 當預設，這裡只列出來讓教練知道） */
export const CSCS_VS_ACSM = [
  { topic: '組間休息', cscs: '肌力與爆發力 2–5 分鐘', acsm: '休息長短（1 分鐘以內或以上）對肌力沒有一致的差別' },
  { topic: '加重門檻', cscs: '最後一組多做 2 下以上、連續兩次', acsm: 'ACSM 2009：多做 1–2 下、連續兩次，加 2–10%' },
  { topic: '最大肌力重量', cscs: '85% 以上、6 下以內', acsm: '80% 以上，每動作 2–3 組' },
  { topic: '爆發力重量', cscs: '75–90%（舉重類動作）', acsm: '30–70%（包含跳躍蹲等非舉重動作）' },
];
