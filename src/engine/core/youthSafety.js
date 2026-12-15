/**
 * 青少年生長發育安全保護、五大局部紅旗覆寫與 Hooper 主客觀背離矩陣 (v4.0 非醫療合規版)
 * 核心原則：骨骼／生長階段局部不適紅旗擁有最高覆寫權，凌駕於 0–100 準備度總分
 */
import { NON_MEDICAL_NOTICE } from '../../constants/legalTexts';

export const MEDICAL_DISCLAIMER = NON_MEDICAL_NOTICE;

export const LOCAL_REDFLAG_DOMAINS = [
  { id: 'achilles', label: '跟腱局部感受 (Achilles)', tissue: 'tendon' },
  { id: 'tibia', label: '小腿前側局部骨痛提醒', tissue: 'bone' },
  { id: 'patellar', label: '膝前肌腱局部感受 (Patellar)', tissue: 'tendon' },
  { id: 'growthPlate', label: '膝下或腳跟生長階段局部不適提醒', tissue: 'growth_plate' },
  { id: 'hamstring', label: '大腿後側肌群緊繃提醒 (Hamstring)', tissue: 'muscle' },
];

/**
 * 季度生長速率 GV (cm/year)
 * 男 >= 7.2 cm/yr、女 >= 6.5 cm/yr 觸發高速生長期保護（跳躍上限 × 0.75）
 */
// v4.2 試驗版（C3）：身高量測誤差約 ±0.5 cm，間隔太短時 GV 幾乎都是誤差，至少需 90 天
export const GV_MIN_DAYS = 90;
// Moore (2015) 成熟偏移預測的估計標準誤約 0.5 年
export const MATURITY_OFFSET_SEE_YEARS = 0.5;

export function calcGrowthVelocity({ prevHeightCm, currHeightCm, daysBetween, sex = 'male' } = {}) {
  const prev = Number(prevHeightCm);
  const curr = Number(currHeightCm);
  const days = Number(daysBetween);
  if (!Number.isFinite(prev) || !Number.isFinite(curr) || !Number.isFinite(days) || days < GV_MIN_DAYS) {
    return {
      valid: false,
      gvCmPerYr: null,
      isHighGrowth: false,
      plyoCapMultiplier: 1.0,
      reason: Number.isFinite(days) && days > 0 ? `兩次量測間隔 ${days} 天，需 ≥ ${GV_MIN_DAYS} 天才計算生長速率` : null,
    };
  }

  const gv = ((curr - prev) / days) * 365.25;
  const threshold = String(sex).toLowerCase() === 'female' ? 6.5 : 7.2;
  const isHighGrowth = gv >= threshold;

  return {
    valid: true,
    gvCmPerYr: Number(gv.toFixed(2)),
    threshold,
    isHighGrowth,
    plyoCapMultiplier: isHighGrowth ? 0.75 : 1.0,
    warning: isHighGrowth
      ? `季度生長速率達 ${gv.toFixed(1)} cm/年（≥${threshold} cm/年高速生長期），跳躍與增強式負荷上限自動調降至 0.75×。`
      : null,
  };
}

/**
 * Moore (2015) 青少年成熟偏移 (Maturity Offset, MO) 估算
 * -1.0 <= MO <= +1.0 判定為 Circa-PHV 高峰生長期，自動將跳躍上限 × 0.75
 */
export function calcMooreMaturityOffset({ ageYears, heightCm, sittingHeightCm = null, sex = 'male' } = {}) {
  const age = Number(ageYears);
  const h = Number(heightCm);
  if (!Number.isFinite(age) || age < 8 || age > 20 || !Number.isFinite(h) || h < 110) {
    return { valid: false, maturityOffset: null, stage: 'circa', isCircaPhv: false, plyoCapMultiplier: 1.0 };
  }

  const isFemale = String(sex).toLowerCase() === 'female';
  let mo;
  if (!isFemale && Number(sittingHeightCm) > 50) {
    mo = -8.128741 + 0.0070346 * (age * Number(sittingHeightCm));
  } else if (!isFemale) {
    mo = -7.999994 + 0.0036124 * (age * h);
  } else {
    mo = -7.709133 + 0.0042232 * (age * h);
  }

  const rounded = Number(mo.toFixed(2));
  const see = MATURITY_OFFSET_SEE_YEARS;
  const moLow = Number((rounded - see).toFixed(2));
  const moHigh = Number((rounded + see).toFixed(2));
  let stage = 'circa';
  let stageLabel = 'Circa-PHV（生長高峰期）';
  if (rounded < -1.0) {
    stage = 'pre';
    stageLabel = 'Pre-PHV（高峰前期）';
  } else if (rounded > 1.0) {
    stage = 'post';
    stageLabel = 'Post-PHV（高峰後期）';
  }
  // 誤差區間與 -1 ~ +1 年重疊時，採保守處理：視為「可能處於生長高峰期」
  const possiblyCirca = stage !== 'circa' && moLow <= 1.0 && moHigh >= -1.0;
  if (possiblyCirca) stageLabel += '・誤差區間涵蓋高峰期，保守處理';

  const isCircaPhv = stage === 'circa' || possiblyCirca;
  const sign = (v) => `${v >= 0 ? '+' : ''}${v}`;
  return {
    valid: true,
    maturityOffset: rounded,
    moLow,
    moHigh,
    intervalLabel: `${sign(rounded)} ± ${see} 年`,
    stage,
    stageLabel,
    possiblyCirca,
    isCircaPhv,
    plyoCapMultiplier: isCircaPhv ? 0.75 : 1.0,
    warning: isCircaPhv
      ? `成熟偏移 ${sign(rounded)} ± ${see} 年（${possiblyCirca ? '可能處於' : ''}生長高峰期），跳躍與高衝擊總量上限自動乘以 0.75。`
      : null,
  };
}

/**
 * 第一層（最高覆寫權）：五大局部紅旗篩檢
 * 骨骼零容忍法則（<5cm 單點骨痛、單腳輕跳痛、夜間痛、生長板紅燈）直接觸發 STOP_IMPACT_AND_REFER
 */
export function evaluateLocalRedFlags(redflags = {}) {
  const rf = redflags && typeof redflags === 'object' ? redflags : {};
  const hardTriggers = [];
  const yellowTriggers = [];

  if (rf.focalBoneTendernessLt5cm || rf.tibiaFocalPain) {
    hardTriggers.push('小腿前側局部骨痛提醒（<5 cm 單點局限壓痛，建議暫停衝擊訓練並安排專業評估）');
  }
  if (rf.singleLegHopPain) {
    hardTriggers.push('單腳輕跳測試出現局部明顯不適（建議暫停衝擊訓練並安排專業評估）');
  }
  if (rf.nightPain) {
    hardTriggers.push('出現夜間靜止局部疼痛或痛醒（建議暫停衝擊訓練並安排專業評估）');
  }
  if (rf.growthPlateRed || rf.osdSeverRed) {
    hardTriggers.push('膝下或腳跟生長階段局部不適提醒（影響跑步步態，建議暫停衝擊訓練並安排專業評估）');
  }
  if (rf.hamstringAcutePull) {
    hardTriggers.push('大腿後側急性拉扯感或無法無痛加速（建議暫停衝刺並安排專業評估）');
  }

  // 肌腱 24 小時法則（跟腱／跳躍膝隔晨僵硬或疼痛 > 3/10）
  if (Number(rf.achilles24hPain) >= 6 || Number(rf.patellar24hPain) >= 6) {
    hardTriggers.push('跟腱／髕腱隔日 24h 疼痛達 ≥6/10，須暫停高衝擊跳躍與衝刺');
  } else if (Number(rf.achilles24hPain) >= 4 || Number(rf.patellar24hPain) >= 4) {
    yellowTriggers.push('跟腱／髕腱隔日 24h 疼痛 4–5/10（超過 3/10 綠區），須調降增強式與衝刺量');
  }

  if (rf.diffuseShinSoreness) {
    yellowTriggers.push('脛骨大面積（>5 cm）瀰漫性痠脹（MTSS 初期），建議改為草地／軟面並減量 30%');
  }

  const hasHardOverride = hardTriggers.length > 0;
  const triageLevel = hasHardOverride ? 'red' : yellowTriggers.length > 0 ? 'yellow' : 'green';

  return {
    triageLevel,
    hasHardOverride,
    overrideAction: hasHardOverride
      ? 'STOP_IMPACT_AND_REFER'
      : yellowTriggers.length > 0
      ? 'REDUCE_IMPACT_LOAD'
      : 'CLEAR',
    hardTriggers,
    yellowTriggers,
    medicalDisclaimer: hasHardOverride ? MEDICAL_DISCLAIMER : null,
  };
}

/**
 * Hooper Index 睡眠方向反轉與主客觀背離矩陣 (BUG-P1-2 統一支援 1–5 與 1–7 尺規)
 * - 預設 1–5 分制（總分 4–20，>=14 高疲勞、<=9 低疲勞、>=11 輕度疲勞）
 * - 若顯式傳入 scaleMax = 7 或使用正向 sleepPos（7=極好, 1=極差，反轉為 8 - sleepPos）則採 1–7 分制向下相容
 */
export function calcHooperAndDivergence({
  sleepPos = null,
  sleepNeg = null,
  fatigue = 2,
  doms = 2,
  stress = 2,
  scaleMax = null,
  cmjDropPct = null,
  rjtDropPct = null,
  rjtMdcExceeded = false,
} = {}) {
  const maxRawInput = Math.max(
    Number(sleepPos) || 0,
    Number(sleepNeg) || 0,
    Number(fatigue) || 0,
    Number(doms) || 0,
    Number(stress) || 0
  );
  const resolvedScaleMax =
    scaleMax === 5 || scaleMax === 7
      ? scaleMax
      : sleepPos != null || maxRawInput > 5
        ? 7
        : 5;

  const clamp = (v) => Math.max(1, Math.min(resolvedScaleMax, Number(v) || 2));
  const resolvedSleepNeg =
    sleepPos != null && Number.isFinite(Number(sleepPos))
      ? clamp(resolvedScaleMax + 1 - Number(sleepPos))
      : clamp(sleepNeg ?? 2);
  const f = clamp(fatigue);
  const d = clamp(doms);
  const s = clamp(stress);
  const total = resolvedSleepNeg + f + d + s;

  const highThreshold = resolvedScaleMax === 5 ? 14 : 16;
  const lowThreshold = resolvedScaleMax === 5 ? 9 : 12;
  const mildThreshold = resolvedScaleMax === 5 ? 11 : 14;

  const hooperHigh = total >= highThreshold;
  const hooperLow = total <= lowThreshold;
  const cmjDrop = Number.isFinite(Number(cmjDropPct)) ? Number(cmjDropPct) : null;
  const rjtDrop = Number.isFinite(Number(rjtDropPct)) ? Number(rjtDropPct) : null;

  const objRed =
    (cmjDrop != null && cmjDrop > 5) ||
    (rjtDrop != null && rjtDrop > 8 && Boolean(rjtMdcExceeded));
  const objYellow = !objRed && cmjDrop != null && cmjDrop >= 3;
  const objGood = cmjDrop != null && cmjDrop < 3 && !objRed;

  let matrixCode = 'concordant_ready';
  let matrixLabel = '主客觀同步良好';
  let guidance = '身心與神經肌肉狀態一致，按原定課表執行。';

  if (hooperHigh && objRed) {
    matrixCode = 'concordant_fatigue';
    matrixLabel = '主客觀同步疲勞（紅燈）';
    guidance = '主觀疲勞與客觀跳躍衰退同步亮紅，建議改為低神經恢復日或主動恢復。';
  } else if (hooperLow && objRed) {
    matrixCode = 'masked_cns_fatigue';
    matrixLabel = '主客觀背離：潛在神經疲勞';
    guidance = '選手自覺狀態尚可，但 CMJ／10-5 RJT 出現真實神經衰退，強制切換至 Low-CNS 課表。';
  } else if (hooperHigh && objGood) {
    matrixCode = 'psych_or_sleep_stress';
    matrixLabel = '主客觀背離：睡眠／心理壓力主導';
    guidance = '爆發輸出維持正常但主觀壓力偏高，建議排查睡眠或課業壓力，縮短課時但保留短品質技術。';
  } else if (objYellow || total >= mildThreshold) {
    matrixCode = 'mild_fatigue';
    matrixLabel = '輕度疲勞警戒';
    guidance = '建議將主課表總量調降 20–30%，維持品質不硬撐。';
  }

  return {
    scaleMax: resolvedScaleMax,
    sleepNeg: resolvedSleepNeg,
    fatigue: f,
    doms: d,
    stress: s,
    total,
    matrixCode,
    matrixLabel,
    guidance,
    objRed,
    objYellow,
  };
}
