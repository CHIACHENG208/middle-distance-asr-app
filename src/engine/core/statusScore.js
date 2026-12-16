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

const ACTIONS = {
  A: '照課表',
  B: '照課表，第一組後確認',
  C: '主課減量 20%',
  D: '改低強度或恢復課',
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
  if (usual === null || baselineDays < 14) return absolute;
  const personalShare = baselineDays >= 28 ? 0.5 : 0.25;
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
  const sessionFresh = age !== null && age <= 4;
  const ownChoice = !['time', 'coach', 'pain'].includes(session.incompleteReason);
  const rpe = num(session.rpe);
  const expected = num(session.expectedRpe);
  pct.completion = sessionFresh && ownChoice ? readCurve(CURVES.completion, session.completionPct) : null;
  pct.rpeGap = sessionFresh && rpe !== null && expected !== null ? readCurve(CURVES.rpeGap, rpe - expected) : null;
  pct.fade = sessionFresh && num(session.sameReps) >= 4 ? readCurve(CURVES.fade, session.fadePct) : null;
  pct.load = num(load.days) >= 28 && num(load.coverage) >= 0.7 ? readCurve(CURVES.load, load.weekRatio) : null;
  pct.hrv = num(device.hrvIn7d) >= 3 && num(device.hrvBaseN) >= 14 ? readCurve(CURVES.hrvZ, device.hrvZ) : null;
  pct.rhr = device.rhrToday && num(device.rhrBaseN) >= 7 ? readCurve(CURVES.rhrDelta, device.rhrDelta) : null;
  return pct;
}

function collectCaps({ morning, baseline, days, painSeverity, painMajor, lowDomains, chronicFatigue }) {
  const caps = [];
  const add = (limit, reason) => caps.push({ limit, reason });
  if (painMajor) add(39, '疼痛 4 分以上或影響動作');
  else if (painSeverity > 0) add(59, '局部疼痛 1–3 分');

  const fives = [morning.fatigue, morning.soreness].filter((v) => num(v) === 5).length;
  if (fives === 2) add(39, '疲勞與痠痛都是 5 分');
  else if (fives === 1) add(59, '疲勞或痠痛是 5 分');

  if (lowDomains.length >= 2) add(59, '兩個以上領域低於一半');
  else if (lowDomains.length === 1) add(79, `${DOMAIN_LABELS[lowDomains[0]]}低於一半`);

  const muchWorse = MORNING_KEYS.filter((key) => {
    const usual = num(baseline[key]);
    return days >= 14 && usual !== null ? morning[key] - usual >= 2 : morning[key] >= 4;
  });
  if (muchWorse.length) add(79, `${muchWorse.map((k) => ITEMS[k].label).join('、')}明顯變差`);
  if (chronicFatigue) add(79, '連續 7 天疲勞 4 分以上，需約談');
  return caps;
}

const bandOf = (score) => (score >= 80 ? 'A' : score >= 60 ? 'B' : score >= 40 ? 'C' : 'D');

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
  const band = bandOf(score);
  const availableBase = total('max', 'D');
  const confidence = days >= 28 && availableBase >= 85 ? 'high' : days >= 14 && availableBase >= 70 ? 'medium' : 'low';

  const stage = num(input.rtpStage);
  let action = ACTIONS[band];
  if (hasPain) action = ALTERNATIVE_ACTION;
  else if (stage >= 1 && stage <= 4) action = `依傷後回歸第 ${stage} 階段`;
  else if (confidence === 'low' && (band === 'C' || band === 'D')) action += '（資料少，由教練確認）';

  return { ...base, raw: Number(raw.toFixed(1)), score, band, action, confidence, caps };
}
