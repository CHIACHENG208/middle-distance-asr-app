/**
 * 今日狀態分 readiness-1.0（純函式）
 * 規範：專案文件 claude/readiness_score_spec_v1.md。
 *
 * - 分數 = 已取得 ÷ 可得 × 100，再套用最低的上限。
 * - 缺值一律 null，不納入，也不補值。
 * - 配分、換算點與上限都是設計值，尚待本隊資料驗證；目前只給教練參考，不影響課表。
 * - 更動任何配分或門檻都要改 STATUS_SCORE_VERSION。
 */
import { toNumberOrNull as num } from '../../utils/nullableNumber';

export const STATUS_SCORE_VERSION = 'readiness-1.0';

export const ITEMS = {
  fatigue: { domain: 'A', points: 15, label: '疲勞' },
  soreness: { domain: 'A', points: 14, label: '肌肉痠痛' },
  sleep: { domain: 'A', points: 13, label: '睡眠' },
  stress: { domain: 'A', points: 8, label: '壓力' },
  completion: { domain: 'B', points: 15, label: '上一堂完成率' },
  rpeGap: { domain: 'B', points: 20, label: '上一堂強度落差' },
  fade: { domain: 'B', points: 5, label: '上一堂後段變慢' },
  load: { domain: 'C', points: 10, label: '近 7 天負荷' },
  hrv: { domain: 'D', points: 14, label: 'HRV' },
  rhr: { domain: 'D', points: 6, label: '安靜心率' },
};

export const DOMAIN_LABELS = { A: '晨間恢復', B: '上一堂反應', C: '負荷趨勢', D: '手錶加項' };
export const MORNING_KEYS = ['fatigue', 'soreness', 'sleep', 'stress'];

// 每條線由小到大列出 [數值, 得分比例%]，兩點之間按比例計算，超出範圍取端點
export const CURVES = {
  absolute: [[1, 100], [2, 85], [3, 60], [4, 25], [5, 0]],
  relative: [[0, 100], [1, 70], [2, 30], [3, 0]],
  sleepHours: [[5, 0], [6, 40], [7, 75], [8, 100]],
  completion: [[50, 0], [80, 60], [95, 100]],
  rpeGap: [[0, 100], [1, 80], [2, 50], [3, 20], [4, 0]],
  fade: [[2, 100], [5, 50], [8, 0]],
  load: [[1.1, 100], [1.3, 60], [1.5, 30], [1.8, 0]],
  hrvZ: [[-1.5, 0], [-1, 50], [-0.5, 100]],
  rhrDelta: [[2, 100], [5, 50], [10, 0]],
};

// 以下門檻同時給計算與「名詞說明」的評分標準使用，改這裡兩邊會一起變
export const BANDS = [
  { id: 'A', min: 80, label: '良好', action: '照課表' },
  { id: 'B', min: 60, label: '留意', action: '照課表，第一組後確認' },
  { id: 'C', min: 40, label: '減量', action: '主課減量 20%' },
  { id: 'D', min: 0, label: '恢復', action: '改低強度或恢復課' },
];

export const CAPS = {
  painMajor: { limit: 39, reason: '疼痛 4 分以上或影響動作' },
  painMinor: { limit: 59, reason: '局部疼痛 1–3 分' },
  bothFive: { limit: 39, reason: '疲勞與痠痛都是 5 分' },
  oneFive: { limit: 59, reason: '疲勞或痠痛是 5 分' },
  twoDomainsLow: { limit: 59, reason: '兩個以上領域低於一半' },
  oneDomainLow: { limit: 79, reason: '一個領域低於一半' },
  muchWorse: { limit: 79, reason: '晨間題目明顯變差' },
  chronicFatigue: { limit: 79, reason: '連續 7 天疲勞 4 分以上，需約談' },
};

// 個人標準的占比：由高到低，取第一個符合的天數
export const BASELINE_STAGES = [
  { minDays: 28, personalShare: 0.5 },
  { minDays: 14, personalShare: 0.25 },
  { minDays: 0, personalShare: 0 },
];

export const CONFIDENCE_LEVELS = [
  { id: 'high', label: '高', minDays: 28, minPoints: 85 },
  { id: 'medium', label: '中', minDays: 14, minPoints: 70 },
  { id: 'low', label: '低', minDays: 0, minPoints: 0 },
];

/** 各項資料要達到什麼條件才計分 */
export const REQUIREMENTS = {
  sessionMaxAgeDays: 4,
  fadeMinReps: 4,
  loadMinDays: 28,
  loadMinCoverage: 0.7,
  hrvMinWeek: 3,
  hrvMinBaseline: 14,
  rhrMinBaseline: 7,
};
export const ALTERNATIVE_ACTION = '替代課表（避開疼痛部位）';

export function readCurve(points, value) {
  const x = num(value);
  if (x === null) return null;
  if (x <= points[0][0]) return points[0][1];
  for (let i = 1; i < points.length; i += 1) {
    const [x1, y1] = points[i - 1];
    const [x2, y2] = points[i];
    if (x <= x2) return y1 + ((x - x1) / (x2 - x1)) * (y2 - y1);
  }
  return points[points.length - 1][1];
}

/** 晨間單題：固定標準與個人平常（中位數）混合；滿 14 天才開始看個人 */
export function scoreMorningItem(today, median, baselineDays) {
  const answer = num(today);
  if (answer === null || answer < 1 || answer > 5) return null;
  const absolute = readCurve(CURVES.absolute, answer);
  const usual = num(median);
  const { personalShare } = BASELINE_STAGES.find((s) => baselineDays >= s.minDays);
  if (usual === null || personalShare === 0) return absolute;
  return absolute * (1 - personalShare) + readCurve(CURVES.relative, answer - usual) * personalShare;
}

function itemPercents({ morning, baseline, days, session, load, device }) {
  const pct = {};
  for (const key of MORNING_KEYS) {
    pct[key] = morning.isToday ? scoreMorningItem(morning[key], baseline[key], days) : null;
  }
  // 睡眠品質與時數是同一件事，只算一次，取較低者
  const hours = morning.isToday ? readCurve(CURVES.sleepHours, morning.sleepHours) : null;
  if (hours !== null && pct.sleep !== null) pct.sleep = Math.min(pct.sleep, hours);

  const age = num(session.ageDays);
  const sessionFresh = age !== null && age <= REQUIREMENTS.sessionMaxAgeDays;
  const ownChoice = !['time', 'coach', 'pain'].includes(session.incompleteReason);
  const rpe = num(session.rpe);
  const expected = num(session.expectedRpe);
  pct.completion = sessionFresh && ownChoice ? readCurve(CURVES.completion, session.completionPct) : null;
  pct.rpeGap = sessionFresh && rpe !== null && expected !== null ? readCurve(CURVES.rpeGap, rpe - expected) : null;
  pct.fade = sessionFresh && num(session.sameReps) >= REQUIREMENTS.fadeMinReps ? readCurve(CURVES.fade, session.fadePct) : null;
  pct.load =
    num(load.days) >= REQUIREMENTS.loadMinDays && num(load.coverage) >= REQUIREMENTS.loadMinCoverage
      ? readCurve(CURVES.load, load.weekRatio)
      : null;
  pct.hrv =
    num(device.hrvIn7d) >= REQUIREMENTS.hrvMinWeek && num(device.hrvBaseN) >= REQUIREMENTS.hrvMinBaseline
      ? readCurve(CURVES.hrvZ, device.hrvZ)
      : null;
  pct.rhr = device.rhrToday && num(device.rhrBaseN) >= REQUIREMENTS.rhrMinBaseline ? readCurve(CURVES.rhrDelta, device.rhrDelta) : null;
  return pct;
}

function collectCaps({ morning, baseline, days, painSeverity, painMajor, lowDomains, chronicFatigue }) {
  const caps = [];
  const add = (rule, reason = rule.reason) => caps.push({ limit: rule.limit, reason });
  if (painMajor) add(CAPS.painMajor);
  else if (painSeverity > 0) add(CAPS.painMinor);

  const fives = [morning.fatigue, morning.soreness].filter((v) => num(v) === 5).length;
  if (fives === 2) add(CAPS.bothFive);
  else if (fives === 1) add(CAPS.oneFive);

  if (lowDomains.length >= 2) add(CAPS.twoDomainsLow);
  else if (lowDomains.length === 1) add(CAPS.oneDomainLow, `${DOMAIN_LABELS[lowDomains[0]]}低於一半`);

  const muchWorse = MORNING_KEYS.filter((key) => {
    const usual = num(baseline[key]);
    return days >= 14 && usual !== null ? morning[key] - usual >= 2 : morning[key] >= 4;
  });
  if (muchWorse.length) add(CAPS.muchWorse, `${muchWorse.map((k) => ITEMS[k].label).join('、')}明顯變差`);
  if (chronicFatigue) add(CAPS.chronicFatigue);
  return caps;
}

const bandOf = (score) => BANDS.find((b) => score >= b.min);

export function scoreStatus(input = {}, points = null) {
  const morning = input.morning || {};
  const baseline = input.baseline || {};
  const days = num(baseline.days) ?? 0;
  const pct = itemPercents({
    morning,
    baseline,
    days,
    session: input.session || {},
    load: input.load || {},
    device: input.device || {},
  });

  const items = [];
  const domains = {};
  for (const [key, def] of Object.entries(ITEMS)) {
    if (pct[key] === null || pct[key] === undefined) continue;
    const max = points?.[key] ?? def.points;
    const got = (max * pct[key]) / 100;
    items.push({ key, label: def.label, domain: def.domain, got: Number(got.toFixed(1)), max, pct: Math.round(pct[key]) });
    domains[def.domain] = domains[def.domain] || { got: 0, max: 0 };
    domains[def.domain].got += got;
    domains[def.domain].max += max;
  }
  const total = (key, skip) =>
    Object.entries(domains).reduce((sum, [d, v]) => (d === skip ? sum : sum + v[key]), 0);
  const available = total('max');
  // 負荷趨勢的證據較弱：只計分，不觸發上限
  const lowDomains = Object.keys(domains).filter((d) => d !== 'C' && domains[d].got / domains[d].max < 0.5);
  const base = { version: STATUS_SCORE_VERSION, items, domains, lowDomains, available, caps: [], confidence: null, score: null };

  if (input.redFlag) return { ...base, band: 'STOP', action: '停止跑跳，轉介防護員' };

  const painSeverity = num(input.pain?.severity) ?? 0;
  const painMajor = painSeverity >= 4 || input.pain?.affectsMovement === true;
  const hasPain = painSeverity > 0 || painMajor;
  const complete = MORNING_KEYS.every((key) => pct[key] !== null) && input.painAnswered === true;
  if (!complete) {
    return hasPain
      ? { ...base, band: 'PAIN', action: ALTERNATIVE_ACTION }
      : { ...base, band: 'UNKNOWN', action: '請先完成今日回報；高強度課由教練確認' };
  }

  const raw = (total('got') / available) * 100;
  const caps = collectCaps({
    morning,
    baseline,
    days,
    painSeverity,
    painMajor,
    lowDomains,
    chronicFatigue: input.chronicFatigue === true,
  });
  const score = Math.round(Math.min(raw, ...caps.map((c) => c.limit)));
  const { id: band, action: bandAction } = bandOf(score);
  const availableBase = total('max', 'D');
  const confidence = CONFIDENCE_LEVELS.find((c) => days >= c.minDays && availableBase >= c.minPoints).id;

  const stage = num(input.rtpStage);
  let action = bandAction;
  if (hasPain) action = ALTERNATIVE_ACTION;
  else if (stage >= 1 && stage <= 4) action = `依傷後回歸第 ${stage} 階段`;
  else if (confidence === 'low' && (band === 'C' || band === 'D')) action += '（資料少，由教練確認）';

  return { ...base, raw: Number(raw.toFixed(1)), score, band, action, confidence, caps };
}
