/**
 * 週期化排課規則表（period-1.2）。計算與「名詞說明」共用。
 * 比重以「份」計：1 份 = 該類課文獻建議量的下限（輕鬆跑 30 分鐘；肌力、跳躍、技術各 1 次）。
 */
export const PERIOD_RULES_VERSION = 'period-1.2';

export const QUALITIES = {
  speed: { label: '速度', types: ['acceleration', 'max_velocity'], hard: true },
  spEnd: { label: '速度耐力', types: ['speed_endurance', 'sprint_endurance'], hard: true },
  lactate: { label: '乳酸', types: ['lactate_production', 'lactate_tolerance'], hard: true },
  vo2: { label: '攝氧量', types: ['vo2max'], hard: true },
  threshold: { label: '閾值', types: ['threshold'], hard: false },
  tempo: { label: '節奏跑', types: ['tempo', 'intensive_tempo'], hard: false },
  easy: { label: '輕鬆跑', types: ['easy'], hard: false },
  strength: { label: '肌力', types: ['strength', 'strength_heavy', 'circuit'], hard: false },
  plyo: { label: '跳躍', types: ['plyo'], hard: false },
  tech: { label: '技術', types: ['tech'], hard: false },
};
export const QUALITY_IDS = Object.keys(QUALITIES);
const BY_TYPE = Object.fromEntries(QUALITY_IDS.flatMap((q) => QUALITIES[q].types.map((t) => [t, q])));
export const qualityOf = (type) => BY_TYPE[type] || null;

export const PHASES = [
  { id: 'GPP', label: '一般準備期' },
  { id: 'SPP', label: '專項準備期' },
  { id: 'COMP', label: '比賽期' },
];

/** 一週的參考份數（總量來源）。s100 依 Haugen 2019 的範例週計數；m800、m1500 依 Haugen 2021 換算；其餘為設計值 */
export const REFERENCE_WEEKS = {
  s100: { GPP: { speed: 1, spEnd: 1, tempo: 2, strength: 2 }, SPP: { speed: 2, spEnd: 0.5, tempo: 1.5, strength: 1.5, plyo: 1 }, COMP: { speed: 1.5, spEnd: 1, tempo: 1.5, strength: 1, plyo: 1 } },
  s200: { GPP: { speed: 1, spEnd: 1, tempo: 2, strength: 2 }, SPP: { speed: 1.5, spEnd: 1, tempo: 1.5, strength: 1.5, plyo: 1 }, COMP: { speed: 1, spEnd: 1.5, tempo: 1.5, strength: 1, plyo: 1 } },
  s400: { GPP: { speed: 0.5, spEnd: 1, tempo: 2.5, strength: 2 }, SPP: { speed: 0.5, spEnd: 1, lactate: 1, tempo: 1.5, strength: 1.5, plyo: 0.5 }, COMP: { speed: 0.5, spEnd: 1, lactate: 1, tempo: 1.5, strength: 1 } },
  m800: { GPP: { speed: 0.5, vo2: 1, threshold: 1, easy: 3, strength: 2 }, SPP: { speed: 0.5, lactate: 1, vo2: 1, threshold: 0.5, easy: 3, strength: 1.5 }, COMP: { speed: 0.5, lactate: 1.5, vo2: 0.5, easy: 2.5, strength: 1 } },
  m1500: { GPP: { speed: 0.5, vo2: 0.5, threshold: 1.5, easy: 4, strength: 2 }, SPP: { speed: 0.5, lactate: 0.5, vo2: 1, threshold: 1, easy: 3.5, strength: 1.5 }, COMP: { speed: 0.5, lactate: 1, vo2: 0.5, threshold: 1, easy: 3, strength: 1 } },
  d3000: { GPP: { speed: 0.5, vo2: 0.5, threshold: 1.5, easy: 4.5, strength: 2 }, SPP: { speed: 0.5, vo2: 1.5, threshold: 1, easy: 4, strength: 1.5 }, COMP: { lactate: 0.5, vo2: 1, threshold: 1, easy: 3.5, strength: 1 } },
  h100: { GPP: { speed: 1, spEnd: 1, tempo: 1.5, strength: 2, tech: 1 }, SPP: { speed: 1.5, spEnd: 0.5, tempo: 1, strength: 1.5, plyo: 1, tech: 1.5 }, COMP: { speed: 1, spEnd: 1, tempo: 1, strength: 1, plyo: 0.5, tech: 1.5 } },
  h400: { GPP: { speed: 0.5, spEnd: 1, tempo: 2, strength: 2, tech: 1 }, SPP: { speed: 0.5, spEnd: 0.5, lactate: 1, tempo: 1.5, strength: 1.5, tech: 1 }, COMP: { spEnd: 1, lactate: 1, tempo: 1, strength: 1, tech: 1 } },
  horizontal: { GPP: { speed: 1, tempo: 1.5, strength: 2, plyo: 1, tech: 1 }, SPP: { speed: 1.5, tempo: 1, strength: 1.5, plyo: 1.5, tech: 1.5 }, COMP: { speed: 1.5, tempo: 0.5, strength: 1, plyo: 1, tech: 2 } },
  triple: { GPP: { speed: 1, tempo: 1.5, strength: 2, plyo: 1, tech: 1 }, SPP: { speed: 1.5, tempo: 1, strength: 1.5, plyo: 1.5, tech: 1.5 }, COMP: { speed: 1.5, tempo: 0.5, strength: 1, plyo: 1, tech: 2 } },
  vertical: { GPP: { speed: 0.5, tempo: 1.5, strength: 2, plyo: 1, tech: 1 }, SPP: { speed: 1, tempo: 0.5, strength: 2, plyo: 1.5, tech: 1.5 }, COMP: { speed: 1, tempo: 0.5, strength: 1, plyo: 1, tech: 2 } },
};
export const PROFILE_LABELS = { s100: '100m', s200: '200m', s400: '400m', m800: '800m', m1500: '1500m', d3000: '3000／5000m', h100: '100／110m 欄', h400: '400m 欄', horizontal: '跳遠', triple: '三級跳', vertical: '跳高' };
export const PROFILE_IDS = Object.keys(REFERENCE_WEEKS);
/** 用短跑課型與 PB 強度的項目；其餘用中長跑課型 */
export const SPRINT_PROFILES = new Set(['s100', 's200', 's400', 'h100', 'h400', 'horizontal', 'triple', 'vertical']);
export const JUMP_PROFILES = new Set(['horizontal', 'triple', 'vertical']);

export const LIMITS = {
  keySoft: 3, // 超過 3 堂先提醒，到教練設定的上限才視為過多
  keyCapDefault: 4,
  keyDose: 0.6, // 高強度不到 0.6 份視為喚醒，不算高強度課
  restDays: 1,
  warmupMin: 15,
  cooldownMin: 5,
  wave: [0.9, 1, 1.08, 0.65], // 三週加量、一週減量
  // 比賽前一週、比賽週。短跑跳部約兩週；中長跑約一週就夠（Haugen 2021）
  taper: { sprint: { 1: 0.7, 0: 0.45 }, distance: { 1: 0.85, 0: 0.5 } },
  // 減量時先拿掉輔助訓練，保留專項（Haugen 2019）
  taperShare: { 1: { strength: 0.6, plyo: 0.6 }, 0: { strength: 0, plyo: 0 } },
  afterMeet: 0.6,
  exam: 0.7, // 段考週
  weeklyRise: 1.1,
  carryMax: 1,
  raceClear: { speed: 48, other: 72 }, // 比賽前多久不排速度課、其他高強度課與肌力
  minReps: { acceleration: 4, max_velocity: 3, sprint_endurance: 2, speed_endurance: 4, lactate_production: 3, lactate_tolerance: 4 },
  // 文獻總量多來自成人；國中生這幾類以較少的量當 1 份
  youthUnit: { speed_endurance: 0.6, sprint_endurance: 0.7, lactate_production: 0.8 },
  plyoContacts: 80, // 初學者每次 80–100 次觸地
};

// 同一種能力在不同階段先用哪種課（加分，設計值）：短跑由短到長，耐力先坡跑再平地
export const TYPE_PHASE_BONUS = {
  GPP: { acceleration: 3, speed_endurance: 3, tempo: 1 },
  SPP: { max_velocity: 2, acceleration: 1, lactate_production: 2, sprint_endurance: 1 },
  COMP: { sprint_endurance: 3, max_velocity: 2, lactate_tolerance: 2 },
};
// 800m 先練耐受，接近比賽改練乳酸生成；1500m 以耐受為主（Haugen 2021）
const PROFILE_BONUS = {
  m800: { SPP: { lactate_tolerance: 3, lactate_production: 0 }, COMP: { lactate_production: 3, lactate_tolerance: 0 } },
  m1500: { SPP: { lactate_tolerance: 3, lactate_production: 0 }, COMP: { lactate_tolerance: 3 } },
};
export const phaseBonus = (profile, phase) => ({ ...TYPE_PHASE_BONUS[phase], ...PROFILE_BONUS[profile]?.[phase] });

export const PERIOD_SOURCES = [
  { label: 'Haugen 2019：短跑週課安排、每類課的量與間隔', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC6872694/' },
  { label: 'Haugen 2021：800／1500m 週期、強度分布', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8363530/' },
  { label: 'Bosquet 2007：賽前減量約兩週、減 41–60%', url: 'https://pubmed.ncbi.nlm.nih.gov/17762369/' },
  { label: 'Spiering 2021：維持能力時，強度比量重要', url: 'https://pubmed.ncbi.nlm.nih.gov/33629972' },
  { label: 'Behm 2008：青少年重訓從每個動作 1–2 組、每組 8–15 下開始', url: 'https://sfu.ca/~ryand/kin343/CSEPKids.pdf' },
  { label: 'NSCA 2009：青少年重訓要有人指導，先學會動作再加重', url: 'https://pubmed.ncbi.nlm.nih.gov/19620931/' },
  { label: 'Kiely 2018：固定週期模型的證據有限', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5856877' },
  { label: '跳部選手每週 2 次與 3 次跳躍訓練的比較', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC12515833/' },
  { label: '澳洲田協：跳遠教練指引', url: 'https://coachathletics.com.au/coaching-education/coaching-long-jump' },
  { label: '澳洲田協：跳高技術訓練每週最多 2 次、每次 10–15 跳', url: 'https://coachathletics.com.au/coaching-education/key-elements-of-the-high-jump-technique' },
];
