/**
 * 今日狀態分 readiness-1.1（純函式）
 * 規範：專案文件 claude/readiness_score_spec_v1.md；文獻查核：readiness_score_evidence_audit_2026-12-16.md。
 *
 * 1.1（2026-12-16，依文獻查核修正）
 * - 四題只採練前問卷；練後才答的不計分。
 * - 近 7 天負荷不再計分，只在名單顯示（等同急慢性負荷比，沒有證據支持拿來量化調整）。
 * - 骨骼相關部位疼痛不論幾分都不給分，先由人確認。
 * - 只有問卷、沒有上一堂資料時，不直接建議減量；某一題差 1 級就會換等級時標示臨界。
 *
 * - 分數 = 已取得 ÷ 可得 × 100，再套用最低的上限。
 * - 缺值一律 null，不納入，也不補值。
 * - 配分、換算點與上限都是設計值，尚待本隊資料驗證；目前只給教練參考，不影響課表。
 * - 更動任何配分或門檻都要改 STATUS_SCORE_VERSION。
 */
import { toNumberOrNull as num } from '../../utils/nullableNumber';

export const STATUS_SCORE_VERSION = 'readiness-1.1';

export const ITEMS = {
  fatigue: { domain: 'A', points: 15, label: '疲勞' },
  soreness: { domain: 'A', points: 14, label: '肌肉痠痛' },
  sleep: { domain: 'A', points: 13, label: '睡眠' },
  stress: { domain: 'A', points: 8, label: '壓力' },
  completion: { domain: 'B', points: 15, label: '上一堂完成率' },
  rpeGap: { domain: 'B', points: 20, label: '上一堂強度落差' },
  fade: { domain: 'B', points: 5, label: '上一堂後段變慢' },
  hrv: { domain: 'D', points: 14, label: 'HRV' },
  rhr: { domain: 'D', points: 6, label: '安靜心率' },
};

export const DOMAIN_LABELS = { A: '練前狀態', B: '上一堂反應', D: '手錶加項' };
export const PRE_KEYS = ['fatigue', 'soreness', 'sleep', 'stress'];

// 每條線由小到大列出 [數值, 得分比例%]，兩點之間按比例計算，超出範圍取端點
export const CURVES = {
  absolute: [[1, 100], [2, 85], [3, 60], [4, 25], [5, 0]],
  relative: [[0, 100], [1, 70], [2, 30], [3, 0]],
  sleepHours: [[5, 0], [6, 40], [7, 75], [8, 100]],
  completion: [[50, 0], [80, 60], [95, 100]],
  rpeGap: [[0, 100], [1, 80], [2, 50], [3, 20], [4, 0]],
  fade: [[2, 100], [5, 50], [8, 0]],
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
  muchWorse: { limit: 79, reason: '練前題目明顯變差' },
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
  hrvMinWeek: 3,
  hrvMinBaseline: 14,
  rhrMinBaseline: 7,
};
export const ALTERNATIVE_ACTION = '替代課表（避開疼痛部位）';
export const BONE_ACTION = '先暫停跑跳，請教練或防護員確認骨痛';
export const ASK_FIRST_ACTION = '先和選手確認，再決定是否減量';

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

/** 練前單題：固定標準與個人平常（中位數）混合；滿 14 天才開始看個人 */
export function scorePreItem(today, median, baselineDays) {
  const answer = num(today);
  if (answer === null || answer < 1 || answer > 5) return null;
  const absolute = readCurve(CURVES.absolute, answer);
  const usual = num(median);
  const { personalShare } = BASELINE_STAGES.find((s) => baselineDays >= s.minDays);
  if (usual === null || personalShare === 0) return absolute;
  return absolute * (1 - personalShare) + readCurve(CURVES.relative, answer - usual) * personalShare;
}

function itemPercents({ pre, baseline, days, session, device }) {
  const pct = {};
  for (const key of PRE_KEYS) {
    pct[key] = pre.isToday ? scorePreItem(pre[key], baseline[key], days) : null;
  }
  // 睡眠品質與時數是同一件事，只算一次，取較低者
  const hours = pre.isToday ? readCurve(CURVES.sleepHours, pre.sleepHours) : null;
  if (hours !== null && pct.sleep !== null) pct.sleep = Math.min(pct.sleep, hours);

  const age = num(session.ageDays);
  const sessionFresh = age !== null && age <= REQUIREMENTS.sessionMaxAgeDays;
  const ownChoice = !['time', 'coach', 'pain'].includes(session.incompleteReason);
  const rpe = num(session.rpe);
  const expected = num(session.expectedRpe);
  pct.completion = sessionFresh && ownChoice ? readCurve(CURVES.completion, session.completionPct) : null;
  pct.rpeGap = sessionFresh && rpe !== null && expected !== null ? readCurve(CURVES.rpeGap, rpe - expected) : null;
  pct.fade = sessionFresh && num(session.sameReps) >= REQUIREMENTS.fadeMinReps ? readCurve(CURVES.fade, session.fadePct) : null;
  pct.hrv =
    num(device.hrvIn7d) >= REQUIREMENTS.hrvMinWeek && num(device.hrvBaseN) >= REQUIREMENTS.hrvMinBaseline
      ? readCurve(CURVES.hrvZ, device.hrvZ)
      : null;
  pct.rhr = device.rhrToday && num(device.rhrBaseN) >= REQUIREMENTS.rhrMinBaseline ? readCurve(CURVES.rhrDelta, device.rhrDelta) : null;
  return pct;
}

function collectCaps({ pre, baseline, days, painSeverity, painMajor, lowDomains, chronicFatigue }) {
  const caps = [];
  const add = (rule, reason = rule.reason) => caps.push({ limit: rule.limit, reason });
  if (painMajor) add(CAPS.painMajor);
  else if (painSeverity > 0) add(CAPS.painMinor);

  const fives = [pre.fatigue, pre.soreness].filter((v) => num(v) === 5).length;
  if (fives === 2) add(CAPS.bothFive);
  else if (fives === 1) add(CAPS.oneFive);

  if (lowDomains.length >= 2) add(CAPS.twoDomainsLow);
  else if (lowDomains.length === 1) add(CAPS.oneDomainLow, `${DOMAIN_LABELS[lowDomains[0]]}低於一半`);

  const muchWorse = PRE_KEYS.filter((key) => {
    const usual = num(baseline[key]);
    return days >= 14 && usual !== null ? pre[key] - usual >= 2 : pre[key] >= 4;
  });
  if (muchWorse.length) add(CAPS.muchWorse, `${muchWorse.map((k) => ITEMS[k].label).join('、')}明顯變差`);
  if (chronicFatigue) add(CAPS.chronicFatigue);
  return caps;
}

const bandOf = (score) => BANDS.find((b) => score >= b.min);

/** 計分。臨界檢查會再算幾次鄰近答案，所以和單次計算分開 */
export function scoreStatus(input = {}) {
  const result = scoreOnce(input);
  return { ...result, borderline: result.score === null ? [] : findBorderline(input, result.band) };
}

/**
 * 1–5 分的單題問卷本來就會有誤差。任一題只要差 1 級，建議就會在「照課表」與「減量／恢復」之間改變時，列為臨界。
 */
function findBorderline(input, band) {
  const cut = (b) => b === 'C' || b === 'D';
  const out = [];
  for (const key of PRE_KEYS) {
    for (const step of [-1, 1]) {
      const value = num(input.pre[key]) + step;
      if (value < 1 || value > 5) continue;
      const other = scoreOnce({ ...input, pre: { ...input.pre, [key]: value } });
      if (cut(other.band) !== cut(band)) out.push({ key, label: ITEMS[key].label, value, band: other.band });
    }
  }
  return out;
}

function scoreOnce(input) {
  const pre = input.pre || {};
  const baseline = input.baseline || {};
  const days = num(baseline.days) ?? 0;
  const pct = itemPercents({
    pre,
    baseline,
    days,
    session: input.session || {},
    device: input.device || {},
  });

  const items = [];
  const domains = {};
  for (const [key, def] of Object.entries(ITEMS)) {
    if (pct[key] === null || pct[key] === undefined) continue;
    const max = def.points;
    const got = (max * pct[key]) / 100;
    items.push({ key, label: def.label, domain: def.domain, got: Number(got.toFixed(1)), max, pct: Math.round(pct[key]) });
    domains[def.domain] = domains[def.domain] || { got: 0, max: 0 };
    domains[def.domain].got += got;
    domains[def.domain].max += max;
  }
  const total = (key, skip) =>
    Object.entries(domains).reduce((sum, [d, v]) => (d === skip ? sum : sum + v[key]), 0);
  const available = total('max');
  const lowDomains = Object.keys(domains).filter((d) => domains[d].got / domains[d].max < 0.5);
  const base = { version: STATUS_SCORE_VERSION, items, domains, lowDomains, available, caps: [], confidence: null, score: null };

  if (input.redFlag) return { ...base, band: 'STOP', action: '停止跑跳，轉介防護員' };
  // 青少年的痛感高低看不出骨骼傷勢輕重，所以不看分數，一律先確認
  if (input.bonePain) return { ...base, band: 'BONE', action: BONE_ACTION };

  const painSeverity = num(input.pain?.severity) ?? 0;
  const painMajor = painSeverity >= 4 || input.pain?.affectsMovement === true;
  const hasPain = painSeverity > 0 || painMajor;
  const complete = PRE_KEYS.every((key) => pct[key] !== null) && input.painAnswered === true;
  if (!complete) {
    return hasPain
      ? { ...base, band: 'PAIN', action: ALTERNATIVE_ACTION }
      : { ...base, band: 'UNKNOWN', action: '請先填練前問卷；高強度課由教練確認' };
  }

  const raw = (total('got') / available) * 100;
  const caps = collectCaps({
    pre,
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
  else if ((band === 'C' || band === 'D') && !domains.B) action = ASK_FIRST_ACTION;
  else if (confidence === 'low' && (band === 'C' || band === 'D')) action += '（資料少，由教練確認）';

  return { ...base, raw: Number(raw.toFixed(1)), score, band, action, confidence, caps };
}
