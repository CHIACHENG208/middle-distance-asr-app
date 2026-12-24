/**
 * 課表判讀與恢復建議的規則表（session-1.1）。計算與「名詞說明」共用這一份。
 *
 * 趟休、組休、單次總量與「到下次高強度課」的範圍取自文獻；在範圍內取哪個值、預期強度（RPE）是設計值。
 * 文獻對象多為成人菁英。15 歲左右男生的趟間恢復和成人相近（Ratel 2002），所以不因年紀小而縮短休息。
 */
export const SESSION_RULES_VERSION = 'session-1.2';

export const SOURCES = {
  haugen2019: { label: 'Haugen 等 2019（短跑訓練回顧）', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC6872694' },
  haugen2021: { label: 'Haugen 等 2021（800／1500m 訓練回顧）', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8363530' },
  stanley2013: { label: 'Stanley 等 2013（訓練後自主神經恢復）', url: 'https://link.springer.com/doi/10.1007/s40279-013-0083-4' },
  set2022: { label: '速度耐力訓練的運動與休息比', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC9667002/table/Tab1' },
  thomas2018: { label: 'Thomas 等 2018（重訓、跳躍、衝刺後的疲勞恢復）', url: 'https://pubmed.ncbi.nlm.nih.gov/30067591/' },
  bogdanis1995: { label: 'Bogdanis 等 1995（30 秒衝刺後的恢復）', url: 'https://pubmed.ncbi.nlm.nih.gov/7714837/' },
  billat2000: { label: 'Billat 等 2000（30 秒快慢交替）', url: 'https://pubmed.ncbi.nlm.nih.gov/10638376/' },
  spencer2001: { label: 'Spencer 與 Gastin 2001（各距離能量比例）', url: 'https://pubmed.ncbi.nlm.nih.gov/11194103/' },
  sandford2019b: { label: 'Sandford 與 Stellingwerff 2019（800–10000m 能量比例整理）', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC7739647' },
  sandford2019: { label: 'Sandford 等 2019（800m 與無氧速度儲備）', url: 'https://pubmed.ncbi.nlm.nih.gov/30300023/' },
  longjump: { label: 'Bayraktar 與 Çilli 2018（跳遠助跑速度）', url: 'https://core.ac.uk/download/201442304.pdf' },
  zhou2026: { label: 'Zhou 等 2026（重訓後接跳躍的間隔）', url: 'https://www.ncbi.nlm.nih.gov/pmc/articles/PMC12852009/' },
  eddens2018: { label: 'Eddens 等 2018（同堂肌力與耐力的順序）', url: 'https://pubmed.ncbi.nlm.nih.gov/28917030/' },
  ratel2002: { label: 'Ratel 等 2002（兒童、青少年與成人的趟間恢復）', url: 'https://www.thieme-connect.com/products/ejournals/html/10.1055/s-2002-33737' },
};

const MIN = 60;

/**
 * rest／setRest：秒。volume：unit 為 m（公尺）或 min（快跑分鐘數）。hours：到下次高強度課。
 * restOf({ distanceM, workSec, rel, raceM })：在文獻範圍內取值的公式；結果會再限制在 rest 範圍內。
 */
export const SESSION_TYPES = {
  acceleration: {
    label: '起跑加速', trains: '練起跑和加速', goal: 'speed', risk: 'high_cns',
    rest: [2 * MIN, 7 * MIN], setRest: [4 * MIN, 8 * MIN], volume: { unit: 'm', range: [100, 300] }, hours: [48, 48], rpe: 5,
    restRule: '每跑 10m 休 1 分鐘；沒跑到全速會縮短，最少 2 分鐘', restOf: ({ distanceM }) => distanceM * 6, source: 'haugen2019',
  },
  max_velocity: {
    label: '最高速度', trains: '最高速度與跑姿', goal: 'speed', risk: 'high_cns',
    rest: [4 * MIN, 15 * MIN], setRest: [6 * MIN, 10 * MIN], volume: { unit: 'm', range: [50, 150] }, hours: [48, 72], rpe: 5,
    restRule: '10m 休 4 分鐘，每多 10m 加 1.5 分鐘；沒跑到全速會縮短', restOf: ({ distanceM }) => 240 + (distanceM - 10) * 9, source: 'haugen2019',
  },
  sprint_endurance: {
    label: '短跑專項耐力', trains: '練把速度撐住', goal: 'speed', risk: 'high_cns',
    rest: [8 * MIN, 30 * MIN], setRest: [10 * MIN, 15 * MIN], volume: { unit: 'm', range: [300, 900] }, hours: [48, 72], rpe: 7,
    restRule: '每跑 1 秒休約 50 秒（文獻成人 1–2 分鐘）', restOf: ({ workSec }) => workSec * 50, source: 'haugen2019',
  },
  speed_endurance: {
    label: '速度耐力', trains: '連續多趟都跑得快', goal: 'speed', risk: 'high_cns',
    rest: [2 * MIN, 4 * MIN], setRest: [8 * MIN, 15 * MIN], volume: { unit: 'm', range: [600, 2000] }, hours: [48, 72], rpe: 7,
    restRule: '60m 休 2 分鐘、80m 休 3 分鐘，最多 4 分鐘', restOf: ({ distanceM }) => 120 + (distanceM - 60) * 3, source: 'haugen2019',
  },
  lactate_production: {
    label: '乳酸生成', trains: '400–800m 的速度', goal: 'specific', risk: 'high_lactate',
    rest: [3 * MIN, 15 * MIN], setRest: [8 * MIN, 15 * MIN], volume: { unit: 'm', range: [800, 2500] }, hours: [48, 72], rpe: 8,
    restRule: '600m 配速休跑步時間的 3.5 倍，越快越久；接近全力時 5–11 倍',
    restOf: ({ workSec, rel }) => workSec * Math.min(11, Math.max(5, 5 + (rel - 0.85) * 42)), source: 'haugen2021',
  },
  lactate_tolerance: {
    label: '乳酸耐受', trains: '腿很痠時維持 800–1500m 配速', goal: 'specific', risk: 'high_lactate',
    rest: [1 * MIN, 3 * MIN], setRest: [3 * MIN, 5 * MIN], volume: { unit: 'm', range: [1500, 5000] }, hours: [48, 72], rpe: 8,
    restRule: '800m 配速休跑步時間的 2 倍，1500m 配速休 1 倍，中間平順變化',
    restOf: ({ workSec, raceM }) => workSec * Math.min(2, Math.max(1, 1 + (1500 - raceM) / 700)), source: 'haugen2021',
  },
  vo2max: {
    label: '最大攝氧量', trains: '提升有氧上限，3000–5000m 配速', goal: 'vo2max', risk: 'high_metabolic',
    rest: [30, 3 * MIN], setRest: [2 * MIN, 3 * MIN], volume: { unit: 'min', range: [15, 25] }, hours: [48, 48], rpe: 8,
    restRule: '3000m 配速休跑步時間的 1 倍，7000m 配速休一半',
    restOf: ({ workSec, raceM }) => workSec * Math.min(1, Math.max(0.5, 1 - (0.5 * (raceM - 3000)) / 4000)), source: 'haugen2021',
  },
  threshold: {
    label: '乳酸閾值', trains: '有氧耐力，接近半馬配速', goal: 'threshold', risk: 'low',
    rest: [45, 3 * MIN], setRest: [2 * MIN, 3 * MIN], volume: { unit: 'min', range: [20, 50] }, hours: [24, 48], rpe: 6,
    restRule: '每跑 5 分鐘休約 1 分鐘', restOf: ({ workSec }) => workSec / 5, source: 'haugen2021',
  },
  intensive_tempo: {
    label: '強節奏跑', trains: '介於速度和耐力之間', goal: 'specific', risk: 'moderate',
    rest: [90, 4 * MIN], setRest: [4 * MIN, 6 * MIN], volume: { unit: 'm', range: [800, 2000] }, hours: [24, 48], rpe: 7,
    restRule: '運動時間的 3 倍', restOf: ({ workSec }) => workSec * 3, source: 'set2022',
  },
  tempo: {
    label: '輕鬆節奏跑', trains: '恢復、跑姿與基礎體能', goal: 'threshold', risk: 'low',
    rest: [1 * MIN, 3 * MIN], setRest: [2 * MIN, 4 * MIN], volume: { unit: 'm', range: [1000, 2000] }, hours: [24, 24], rpe: 4,
    restRule: '每跑 100m 休 1 分鐘', restOf: ({ distanceM }) => distanceM * 0.6, source: 'haugen2019',
  },
  strides: {
    label: '漸速跑', trains: '放鬆跑快，讓腿醒過來', goal: 'recovery', risk: 'recovery',
    rest: [1 * MIN, 2 * MIN], setRest: [2 * MIN, 3 * MIN], volume: null, hours: [24, 24], rpe: 3,
    restRule: '走回起點，約 1–1.5 分鐘', restOf: () => 75, source: 'haugen2021',
  },
  easy: {
    label: '輕鬆跑', trains: '有氧基礎與恢復', goal: 'recovery', risk: 'recovery',
    rest: [0, 2 * MIN], setRest: [0, 2 * MIN], volume: null, hours: [24, 24], rpe: 3,
    restRule: '以能輕鬆講話為準，不需長休', restOf: () => 60, source: 'stanley2013',
  },
};

// 非跑步區塊：只影響到下次高強度課的時間與預期強度
export const SUPPORT_RULES = {
  strength_heavy: { label: '大重量肌力（80% 1RM 以上）', shortLabel: '大重量肌力', hours: 72, rpe: 7, source: 'thomas2018' },
  strength: { label: '肌力', shortLabel: '肌力', hours: 48, rpe: 6, source: 'thomas2018' },
  plyo: { label: '跳躍／增強式', shortLabel: '跳躍', hours: 48, rpe: 6, source: 'thomas2018' },
  circuit: { label: '核心／循環', shortLabel: '核心循環', hours: 24, rpe: 5, source: null },
  supp: { label: '彈力帶補強／等長推牆', shortLabel: '補強', hours: 24, rpe: 4, source: null },
  tech_jump: { label: '助跑跳躍', shortLabel: '助跑跳躍', hours: 48, rpe: 5, source: null },
  tech_speed: { label: '全速接棒或跨欄', shortLabel: '全速技術', hours: 48, rpe: 7, source: null },
  tech: { label: '專項技術', shortLabel: '專項技術', hours: 24, rpe: 5, source: null },
};

// 中長跑分區界線：用「相當於幾公尺的比賽配速」判斷（Haugen 2021 表 4）
export const PACE_LIMITS = { production: 600, tolerance: 2000, vo2max: 7000, thresholdShare: 0.78 };
// 短距離界線：佔該距離自己最佳的比例
export const EFFORT_LIMITS = { maximal: 0.95, fast: 0.88, intensive: 0.75, tempo: 0.6 };

/** 依實際休息修正判讀的界線（教練自己設定休息時才用） */
export const REST_LIMITS = {
  linkedSec: 45, // 段間休息不超過 45 秒視為同一趟：磷酸肌酸恢復一半就要約 57 秒
  shortWorkSec: 60, // 短間歇：平均每趟 60 秒以內、休息約等於運動時間，一組至少 5 趟（Billat 2000）
  shortMinReps: 5,
  shortSpeed: [1, 1.25], // 佔 MAS 的比例
  longRestRatio: 5, // 休息達運動時間 5 倍，以維持速度為主
  productionMinRatio: 2, // 低於 2 倍，恢復不足以維持速度
};
// 複合課：某類內容達到該類建議量下限的一半，就列為次要內容
export const SECONDARY_SHARE = 0.5;
// 高強度內容不到建議量下限的一半、又不是接近全力，視為少量，不必等 48 小時
export const SMALL_DOSE = { share: 0.5, rel: 0.9, hours: 24, rpeDrop: 2 };
// 大重量肌力或跳躍後接爆發動作，建議間隔
export const CONTRAST_REST_MIN = [3, 7];
