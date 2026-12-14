/**
 * 田徑技術訓練純函式計算引擎 (v3.2)
 * - 欄架：英吋↔公分精確換算、96%/94% 比賽速度欄間距 O(1) 查詢（98% 預留防呆）
 * - 跳高：4/6/8/10 步弧線丈量（Radius / Out / Back / 起跳中線偏移）與邊界保護
 * - 跳遠／三級跳：18 步逐一步長展開、第 14 步 MARK、倒數 4 步 COACHES CHECK、
 *                 Fly 10m 潛力級距反查、與既定 MSS 串接及身高腿長步態推估
 */
import {
  HIGH_JUMP_APPROACH_DATA,
  HURDLE_HEIGHTS,
  HURDLE_SPACING_METERS,
  JUMP_FLY10_SPEED_TABLE,
  LONG_JUMP_APPROACH_MODELS,
} from '../data/technicalConversionTables';

export function convertInchesToCm(inches) {
  const n = Number(inches);
  if (!Number.isFinite(n) || n <= 0) return null;
  return Number((n * 2.54).toFixed(1));
}

export function convertCmToInches(cm) {
  const n = Number(cm);
  if (!Number.isFinite(n) || n <= 0) return null;
  return Number((n / 2.54).toFixed(2));
}

export function getHurdleHeightByLevel(level) {
  return HURDLE_HEIGHTS.find((h) => h.level === Number(level)) || HURDLE_HEIGHTS[0];
}

/**
 * 查詢依比賽速度與步幅模式換算之練習欄間距（單位：公尺）
 */
export function lookupHurdleSpacing({ speedPct = 96, stridePattern = 15, practiceSteps = 13 } = {}) {
  const speedKey = Number(speedPct);
  const table = HURDLE_SPACING_METERS[speedKey];
  if (table === null) {
    return {
      available: false,
      pendingData: true,
      speedPct: speedKey,
      stridePattern: Number(stridePattern),
      practiceSteps: Number(practiceSteps),
      meters: null,
      note: `${speedKey}% 比賽速度欄間距表尚待補齊（原檔僅為空白底圖），目前提供 96% 與 94% 精確查表。`,
    };
  }
  if (!table) {
    return {
      available: false,
      pendingData: false,
      speedPct: speedKey,
      stridePattern: Number(stridePattern),
      practiceSteps: Number(practiceSteps),
      meters: null,
      note: '不支援此比賽速度百分比。',
    };
  }

  const patternRow = table[Number(stridePattern)];
  if (!patternRow) {
    return {
      available: false,
      pendingData: false,
      speedPct: speedKey,
      stridePattern: Number(stridePattern),
      practiceSteps: Number(practiceSteps),
      meters: null,
      note: '目標步幅模式需介於 13–17 步。',
    };
  }

  const stepVal = patternRow[Number(practiceSteps)];
  if (stepVal == null) {
    return {
      available: false,
      pendingData: false,
      speedPct: speedKey,
      stridePattern: Number(stridePattern),
      practiceSteps: Number(practiceSteps),
      meters: null,
      note: `「${stridePattern} 步模式」之實際練習步數上限為 ${stridePattern} 步（不可大於目標步幅模式）。`,
    };
  }

  return {
    available: true,
    pendingData: false,
    speedPct: speedKey,
    stridePattern: Number(stridePattern),
    practiceSteps: Number(practiceSteps),
    meters: stepVal,
    fullRaceRefM: patternRow[Number(stridePattern)],
    note: `${speedKey}% 比賽速度・${stridePattern} 步模式以 ${practiceSteps} 步練習之欄間距為 ${stepVal.toFixed(2)} m。`,
  };
}

/**
 * 查詢跳高助跑丈量參數（支援 4/6/8/10 步與邊界防呆）
 */
export function getHighJumpApproach(steps = 8, targetHeight = 1.8, gender = 'men') {
  const stepKey = Number(steps);
  const stepTable = HIGH_JUMP_APPROACH_DATA.bySteps[stepKey];
  if (!stepTable) return null;

  const h = Number(targetHeight);
  const safeH = Number.isFinite(h) && h > 0 ? h : 1.75;
  const resolvedGender = gender === 'women' || gender === 'female' ? 'women' : 'men';
  const brackets = HIGH_JUMP_APPROACH_DATA.heightBrackets;

  let index = brackets.findIndex((b) => safeH >= b.min && safeH <= b.max);
  let clamped = false;
  let clampNote = null;

  if (index === -1) {
    clamped = true;
    if (safeH < brackets[0].min) {
      index = 0;
      clampNote = `目標高度 ${safeH.toFixed(2)}m 低於量表下限 1.56m，已自動套用最低級距（1.56–1.65m）基準供初階練習微調。`;
    } else {
      index = brackets.length - 1;
      clampNote = `目標高度 ${safeH.toFixed(2)}m 高於量表上限 2.35m，已自動套用最高級距（2.26–2.35m）。`;
    }
  }

  return {
    steps: stepKey,
    targetHeight: safeH,
    gender: resolvedGender,
    bracket: brackets[index].id,
    bracketIndex: index,
    isClamped: clamped,
    clampNote,
    takeoffOffset: HIGH_JUMP_APPROACH_DATA.takeoffMidlineOffset[resolvedGender],
    ...stepTable[index],
  };
}

/**
 * 展開跳遠 18 步逐一步長、累計距離、第 14 步 MARK 與倒數 4 步 COACHES CHECK
 */
export function getLongJumpApproachPlan(targetLjMeters = 6.2) {
  const target = Number(targetLjMeters);
  const safeTarget = Number.isFinite(target) && target > 0 ? target : 6.2;

  let model = LONG_JUMP_APPROACH_MODELS.find(
    (m) => safeTarget >= m.ljMin && safeTarget <= m.ljMax
  );
  const exactMatch = Boolean(model);

  if (!model) {
    model = LONG_JUMP_APPROACH_MODELS.reduce((prev, curr) => {
      const prevMid = (prev.ljMin + prev.ljMax) / 2;
      const currMid = (curr.ljMin + curr.ljMax) / 2;
      return Math.abs(currMid - safeTarget) < Math.abs(prevMid - safeTarget) ? curr : prev;
    });
  }

  let runningTotal = 0;
  const steps = model.strideLengths.map((len, idx) => {
    runningTotal = Number((runningTotal + len).toFixed(2));
    const stepNum = idx + 1;
    const zone =
      stepNum <= 5
        ? 'ZONE 1 (Acceleration)'
        : stepNum <= 10
          ? 'ZONE 2 (Floating Sprint)'
          : 'ZONE 3 (Take-Off Prep)';
    return {
      step: stepNum,
      strideLength: len,
      totalDistance: runningTotal,
      zone,
      isMark: stepNum === 14,
      isTakeOff: stepNum === 18,
    };
  });

  const markDistance = steps[13].totalDistance; // 第 14 步累計
  const fullDistance = steps[17].totalDistance; // 第 18 步總長
  const coachesCheckFromBoard = Number((fullDistance - markDistance).toFixed(2));
  const maxStride = Math.max(...model.strideLengths);

  const isInGap =
    !exactMatch &&
    ((safeTarget > 6.64 && safeTarget < 7.3) || (safeTarget > 7.59 && safeTarget < 7.75));
  const isBelowMin = safeTarget < 5.64;

  let matchNote = `精確命中 ${model.id}m 助跑模型（Group ${model.group}）。`;
  if (isBelowMin) {
    matchNote = `輸入 ${safeTarget.toFixed(2)}m 低於 18 步量表下限 5.64m，已對應最接近級距 ${model.id}m；青少年國中生建議實務上可改以 12–14 步縮短助跑練習。`;
  } else if (isInGap) {
    matchNote = `輸入 ${safeTarget.toFixed(2)}m 落在原始 18 步模型級距缺口（6.65–7.29m 或 7.60–7.74m），已自動匹配最接近級距 ${model.id}m。`;
  } else if (!exactMatch) {
    matchNote = `已自動匹配最接近之 18 步級距 ${model.id}m。`;
  }

  return {
    bracket: model.id,
    group: model.group,
    exactMatch,
    isInGap,
    isBelowMin,
    matchNote,
    ljMin: model.ljMin,
    ljMax: model.ljMax,
    tjRef: model.tjRef ?? Number((model.ljMin * 2.25).toFixed(2)),
    maxStride,
    fullDistance,
    markDistanceFromStart: markDistance,
    coachesCheckFromBoard,
    steps,
  };
}

/**
 * 透過 10 公尺飛躍跑秒數 (Fly 10) 反查跳遠／三級跳理論潛力級距
 */
export function getJumpTierByFly10(fly10Seconds) {
  const sec = Number(fly10Seconds);
  if (!Number.isFinite(sec) || sec <= 0) return null;
  const closest = JUMP_FLY10_SPEED_TABLE.reduce((prev, curr) =>
    Math.abs(curr.fly10 - sec) < Math.abs(prev.fly10 - sec) ? curr : prev
  );
  return {
    ...closest,
    inputFly10: Number(sec.toFixed(2)),
    inputVelocity: Number((10 / sec).toFixed(2)),
    isSlowerThanTable: sec > JUMP_FLY10_SPEED_TABLE[0].fly10,
    isFasterThanTable: sec < JUMP_FLY10_SPEED_TABLE[JUMP_FLY10_SPEED_TABLE.length - 1].fly10,
  };
}

/**
 * 串接本系統既有之 30m 飛躍跑 MSS (m/s)，換算等效 Fly 10 並推估跳遠／三級跳潛力
 */
export function getJumpPotentialFromMss(mssMs, actualLjMeters = null) {
  const mss = Number(mssMs);
  if (!Number.isFinite(mss) || mss <= 3) return null;
  const estFly10 = Number((10 / mss).toFixed(2));
  const tier = getJumpTierByFly10(estFly10);
  const actual = Number(actualLjMeters);
  const hasActual = Number.isFinite(actual) && actual > 0;
  const potentialMid = Number(((tier.ljMin + tier.ljMax) / 2).toFixed(2));
  const gapMeters = hasActual ? Number((potentialMid - actual).toFixed(2)) : null;

  return {
    mss: Number(mss.toFixed(2)),
    estFly10,
    tier,
    actualLjMeters: hasActual ? actual : null,
    potentialMid,
    gapMeters,
    diagnosticNote:
      gapMeters != null && gapMeters > 0.35
        ? `目前助跑極速具備 ${tier.ljMin.toFixed(2)}–${tier.ljMax.toFixed(2)}m 潛力，但實測遠度落後約 ${gapMeters.toFixed(2)}m，建議加強起跳板轉換與最後 4 步節奏。`
        : gapMeters != null && gapMeters < -0.15
          ? `實測遠度優於同速區間均值（起跳轉換技術極佳），可透過提升 30m 飛躍極速再突破瓶頸。`
          : `助跑速度與跳遠轉換表現相符。`,
  };
}

/**
 * 依身高推估腿長 L0 (≈ 52.7% 身高) 與極速步態參考模型（左下角試算區公式）
 */
export function estimateGaitFromAnthropometry({
  heightCm = 175,
  fly10Sec = 1.05,
  contactTimeSec = 0.095,
  airTimeSec = 0.12,
} = {}) {
  const hCm = Number(heightCm);
  const f10 = Number(fly10Sec);
  const tc = Number(contactTimeSec);
  const tf = Number(airTimeSec);
  if (!Number.isFinite(hCm) || hCm < 110 || !Number.isFinite(f10) || f10 <= 0.6) {
    return null;
  }

  const legLengthM = Number(((hCm / 100) * 0.527).toFixed(2));
  const maxVelocity = Number((10 / f10).toFixed(2));
  const stepCycle = Math.max(0.15, tc + tf);
  const maxStepFreq = Number((1 / stepCycle).toFixed(2));
  const maxStrideM = Number((maxVelocity / maxStepFreq).toFixed(2));
  const strideToLegRatio = Number((maxStrideM / legLengthM).toFixed(2));
  const contactDistM = Number((maxVelocity * tc).toFixed(2));
  const contactToLegRatio = Number((contactDistM / legLengthM).toFixed(2));

  return {
    heightCm: hCm,
    legLengthM,
    fly10Sec: f10,
    maxVelocity,
    contactTimeSec: tc,
    airTimeSec: tf,
    maxStepFreq,
    maxStrideM,
    strideToLegRatio,
    contactDistM,
    contactToLegRatio,
  };
}

/**
 * 產生場邊 LINE 丈量純文字（不含禁止字詞）
 */
export function formatTechnicalMarkForLine({ title, athleteName, lines = [] }) {
  return [
    `【明德田徑・技術訓練場邊丈量表】`,
    athleteName ? `選手：${athleteName}｜項目：${title}` : `項目：${title}`,
    '--------------------------------',
    ...lines.filter(Boolean),
  ].join('\n');
}
