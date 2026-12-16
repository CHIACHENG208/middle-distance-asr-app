/**
 * 短跑專項演算法引擎 (v3.0)
 * 涵蓋：短跑三維輪廓 (MSS / AI_30 / SER)、6 大訓練區間目標秒數、400m 前段配速與 VL_rep 停課紅線
 */
import { convertToFat } from '../core/noiseGate';
import { computeDistanceSegmentTarget } from './distance';
import { computeNonPaceSegmentTarget } from './jumps';

export const SPRINT_BENCHMARK_FIELDS = [
  { key: 'acc10m', label: '10m 加速秒數 (s，限電計/240fps)', type: 'number', step: '0.01', placeholder: '如 1.85' },
  { key: 'fly30m', label: '30m 飛躍區秒數 (s)', type: 'number', step: '0.01', placeholder: '如 3.25' },
  { key: 'pb100', label: '100m 參考成績 (s)', type: 'text', placeholder: '如 11.45' },
  { key: 'pb200', label: '200m 參考成績 (s)', type: 'text', placeholder: '如 23.20' },
  { key: 'pb400', label: '400m 參考成績 (s)', type: 'text', placeholder: '如 52.50' },
  { key: 'rmSquat', label: '深蹲 1RM (kg)', type: 'number', step: '2.5', placeholder: '預留 1RM 基準' },
  { key: 'rmClean', label: '上搏 1RM (kg)', type: 'number', step: '2.5', placeholder: '預留 1RM 基準' },
];

export const SPRINT_ZONES = [
  { id: 'acceleration', label: '加速期 (0–30m)', minPct: 0.95, maxPct: 1.0, stopVlPct: 3.0, restMin: '3–5 min' },
  { id: 'max_v', label: '極速期 (30–60m / Fly)', minPct: 0.95, maxPct: 1.0, stopVlPct: 3.0, restMin: '5–8 min' },
  { id: 'speed_endurance', label: '速度耐力 (80–150m)', minPct: 0.92, maxPct: 0.98, stopVlPct: 5.0, restMin: '6–10 min' },
  { id: 'special_endurance_1', label: '專項耐力 I (150–300m)', minPct: 0.9, maxPct: 0.95, stopVlPct: 5.0, restMin: '8–12 min' },
  { id: 'special_endurance_2', label: '專項耐力 II (300–600m)', minPct: 0.85, maxPct: 0.92, stopVlPct: 6.0, restMin: '10–15 min' },
  { id: 'intensive_tempo', label: '高強度節奏跑 (Tempo)', minPct: 0.75, maxPct: 0.89, stopVlPct: 8.0, restMin: '2–4 min' },
];

const NON_PACE = new Set(['RM', 'PLYO', 'CIRCUIT', 'TECH']);

/**
 * 短跑三維能力輪廓分析（MSS、30m 加速指數 AI_30、200/100 與 400/200 速耐比 SER）
 * 結合隊內同性別／同年齡 Z 分數與 SER (1.90–2.05) 基準分型
 */
export function calcSprintProfile({
  fly30Sec,
  t30Sec,
  t100Sec,
  t200Sec,
  t400Sec,
  timingSource = 'FAT',
  peerStats = null,
} = {}) {
  const flyConv = fly30Sec > 0
    ? convertToFat({ rawSec: fly30Sec, distanceM: 30, startType: 'FLY', timingSource })
    : null;
  const t30Conv = t30Sec > 0
    ? convertToFat({ rawSec: t30Sec, distanceM: 30, startType: 'STATIC', timingSource })
    : null;

  const effFly = flyConv?.valid ? flyConv.fatSec : null;
  const eff30 = t30Conv?.valid ? t30Conv.fatSec : null;

  const mss = effFly ? Number((30 / effFly).toFixed(3)) : null;
  const ai30 = effFly && eff30 ? Number((effFly / eff30).toFixed(3)) : null;
  const ser200_100 = t200Sec > 0 && t100Sec > 0 ? Number((t200Sec / t100Sec).toFixed(3)) : null;
  const ser400_200 = t400Sec > 0 && t200Sec > 0 ? Number((t400Sec / t200Sec).toFixed(3)) : null;

  const zMss =
    mss != null && peerStats?.mssSd > 0 ? Number(((mss - peerStats.mssMean) / peerStats.mssSd).toFixed(2)) : null;
  const zAi30 =
    ai30 != null && peerStats?.ai30Sd > 0 ? Number(((ai30 - peerStats.ai30Mean) / peerStats.ai30Sd).toFixed(2)) : null;

  let profileCode = 'balanced';
  let profileLabel = '均衡型短跑';
  let cue = '加速、極速與速耐比例均衡，依賽季週期推進專項能力。';

  if (ser200_100 != null && ser200_100 < 1.97) {
    profileCode = 'speed_endurance';
    profileLabel = '速耐維持優勢型';
    cue = 'SER < 1.97 顯示後段速耐佳，若 100m 瓶頸明顯應強化極速飛躍跑與最大爆發。';
  } else if (ser200_100 != null && ser200_100 > 2.05) {
    profileCode = 'pure_speed';
    profileLabel = '純速／前段爆發型';
    cue = 'SER > 2.05 顯示後段掉速較快，200/400m 需補強化學速耐與步頻維持。';
  } else if (zMss != null && zAi30 != null) {
    if (zMss - zAi30 >= 0.5) {
      profileCode = 'max_velocity';
      profileLabel = '極速優勢型';
      cue = '中後段極速相對突出，建議加強 0–20m 水平推蹬與起跑加速力學。';
    } else if (zAi30 - zMss >= 0.5) {
      profileCode = 'acceleration';
      profileLabel = '起跑加速優勢型';
      cue = '前段起跑啟動快，建議加入 Wicket 節奏跑與 30m 飛躍跑提升直立極速。';
    }
  }

  const warnings = [flyConv?.warning, t30Conv?.warning].filter(Boolean);

  return {
    mss,
    ai30,
    ser200_100,
    ser400_200,
    zMss,
    zAi30,
    profileCode,
    profileLabel,
    cue,
    warnings,
  };
}

/**
 * 依個人 PB 與目標百分比反推區間目標秒數：T_target = T_PB / I_pct
 */
export function calcSprintTargetTime(pbSec, intensityPct) {
  const pb = Number(pbSec);
  const rawPct = Number(intensityPct);
  const pct = rawPct > 1 ? rawPct / 100 : rawPct;
  if (!Number.isFinite(pb) || pb <= 0 || !Number.isFinite(pct) || pct <= 0 || pct > 1.05) {
    return null;
  }
  return Number((pb / pct).toFixed(2));
}

/**
 * 青少年 400m 前 200m 配速鎖定：200m PB 之 93.0%–94.5%
 */
export function calc400mFirst200Target(pb200Sec) {
  const pb = Number(pb200Sec);
  if (!Number.isFinite(pb) || pb <= 0) return null;
  return {
    fastSec: calcSprintTargetTime(pb, 0.945),
    conservativeSec: calcSprintTargetTime(pb, 0.93),
    rangeLabel: `${calcSprintTargetTime(pb, 0.945).toFixed(2)}–${calcSprintTargetTime(pb, 0.93).toFixed(2)}s`,
    note: '青少年 400m 前 200m 建議鎖定 200m PB 之 93.0%–94.5%，避免前段超速導致最後 100m 嚴重酸化。',
  };
}

/**
 * 課中趟間速度衰退 (VL_rep) 停課判定引擎
 * - 加速／極速：VL_rep >= 3.0% 紅燈停課；速耐：> 5.0% 紅燈停課
 * - 手計 <= 30m 雙重確認：連 2 趟 >= 3.5%，或組間 CMJ 跌 >= 10–12%（速耐 >= 14–16%）
 */
export function evaluateRepVelocityLoss({
  bestSec,
  repSec,
  prevRepSec = null,
  zoneType = 'max_v',
  timingSource = 'FAT',
  distanceM = 30,
  interSetCmjDropPct = null,
} = {}) {
  const best = Number(bestSec);
  const rep = Number(repSec);
  if (!Number.isFinite(best) || !Number.isFinite(rep) || best <= 0 || rep <= 0) {
    return { vlPct: 0, status: 'invalid', shouldStop: false, reason: '秒數輸入無效。' };
  }

  const vlPct = Number(((1 - best / rep) * 100).toFixed(2));
  const prevVlPct =
    Number.isFinite(Number(prevRepSec)) && Number(prevRepSec) > 0
      ? Number(((1 - best / Number(prevRepSec)) * 100).toFixed(2))
      : null;

  const isSpeedEndurance =
    zoneType === 'speed_endurance' ||
    zoneType === 'special_endurance_1' ||
    zoneType === 'special_endurance_2';
  const isHandShort = String(timingSource).toUpperCase() === 'HAND_RAW' && Number(distanceM) <= 30;
  const cmjDrop = Number.isFinite(Number(interSetCmjDropPct)) ? Math.abs(Number(interSetCmjDropPct)) : null;

  if (isHandShort) {
    const cmjStopGate = isSpeedEndurance ? 14 : 10;
    const twoConsecutiveHigh = vlPct >= 3.5 && prevVlPct != null && prevVlPct >= 3.5;
    const cmjConfirmed = cmjDrop != null && cmjDrop >= cmjStopGate;

    if (twoConsecutiveHigh || cmjConfirmed) {
      return {
        vlPct,
        prevVlPct,
        status: 'red',
        shouldStop: true,
        dualConfirmMode: true,
        reason: twoConsecutiveHigh
          ? `手計 ≤30m 連續兩趟速度衰退 ≥3.5%（${prevVlPct}% → ${vlPct}%），達停課紅線。`
          : `組間 CMJ 下降 ${cmjDrop}%（門檻 ≥${cmjStopGate}%），雙重確認神經肌肉疲勞，立即停止主課表。`,
      };
    }

    if (vlPct >= 3.5) {
      return {
        vlPct,
        prevVlPct,
        status: 'amber',
        shouldStop: false,
        dualConfirmMode: true,
        reason: `手計 ≤30m 單趟衰退 ${vlPct}%，因碼錶誤差請再測 1 趟（連 2 趟 ≥3.5%）或以 CMJ 跌 ≥${cmjStopGate}% 雙重確認。`,
      };
    }

    return { vlPct, prevVlPct, status: 'green', shouldStop: false, dualConfirmMode: true, reason: '速度維持良好。' };
  }

  const stopThreshold = isSpeedEndurance ? 5.0 : 3.0;
  const shouldStop = isSpeedEndurance ? vlPct > stopThreshold : vlPct >= stopThreshold;
  const warnThreshold = isSpeedEndurance ? 3.5 : 2.0;

  if (shouldStop) {
    return {
      vlPct,
      status: 'red',
      shouldStop: true,
      dualConfirmMode: false,
      reason: `趟間速度衰退 ${vlPct}% 已達${isSpeedEndurance ? '速耐 (>5.0%)' : '加速／極速 (≥3.0%)'}停課紅線，為維持神經品質與防傷請即刻停課。`,
    };
  }
  if (vlPct >= warnThreshold) {
    return {
      vlPct,
      status: 'amber',
      shouldStop: false,
      dualConfirmMode: false,
      reason: `速度開始下滑（${vlPct}%），建議延長組休 1–2 分鐘並觀察下一趟。`,
    };
  }
  return { vlPct, status: 'green', shouldStop: false, dualConfirmMode: false, reason: '速度輸出穩定。' };
}

export function computeSprintSegmentTarget(metrics, segment, athlete = null) {
  if (NON_PACE.has(segment?.mode)) {
    return computeNonPaceSegmentTarget(metrics, segment, athlete);
  }
  const base = computeDistanceSegmentTarget(metrics, segment, athlete);
  return toSprintView(base, segment);
}

/**
 * #5：短跑選手看「單趟秒數＋速度（m/s）」，不看每公里配速或 400m 分段。
 * 套用在 ≤ 600 m 的距離型區段；超過 300m 時另附每 100m 秒數。
 */
export function toSprintView(rx, segment = {}) {
  if (!rx || rx.pending || rx.sprintView || !(Number(rx.vLo) > 0)) return rx;
  const isShortDist = segment.unitType === 'dist' && Number(segment.unitVal) > 0 && Number(segment.unitVal) <= 600;
  if (!isShortDist) return rx;
  const lo = Number(rx.vLo).toFixed(2);
  const hi = Number(rx.vHi).toFixed(2);
  return {
    ...rx,
    sprintView: true,
    speedMsText: [
      lo === hi ? `${hi} m/s` : `${lo}–${hi} m/s`,
      Number(segment.unitVal) > 300 ? `每 100m ${(100 / rx.vHi).toFixed(1)}–${(100 / rx.vLo).toFixed(1)} 秒` : '',
    ].filter(Boolean).join('｜'),
  };
}

export const sprintDiscipline = {
  id: 'sprint',
  label: '短跑',
  primaryVolumeUnit: 'm',
  requiresDistanceTargets: false,
  benchmarkFields: SPRINT_BENCHMARK_FIELDS,
  computeSegmentTarget: computeSprintSegmentTarget,
  calcSprintProfile,
  calcSprintTargetTime,
  calc400mFirst200Target,
  evaluateRepVelocityLoss,
};
