/** 0–100 準備度分數和警示 */
import { computeHooperReadinessPenalty } from '../loadEngine';

/** 負荷變化能不能判讀：要過建立期，而且近 28 天至少七成課次有回報強度 */
function isLoadReadable(pmc) {
  return !pmc.buildingPhase && !pmc.loadUnreadable;
}

export function computeReadinessScore(
  { pmc = {}, hrv = {}, hooper = null, subjective = {}, sleepHours = 7.5, injuryStatus = [] },
  thresholds = { readinessAlert: 60, acwrDanger: 1.5, acwrWarning: 1.3 }
) {
  const acwrWarn =
    Number(thresholds.acwrWarning ?? thresholds.acwr_warning) > 0
      ? Number(thresholds.acwrWarning ?? thresholds.acwr_warning)
      : 1.3;
  const acwrDanger =
    Number(thresholds.acwrDanger ?? thresholds.acwr_danger) > acwrWarn
      ? Number(thresholds.acwrDanger ?? thresholds.acwr_danger)
      : 1.5;

  let score = 100;
  const factors = [];

  // 1. 個人化 HRV 偏差（有手錶）；若無手錶實測 HRV 則改由 Hooper Index 權重平滑補足
  const hrvUsable = hrv.hrvStatus && hrv.hrvStatus !== 'pending' && Number(hrv.rolling7d) > 0;
  if (hrvUsable && hrv.rolling7d < hrv.swcLow) {
    const refHalf = Math.max(1, Number(hrv.halfWidth) || 5);
    const dropRatio = (hrv.swcLow - hrv.rolling7d) / refHalf;
    const penalty = Math.min(25, Math.round(12 + dropRatio * 13));
    score -= penalty;
    factors.push({
      key: 'HRV',
      delta: -penalty,
      note: `HRV 7 日平均低於個人範圍 (${hrv.rolling7d} < ${hrv.swcLow} ms)`,
    });
  } else if (!hrvUsable && hooper?.hasData) {
    const hooperAdj = computeHooperReadinessPenalty(hooper);
    if (hooperAdj.penalty > 0) {
      score -= hooperAdj.penalty;
      factors.push({ key: 'Hooper', delta: -hooperAdj.penalty, note: hooperAdj.note });
    }
  }

  // 2. 靜息心率 RHR 飆升（最多扣 15 分）
  if (hrv.rhrDelta >= 5) {
    score -= 15;
    factors.push({ key: 'RHR', delta: -15, note: `早上心率比平常高 ${hrv.rhrDelta} bpm` });
  } else if (hrv.rhrDelta >= 3) {
    score -= 6;
    factors.push({ key: 'RHR', delta: -6, note: `晨間心率略升 +${hrv.rhrDelta} bpm` });
  }

  // 3. ACWR 急慢負荷比（最多扣 20 分）
  if (isLoadReadable(pmc) && pmc.acwr > acwrDanger) {
    score -= 20;
    factors.push({ key: 'ACWR', delta: -20, note: `近期負荷變化 ${pmc.acwr} 超過 ${acwrDanger}（大幅增加）` });
  } else if (isLoadReadable(pmc) && pmc.acwr > acwrWarn) {
    score -= 8;
    factors.push({ key: 'ACWR', delta: -8, note: `近期負荷變化 ${pmc.acwr}（增加中）` });
  }

  // 4. TSB 深度疲勞（最多扣 15 分）
  if (isLoadReadable(pmc) && pmc.tsb < -25) {
    score -= 15;
    factors.push({ key: 'TSB', delta: -15, note: `TSB ${pmc.tsb} 太累了` });
  } else if (isLoadReadable(pmc) && pmc.tsb < -15) {
    score -= 6;
    factors.push({ key: 'TSB', delta: -6, note: `TSB ${pmc.tsb} 累積疲勞` });
  }

  // 5. DOMS 肌肉痠痛（最多扣 20 分）
  if (subjective.doms >= 4) {
    score -= 20;
    factors.push({ key: 'DOMS', delta: -20, note: `DOMS 痠痛達 ${subjective.doms}/5` });
  } else if (subjective.doms === 3) {
    score -= 10;
    factors.push({ key: 'DOMS', delta: -10, note: 'DOMS 中度痠痛 (3/5)' });
  }

  // 6. 睡眠不足（低於 6.5 小時才扣分，最多扣 10 分）
  if (Number(sleepHours) > 0 && Number(sleepHours) < 6.5) {
    const penalty = Number(sleepHours) < 5.5 ? 10 : 5;
    score -= penalty;
    factors.push({ key: 'Sleep', delta: -penalty, note: `昨晚睡眠 ${sleepHours} 小時偏短` });
  }

  // 7. 傷病疼痛限制（回報疼痛扣 20 分）
  const painParts = Array.isArray(injuryStatus)
    ? injuryStatus.filter((i) => i?.level === 'pain')
    : [];
  if (painParts.length > 0) {
    score -= 20;
    factors.push({
      key: 'Injury',
      delta: -20,
      note: `${painParts.map((p) => p.part).join('、')}回報疼痛限制`,
    });
  }

  score = Math.max(0, Math.min(100, Math.round(score)));
  const alertLine = Number(thresholds.readinessAlert ?? thresholds.readiness_alert ?? 60);
  const isAlert = score < alertLine; // 嚴格低於警示門檻（預設 60 分）才觸發紅燈警示

  let level = 'good';
  let suggestedReadiness = 'good';
  let statusLabel = '狀態佳（照課表練）';

  if (isAlert) {
    level = 'alert';
    suggestedReadiness = 'fatigued';
    statusLabel = `準備度警戒（低於 ${alertLine} 分）：建議降量或轉為恢復課表`;
  } else if (score < 80) {
    level = 'normal';
    suggestedReadiness = 'normal';
    statusLabel = '狀態平穩（正常執行標準課表）';
  }

  return {
    score,
    alertLine,
    isAlert,
    level,
    suggestedReadiness,
    statusLabel,
    factors,
  };
}

export function evaluateReadinessSignals({
  pmc,
  hrv,
  hooper = null,
  subjective,
  sleep,
  injuryStatus = [],
  thresholds = {},
}) {
  const acwrWarn =
    Number(thresholds.acwrWarning ?? thresholds.acwr_warning) > 0
      ? Number(thresholds.acwrWarning ?? thresholds.acwr_warning)
      : 1.3;
  const acwrDanger =
    Number(thresholds.acwrDanger ?? thresholds.acwr_danger) > acwrWarn
      ? Number(thresholds.acwrDanger ?? thresholds.acwr_danger)
      : 1.5;

  const readiness = computeReadinessScore(
    {
      pmc,
      hrv,
      hooper,
      subjective,
      sleepHours: sleep?.hours ?? null,
      injuryStatus,
    },
    thresholds
  );

  // 彙整觀察項目；唯當綜合準備度嚴格低於 alertLine（預設 60 分）時才轉為紅燈警示，避免過度誤報
  const itemLevel = (rawLevel) => {
    if (readiness.isAlert) return rawLevel;
    return rawLevel === 'red' ? 'amber' : 'amber';
  };

  const alerts = [];

  if (subjective.doms >= 3) {
    alerts.push({
      level: itemLevel(subjective.doms >= 4 ? 'red' : 'amber'),
      source: 'DOMS',
      message: `DOMS 痠痛指數 ${subjective.doms}/5：留意高衝擊衝刺與增強式跳躍負荷。`,
    });
  }
  if (isLoadReadable(pmc) && pmc.acwr > acwrDanger) {
    alerts.push({
      level: itemLevel('red'),
      source: 'ACWR',
      message: `近期負荷變化 ${pmc.acwr.toFixed(2)} (>${acwrDanger.toFixed(2)})：近期負荷增幅偏快，建議檢視本週量。`,
    });
  } else if (isLoadReadable(pmc) && pmc.acwr > acwrWarn) {
    alerts.push({
      level: 'amber',
      source: 'ACWR',
      message: `近期負荷變化為 ${pmc.acwr.toFixed(2)} (${acwrWarn.toFixed(2)}–${acwrDanger.toFixed(2)})：注意控制週跑量增幅於 10–15% 內。`,
    });
  }
  if (isLoadReadable(pmc) && pmc.tsb < -25) {
    alerts.push({
      level: itemLevel('red'),
      source: 'TSB',
      message: `疲勞平衡 TSB 為 ${pmc.tsb} AU (<-25)：累積疲勞較深。`,
    });
  }
  if (hrv.hrvStatus === 'red') {
    alerts.push({
      level: itemLevel('red'),
      source: 'HRV / SWC',
      message: `晨間 HRV 7 日平均 (${hrv.rolling7d} ms) 明顯低於個人範圍 (${hrv.swcLow} ms)：留意恢復。`,
    });
  } else if (hrv.hrvStatus === 'pending' && hooper?.hasData && hooper.status !== 'green') {
    alerts.push({
      level: itemLevel(hooper.status === 'red' ? 'red' : 'amber'),
      source: 'Hooper 恢復',
      message: `晨間微問卷 Hooper 指數 ${hooper.total}/20（睡眠 ${hooper.sleep}、疲勞 ${hooper.fatigue}、壓力 ${hooper.stress}）：${hooper.label}。`,
    });
  }
  if (hrv.rhrStatus === 'red') {
    alerts.push({
      level: itemLevel('red'),
      source: 'RHR',
      message: `晨間靜息心率 (${hrv.todayRhr} bpm) 比平常高 ${hrv.rhrDelta} bpm：留意睡眠、水分補充與全身疲勞恢復。`,
    });
  }
  if (subjective.hrBorgMismatch) {
    alerts.push({
      level: 'amber',
      source: 'Borg / HR',
      message: `自覺強度偏高 (Borg ${subjective.borg}) 但平均心率偏低 (${subjective.avgHr} bpm)：留意是不是太累了。`,
    });
  }

  const painParts = injuryStatus.filter((i) => i.level === 'pain');
  if (painParts.length > 0) {
    alerts.push({
      level: itemLevel('red'),
      source: '傷病監控',
      message: `${painParts.map((p) => p.part).join('、')}回報疼痛限制，請調整高衝擊課表。`,
    });
  }

  const verdictStatus = readiness.isAlert ? 'red' : readiness.score < 80 ? 'normal' : 'green';

  return {
    readinessScore: readiness.score,
    alertLine: readiness.alertLine,
    isAlert: readiness.isAlert,
    level: readiness.level,
    verdictLabel: readiness.statusLabel,
    verdictStatus,
    suggestedReadiness: readiness.suggestedReadiness,
    hasRed: readiness.isAlert,
    hasAmber: !readiness.isAlert && (readiness.score < 80 || alerts.length > 0),
    factors: readiness.factors,
    alerts,
  };
}
