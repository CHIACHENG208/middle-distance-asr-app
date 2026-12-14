/**
 * My Jump 240fps 爆發力與跳部專項生物力學純函式引擎 (v3.0)
 * 涵蓋：Samozino Cardano 垂直 F-V、DJ RSI/ODH、10/5 RJT、Bishop RSImod、Dalleau 剛性、
 * Bosco 連續跳功率、EUR、LSI/方向性不對稱，以及跳遠／三級跳／跳高轉換效率
 */
import { computeNoiseStats, validateMyJumpEquipment } from '../core/noiseGate';

export const GRAVITY = 9.81;

/** 基礎彈道：由騰空時間 (s) 換算跳高 (m) 與離地初速 (m/s) */
export function calcJumpHeightFromFlight(flightSec) {
  const tf = Number(flightSec);
  if (!Number.isFinite(tf) || tf <= 0) return null;
  return Number((1.22625 * tf * tf).toFixed(4));
}

export function calcTakeoffVelocity(flightSec) {
  const tf = Number(flightSec);
  if (!Number.isFinite(tf) || tf <= 0) return null;
  return Number(((GRAVITY * tf) / 2).toFixed(4));
}

/**
 * Samozino 垂直力-速曲線 (Cardano 封閉解析解)
 * 強制鎖定 Squat Jump (SJ)、驗證 240fps 硬地、禁止混測槓型、未滿 15 歲暫緩負重
 */
export function calcVerticalFV({
  bodyWeightKg,
  legLengthM,
  startHeightM,
  loads = [],
  age = 16,
  protocol = 'SJ',
  mixedBarTypes = false,
  equipment = { fps: 240, surface: 'hard', mode: 'manual_240' },
} = {}) {
  const equipCheck = validateMyJumpEquipment(equipment);
  if (!equipCheck.valid) {
    return { valid: false, blocked: true, reason: equipCheck.reasons[0], equipCheck };
  }
  if (String(protocol).toUpperCase() !== 'SJ') {
    return {
      valid: false,
      blocked: true,
      reason: '垂直力-速曲線強制鎖定 Squat Jump (SJ) 協議，禁用 CMJ 騰空時間模式。',
    };
  }
  if (mixedBarTypes) {
    return {
      valid: false,
      blocked: true,
      reason: '禁止混測直槓與六角槓，以免推蹬行程與重心位置不一致。',
    };
  }
  if (Number(age) < 15) {
    return {
      valid: false,
      blocked: true,
      deferredForAge: true,
      reason: '未滿 15 歲國中生暫緩負重垂直 F-V 測驗，請優先建立動作控制與無負重爆發。',
    };
  }

  const bw = Number(bodyWeightKg);
  const hpo = Number(legLengthM) - Number(startHeightM);
  if (!Number.isFinite(bw) || bw <= 0 || !Number.isFinite(hpo) || hpo <= 0.1) {
    return { valid: false, blocked: true, reason: '體重或推蹬行程 h_po 無效。' };
  }

  const points = (Array.isArray(loads) ? loads : [])
    .map((pt) => {
      const mExt = Number(pt.extMassKg) || 0;
      const h =
        Number(pt.jumpHeightM) > 0
          ? Number(pt.jumpHeightM)
          : calcJumpHeightFromFlight(pt.flightSec);
      if (!Number.isFinite(h) || h <= 0) return null;
      const fRel = ((bw + mExt) * GRAVITY * (h / hpo + 1)) / bw;
      const v = Math.sqrt((GRAVITY * h) / 2);
      return { extMassKg: mExt, h, fRel, v };
    })
    .filter(Boolean);

  if (points.length < 2) {
    return { valid: false, blocked: true, reason: '至少需提供 2 組有效負重點（高中生建議 0% 與 +40–50% BW 兩點法）。' };
  }

  // 線性回歸 F_rel = F0 + Sfv * v
  const n = points.length;
  const meanV = points.reduce((s, p) => s + p.v, 0) / n;
  const meanF = points.reduce((s, p) => s + p.fRel, 0) / n;
  const cov = points.reduce((s, p) => s + (p.v - meanV) * (p.fRel - meanF), 0);
  const varV = points.reduce((s, p) => s + (p.v - meanV) ** 2, 0);
  if (varV <= 1e-9) {
    return { valid: false, blocked: true, reason: '不同負重之起跳速度無差異，無法擬合 F-V 斜率。' };
  }

  const sfv = cov / varV; // 必須為負值 (Sfv = -F0 / V0 < 0)
  const f0 = meanF - sfv * meanV;
  if (sfv >= 0 || f0 <= 0) {
    return { valid: false, blocked: true, reason: 'F-V 斜率必須為負值（負重增加應使速度下降），請檢查輸入跳高。' };
  }
  const v0 = -f0 / sfv;
  const pMax = (f0 * v0) / 4;

  // Cardano 封閉解析解求最佳斜率 Sfv_opt
  const g = GRAVITY;
  const p = -(g ** 4) / (3 * pMax ** 2) - (4 * g) / hpo;
  const q = -(2 * g ** 6) / (27 * pMax ** 3) - (4 * g ** 3) / (3 * pMax * hpo) - (4 * pMax) / (hpo ** 2);
  const disc = Math.max(0, (q / 2) ** 2 + (p / 3) ** 3);
  const sfvOpt = -(
    Math.cbrt(-q / 2 + Math.sqrt(disc)) +
    Math.cbrt(-q / 2 - Math.sqrt(disc)) +
    (g * g) / (3 * pMax)
  );

  // 鎖定正負號：Sfv < 0、Sfv_opt < 0 => FV_%opt = (Sfv / Sfv_opt) * 100
  const fvPctOpt = (sfv / sfvOpt) * 100;
  let profile = 'balanced';
  let label = '力-速均衡（90–110%）';
  let status = 'green';
  if (fvPctOpt < 60) {
    profile = 'high_force_deficit';
    label = '嚴重力量不足（<60%）';
    status = 'red';
  } else if (fvPctOpt < 90) {
    profile = 'force_deficit';
    label = '力量不足（優先大重量肌力）';
    status = 'amber';
  } else if (fvPctOpt > 140) {
    profile = 'high_velocity_deficit';
    label = '嚴重速度不足（>140%）';
    status = 'red';
  } else if (fvPctOpt > 110) {
    profile = 'velocity_deficit';
    label = '速度不足（優先輕負重／高速爆發）';
    status = 'amber';
  }

  return {
    valid: true,
    blocked: false,
    hpo: Number(hpo.toFixed(3)),
    f0: Number(f0.toFixed(2)),
    v0: Number(v0.toFixed(3)),
    pMax: Number(pMax.toFixed(2)),
    sfv: Number(sfv.toFixed(3)),
    sfvOpt: Number(sfvOpt.toFixed(3)),
    fvPctOpt: Number(fvPctOpt.toFixed(1)),
    profile,
    label,
    status,
  };
}

/**
 * 下落跳 DJ RSI 與最佳下落高度 (ODH)
 * 限 GCT <= 0.250s；升箱後 RSI 下跌觸發離心超載紅燈並停止升箱
 */
export function calcDropJumpRsi(trials = []) {
  const sorted = [...(Array.isArray(trials) ? trials : [])]
    .map((t) => {
      const boxHeightCm = Number(t.boxHeightCm);
      const jh = Number(t.jumpHeightM) > 0 ? Number(t.jumpHeightM) : calcJumpHeightFromFlight(t.flightSec);
      const gct = Number(t.gctSec);
      const validGct = Number.isFinite(gct) && gct > 0 && gct <= 0.25;
      const rsi = validGct && Number.isFinite(jh) && jh > 0 ? Number((jh / gct).toFixed(3)) : null;
      return { boxHeightCm, jumpHeightM: jh, gctSec: gct, validGct, rsi };
    })
    .filter((t) => Number.isFinite(t.boxHeightCm))
    .sort((a, b) => a.boxHeightCm - b.boxHeightCm);

  let best = null;
  let eccentricOverloadAlert = false;
  let overloadAtCm = null;

  for (let i = 0; i < sorted.length; i += 1) {
    const cur = sorted[i];
    if (cur.rsi != null && (!best || cur.rsi > best.rsi)) {
      best = cur;
    }
    if (i > 0) {
      const prev = sorted[i - 1];
      if (prev.rsi != null && (cur.rsi == null || cur.rsi < prev.rsi)) {
        eccentricOverloadAlert = true;
        if (overloadAtCm == null) overloadAtCm = cur.boxHeightCm;
      }
    }
  }

  return {
    trials: sorted,
    odhCm: best ? best.boxHeightCm : null,
    bestRsi: best ? best.rsi : null,
    eccentricOverloadAlert,
    overloadAtCm,
    warning: eccentricOverloadAlert
      ? `升箱至 ${overloadAtCm} cm 後 RSI 下跌或觸地逾 0.250s，觸發離心超載紅燈，請停止繼續升箱。`
      : null,
  };
}

/**
 * 10/5 重複跳 (10/5 RJT) RSI
 * 捨棄第 0 跳、濾除 GCT > 0.250s，取前 5 高 RSI 平均（少於 5 跳回傳 null）；MDC95 = ±0.14 m/s
 */
export function calcRjt10_5(jumps = [], baselineRsi = null) {
  const list = Array.isArray(jumps) ? jumps : [];
  const afterDropZero = list.slice(1);
  const validRsis = afterDropZero
    .map((j) => {
      const jh = Number(j.jumpHeightM) > 0 ? Number(j.jumpHeightM) : calcJumpHeightFromFlight(j.flightSec);
      const gct = Number(j.gctSec);
      if (!Number.isFinite(jh) || jh <= 0 || !Number.isFinite(gct) || gct <= 0 || gct > 0.25) return null;
      return jh / gct;
    })
    .filter((v) => v != null)
    .sort((a, b) => b - a);

  if (validRsis.length < 5) {
    return {
      valid: false,
      rjtRsi: null,
      validCount: validRsis.length,
      mdc95: 0.14,
      isRealChange: false,
      warning: `合格快彈跳次數不足（僅 ${validRsis.length} 跳，需 ≥5 跳且 GCT ≤ 0.250s），無法計算 10/5 RJT。`,
    };
  }

  const top5 = validRsis.slice(0, 5);
  const rjtRsi = Number((top5.reduce((s, v) => s + v, 0) / 5).toFixed(3));
  const delta = Number.isFinite(Number(baselineRsi)) ? Number((rjtRsi - Number(baselineRsi)).toFixed(3)) : null;
  const pctChange =
    delta != null && Number(baselineRsi) > 0 ? Number(((delta / Number(baselineRsi)) * 100).toFixed(2)) : null;
  const isRealChange = delta != null ? Math.abs(delta) >= 0.14 : false;

  return {
    valid: true,
    rjtRsi,
    validCount: validRsis.length,
    top5: top5.map((v) => Number(v.toFixed(3))),
    mdc95: 0.14,
    delta,
    pctChange,
    isRealChange,
  };
}

/** Bishop (2022) My Jump Lab RSImod 校正：TTT_corr = 0.8947 * TTT_raw + 0.1507 */
export function calcRsiModBishop({ jumpHeightM, rawTttSec } = {}) {
  const jh = Number(jumpHeightM);
  const raw = Number(rawTttSec);
  if (!Number.isFinite(jh) || jh <= 0 || !Number.isFinite(raw) || raw <= 0) {
    return { valid: false, tttCorr: null, rsiMod: null };
  }
  const tttCorr = 0.8947 * raw + 0.1507;
  return {
    valid: true,
    tttCorr: Number(tttCorr.toFixed(4)),
    rsiMod: Number((jh / tttCorr).toFixed(3)),
  };
}

/** Dalleau 下肢跳躍剛性 K_leg (N/m) */
export function calcDalleauLegStiffness({ bodyWeightKg, flightSec, contactSec } = {}) {
  const m = Number(bodyWeightKg);
  const tf = Number(flightSec);
  const tc = Number(contactSec);
  if (!Number.isFinite(m) || m <= 0 || !Number.isFinite(tf) || tf <= 0 || !Number.isFinite(tc) || tc <= 0) {
    return null;
  }
  const denom = tc * tc * ((tf + tc) / Math.PI - tc / 4);
  if (denom <= 0) return null;
  return Number(((m * Math.PI * (tf + tc)) / denom).toFixed(1));
}

/** Bosco 連續跳平均功率 (W/kg) */
export function calcBoscoPower({ flightTimes = [], totalTestSec = 15 } = {}) {
  const valid = (Array.isArray(flightTimes) ? flightTimes : []).map(Number).filter((v) => Number.isFinite(v) && v > 0);
  const tTest = Number(totalTestSec);
  const n = valid.length;
  if (n === 0 || !Number.isFinite(tTest) || tTest <= 0) return null;
  const sumTf = valid.reduce((s, v) => s + v, 0);
  if (tTest <= sumTf) return null;
  return Number(((GRAVITY * GRAVITY * sumTf * tTest) / (4 * n * (tTest - sumTf))).toFixed(2));
}

/** EUR 離心利用比（僅輔助顯示，嚴禁單獨決定課表配量或亮紅燈） */
export function calcEur({ cmjHeightM, sjHeightM } = {}) {
  const cmj = Number(cmjHeightM);
  const sj = Number(sjHeightM);
  if (!Number.isFinite(cmj) || !Number.isFinite(sj) || cmj <= 0 || sj <= 0) return null;
  return {
    eur: Number((cmj / sj).toFixed(3)),
    displayOnly: true,
    canTriggerAlert: false,
    note: 'EUR 僅供參考顯示（易受雙變數比值漂移干擾），禁止單獨觸發紅燈或決定訓練配量。',
  };
}

/**
 * 下肢對稱率 (LSI) 與方向性不對稱 (Asym_dir)
 * 每腳強制 3 跳平均、Bishop 閘門 (|Asym_dir| > CV_intra%)、禁用單腳 GCT 紅燈
 */
export function calcLsiAndDirectionalAsym({
  tolTrials = [],
  swlTrials = [],
  metricType = 'height',
  isJumpsAthlete = true,
} = {}) {
  const tolStats = computeNoiseStats(tolTrials);
  const swlStats = computeNoiseStats(swlTrials);
  if (tolStats.n < 3 || swlStats.n < 3) {
    return {
      valid: false,
      lsiPct: null,
      asymDirPct: null,
      warning: '單腳對稱性檢測每腳強制要求 3 跳平均，避免單跳雜訊誤判。',
    };
  }

  const maxMean = Math.max(tolStats.mean, swlStats.mean);
  const minMean = Math.min(tolStats.mean, swlStats.mean);
  const lsiPct = Number(((minMean / maxMean) * 100).toFixed(1));
  const asymDirPct = Number((((tolStats.mean - swlStats.mean) / maxMean) * 100).toFixed(1));
  const cvIntraPct = Number(Math.max(tolStats.cvPct, swlStats.cvPct).toFixed(2));
  const exceedsBishopGate = Math.abs(asymDirPct) > cvIntraPct;

  const isGct = String(metricType).toLowerCase() === 'gct';
  let status = 'green';
  let note = '雙側對稱度於可接受區間內。';

  if (isGct) {
    note = '單腳 GCT 不對稱僅作輔助觀察，依實證規範禁用單腳 GCT 紅燈警示。';
  } else if (exceedsBishopGate) {
    if (Math.abs(asymDirPct) > 15) {
      status = 'red';
      note = `雙側方向性不對稱達 ${asymDirPct}%（超過 15% 且大於隊員內變異 CV ${cvIntraPct}%），需安排單邊肌力補強與動作檢查。`;
    } else if (isJumpsAthlete && asymDirPct < -10) {
      status = 'amber';
      note = `擺動腳反超起跳腳 ${Math.abs(asymDirPct)}%（<-10%），建議檢視起跳腳疲勞或結構不對稱。`;
    } else if (isJumpsAthlete && asymDirPct >= 5 && asymDirPct <= 10) {
      status = 'green';
      note = `起跳腳優勢 +${asymDirPct}%，屬跳部專項正常功能性不對稱（容許 +5% 至 +10%）。`;
    }
  }

  return {
    valid: true,
    lsiPct,
    asymDirPct,
    cvIntraPct,
    exceedsBishopGate,
    canTriggerRedAlert: !isGct,
    status,
    note,
  };
}

/** 跳遠專項轉換效率：V10 限 240fps；女子不套用男子回歸式 */
export function calcLongJumpEfficiency({
  distanceM,
  t11_1Sec,
  mss,
  sex = 'male',
  boardLossM = 0,
  fps = 240,
} = {}) {
  if (Number(fps) < 240) {
    return { valid: false, warning: '跳遠助跑最後 10m (V10) 強制要求 ≥240fps 高速攝影。' };
  }
  const d = Number(distanceM);
  const t10 = Number(t11_1Sec);
  if (!Number.isFinite(d) || d <= 0 || !Number.isFinite(t10) || t10 <= 0) {
    return { valid: false, warning: '距離或最後 10m 秒數無效。' };
  }

  const v10 = Number((10 / t10).toFixed(3));
  const eLj = Number((d / v10).toFixed(3));
  const uAppPct = Number(mss) > 0 ? Number(((v10 / Number(mss)) * 100).toFixed(1)) : null;
  const isMale = String(sex).toLowerCase() !== 'female';
  const predMaleM = isMale ? Number((1.067 * v10 - 3.184).toFixed(2)) : null;
  const tesLj = isMale && predMaleM > 0 ? Number((d / predMaleM).toFixed(3)) : null;
  const techRedFlag = tesLj != null && tesLj < 0.95;
  const boardLossAlert = Number(boardLossM) > 0.08;

  return {
    valid: true,
    v10,
    eLj,
    uAppPct,
    predMaleM,
    tesLj,
    techRedFlag,
    boardLossM: Number(boardLossM) || 0,
    boardLossAlert,
    note: !isMale
      ? '女子跳遠不套用男子線性回歸式，採轉換效率比 E_LJ 與助跑利用率 U_app 縱向追蹤。'
      : techRedFlag
      ? `TES_LJ = ${tesLj} (<0.95)，助跑速度未能有效轉換為遠度，起跳技術亮紅燈。`
      : '助跑速度與起跳轉換效率正常。',
  };
}

/** 三級跳三段比例與預測（35-30-35%，第二跳 < 28% 亮紅旗） */
export function calcTripleJumpEfficiency({ hopM, stepM, jumpM, v10 = null } = {}) {
  const hop = Number(hopM);
  const step = Number(stepM);
  const jump = Number(jumpM);
  const total = hop + step + jump;
  if (!Number.isFinite(total) || total <= 0) return { valid: false };

  const pHop = Number(((hop / total) * 100).toFixed(1));
  const pStep = Number(((step / total) * 100).toFixed(1));
  const pJump = Number(((jump / total) * 100).toFixed(1));
  const stepCollapseRedFlag = pStep < 28;
  const predM = Number(v10) >= 7.5 ? Number((1.822 * Number(v10) - 1.952).toFixed(2)) : null;

  return {
    valid: true,
    totalM: Number(total.toFixed(2)),
    pHop,
    pStep,
    pJump,
    stepCollapseRedFlag,
    predM,
    status: stepCollapseRedFlag ? 'red' : 'green',
    warning: stepCollapseRedFlag
      ? `第二跳 (Step) 僅佔 ${pStep}%（<28% 紅線），顯示單腳支撐剛性或起跳角度不足，易發生塌陷與膝踝過載。`
      : null,
  };
}

/** 跳高身高比與助跑增益（G_HJ,app <= 0% 亮制動失誤紅旗） */
export function calcHighJumpEfficiency({ barHeightM, bodyHeightM, cmjM, approachJumpM } = {}) {
  const bar = Number(barHeightM);
  const body = Number(bodyHeightM);
  const cmj = Number(cmjM);
  const app = Number(approachJumpM);

  const barToBodyPct = bar > 0 && body > 0 ? Number(((bar / body) * 100).toFixed(1)) : null;
  const approachGainPct =
    cmj > 0 && app > 0 ? Number((((app - cmj) / cmj) * 100).toFixed(1)) : null;
  const brakingRedFlag = approachGainPct != null && approachGainPct <= 0;

  return {
    valid: barToBodyPct != null || approachGainPct != null,
    barToBodyPct,
    approachGainPct,
    brakingRedFlag,
    status: brakingRedFlag ? 'red' : 'green',
    warning: brakingRedFlag
      ? `助跑跳躍增益 ${approachGainPct}%（≤0%），代表最後一步水平轉垂直制動失誤。`
      : null,
  };
}
