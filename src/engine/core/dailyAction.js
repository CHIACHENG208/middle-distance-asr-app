/**
 * 每位選手每天「一個」行動建議（v4.2 試驗版，審查 E1、B3）
 *
 * 原本 ACWR、Hooper、HRV、紅旗、CMJ、週增幅各自亮燈，一位選手一天可能 4–5 個警示。
 * 這裡依固定優先序收斂成一個行動，並只附 1–2 個主因；其餘訊號留在「詳情」。
 *
 * 優先序（由高到低）：
 *   refer   局部骨骼／生長板紅旗 → 停止跑跳、轉介防護員
 *   modify  回報疼痛（pain）→ 改替代課表（避開疼痛部位）
 *   reduce  兩個以上疲勞訊號同時出現 → 主課表減量
 *   watch   一個疲勞訊號或局部緊繃 → 照課表，留意
 *   checkin 近 3 天沒有回報、無從判斷 → 請先回報
 *   normal  照課表
 *
 * 資料可信度（B3）：依近 14 天回報天數與負荷資料天數分高／中／低；低時標示「僅供參考」。
 */
import { addDaysToDateKey } from '../../utils/taipeiDate';
import { MIN_RPE_COVERAGE } from './sessionMerge';
import { hasPreCheck } from '../../features/checkin/reportedLog';

export const DAILY_ACTIONS = {
  refer: { label: '停止跑跳，轉介防護員', tone: 'red', rank: 5 },
  confirm: { label: '先暫停跑跳，請確認骨痛', tone: 'red', rank: 4.5 },
  modify: { label: '改替代課表（避開不適部位）', tone: 'red', rank: 4 },
  reduce: { label: '主課表減量 20–30%', tone: 'amber', rank: 3 },
  watch: { label: '照課表，留意狀況', tone: 'amber', rank: 2 },
  checkin: { label: '請先完成今日回報', tone: 'pending', rank: 1 },
  normal: { label: '照課表', tone: 'green', rank: 0 },
};

function recentLogDays(trainingLog = [], todayKey, days) {
  const from = addDaysToDateKey(todayKey, -(days - 1));
  const set = new Set();
  for (const l of Array.isArray(trainingLog) ? trainingLog : []) {
    const d = String(l?.date || l?.log_date || '').slice(0, 10);
    if (d >= from && d <= todayKey) set.add(d);
  }
  return set.size;
}

const hasAnswer = (l) =>
  [l?.cr10, l?.hooperSleep, l?.hooperFatigue, l?.hooperStress].some((v) => v !== null && v !== undefined);

/** 只算選手真的有回答的紀錄；單純手錶同步不算回報 */
function reportsOnly(trainingLog) {
  return (Array.isArray(trainingLog) ? trainingLog : []).filter(hasAnswer);
}

export function hasRecentReport(trainingLog, todayKey, days = 3) {
  return recentLogDays(reportsOnly(trainingLog), todayKey, days) > 0;
}

/** 近 3 天沒有練後回報時怎麼說：填過練前的，不說他沒回報 */
export function noReportText(athlete, todayKey) {
  if (hasPreCheck(athlete, todayKey)) return '今天只填練前，還沒有練後回報';
  const from = addDaysToDateKey(todayKey, -2);
  if ((athlete?.preChecks || []).some((c) => c.date >= from && c.date <= todayKey)) return '近 3 天只填過練前，沒有練後回報';
  return '近 3 天沒有回報，無法判斷狀態';
}

export function assessDataConfidence({ trainingLog = [], pmc = {}, todayKey }) {
  const reported14 = recentLogDays(reportsOnly(trainingLog), todayKey, 14);
  const loadDays = Number(pmc?.daysOfData) || 0;
  let level = 'low';
  const coverage = pmc?.rpeCoverage?.ratio;
  const coverageOk = coverage === undefined || coverage >= MIN_RPE_COVERAGE;
  if (reported14 >= 10 && loadDays >= 28 && coverageOk) level = 'high';
  else if (reported14 >= 5) level = 'medium';
  const label = { high: '資料充足', medium: '資料尚可', low: '資料不足' }[level];
  return {
    level,
    label,
    reported14,
    loadDays,
    detail: `近 14 天練後回報 ${reported14} 天｜負荷資料 ${loadDays} 天${
      Number.isFinite(coverage) ? `｜強度回報 ${Math.round(coverage * 100)}%` : ''
    }`,
  };
}

function painParts(injuryStatus = []) {
  return (Array.isArray(injuryStatus) ? injuryStatus : [])
    .filter((i) => i && typeof i === 'object' && i.level === 'pain')
    .map((i) => i.part || '不明部位');
}

function tightParts(injuryStatus = []) {
  return (Array.isArray(injuryStatus) ? injuryStatus : [])
    .filter((i) => i && typeof i === 'object' && i.level === 'tight')
    .map((i) => i.part || '不明部位');
}

/**
 * analytics：computeFullAthleteAnalytics 的輸出
 */
export function decideDailyAction(analytics = {}, { todayKey } = {}) {
  const athlete = analytics.athlete || {};
  const pmc = analytics.pmc || {};
  const hrv = analytics.hrv || {};
  const reportedRecently = hasRecentReport(athlete.trainingLog, todayKey);
  // 超過 3 天的問卷不代表今天，不拿來觸發減量
  const hooper = reportedRecently || !athlete.trainingLog?.length ? analytics.hooper || {} : {};
  const orch = analytics.orchestratedReadiness || {};
  const evalObj = analytics.readinessEval || {};
  const confidence = assessDataConfidence({ trainingLog: athlete.trainingLog, pmc, todayKey });

  const finish = (key, reasons, label = '') => {
    const base = DAILY_ACTIONS[key];
    const lowData = confidence.level === 'low' && (key === 'reduce' || key === 'watch' || key === 'normal');
    return {
      action: key,
      label: label || base.label,
      tone: base.tone,
      reasons: reasons.filter(Boolean).slice(0, 2),
      confidence,
      note: lowData ? '資料不足，僅供參考' : '',
    };
  };

  // 1. 局部紅旗（最高）
  if (orch.isHardOverride || evalObj.isHardOverride) {
    const triggers = orch.localRedFlags?.hardTriggers || [];
    return finish('refer', [triggers[0] || '回報局部骨骼／生長板警訊', triggers[1]]);
  }

  // 2. 疼痛
  const pains = painParts(athlete.injuryStatus);
  if (pains.length) return finish('modify', [`回報疼痛：${pains.slice(0, 2).join('、')}`]);

  // 3–4. 疲勞訊號
  const signals = [];
  if (hooper.status === 'red') signals.push({ w: 3, text: `晨間問卷疲勞偏高（${hooper.total}/20）` });
  if (hrv.hrvStatus === 'red') signals.push({ w: 3, text: `HRV 7 日平均明顯低於個人範圍` });
  if (pmc.acwrStatus === 'red') signals.push({ w: 2, text: pmc.acwrLabel });
  if (Number(analytics.subjective?.doms) >= 4) signals.push({ w: 2, text: `肌肉痠痛 ${analytics.subjective.doms}/5` });
  if (hrv.rhrStatus === 'red') signals.push({ w: 2, text: `早上心率比平常高 ${hrv.rhrDelta} bpm` });
  const mild = [];
  if (hooper.status === 'amber') mild.push(`晨間問卷輕中度疲勞（${hooper.total}/20）`);
  if (hrv.hrvStatus === 'amber') mild.push('HRV 7 日平均略低');
  if (pmc.acwrStatus === 'amber') mild.push(pmc.acwrLabel);
  if (Number(analytics.subjective?.doms) === 3) mild.push('肌肉痠痛 3/5');
  const tights = tightParts(athlete.injuryStatus);
  if (tights.length) mild.push(`局部緊繃：${tights.slice(0, 2).join('、')}`);

  signals.sort((a, b) => b.w - a.w);
  if (signals.length >= 2) return finish('reduce', signals.map((s) => s.text));
  if (signals.length === 1) return finish('watch', [signals[0].text, mild[0]]);
  if (mild.length) return finish('watch', mild);

  // 5. 沒有回報
  if (!reportedRecently && !hooper.hasData) {
    return finish('checkin', [noReportText(athlete, todayKey)], hasPreCheck(athlete, todayKey) ? '練完再填練後回報' : '');
  }

  return finish('normal', []);
}
