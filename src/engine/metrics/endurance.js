/** 有氧耐力：最大心率、心率區間、EF、心率飄移、坡度和天氣換算 */
import { fmtPaceKm, fmtTime } from '../physiology';

export function calcTanakaHrMax(age) {
  const a = Number(age);
  if (!Number.isFinite(a) || a <= 0) return 193;
  return Math.round(208 - 0.7 * a);
}

export function calcKarvonenZones(hrMax, rhr) {
  const hrr = Math.max(1, hrMax - rhr);
  const bpm = (pct) => Math.round(rhr + hrr * pct);
  return {
    hrMax,
    rhr,
    hrr,
    zones: [
      { id: 'Z1', name: '主動恢復 (Z1)', pctText: '< 59% HRR', low: rhr, high: bpm(0.59) },
      { id: 'Z2', name: '有氧耐力 (Z2)', pctText: '59–74% HRR', low: bpm(0.59), high: bpm(0.74) },
      { id: 'Z3', name: '節奏配速 (Z3)', pctText: '74–84% HRR', low: bpm(0.74), high: bpm(0.84) },
      { id: 'Z4', name: '乳酸閾值 (Z4)', pctText: '84–88% HRR', low: bpm(0.84), high: bpm(0.88) },
      { id: 'Z5', name: '無氧最大攝氧 (Z5)', pctText: '88–100% HRR', low: bpm(0.88), high: hrMax },
    ],
  };
}

export function calcEfAndDecoupling(half1PaceSec, half1Hr, half2PaceSec, half2Hr) {
  if (!(half1PaceSec > 0) || !(half1Hr > 0) || !(half2PaceSec > 0) || !(half2Hr > 0)) {
    return { ef1: 0, ef2: 0, overallEf: 0, paHrPct: 0, status: 'pending', label: '數據不足' };
  }
  const v1Mpm = 60000 / half1PaceSec;
  const v2Mpm = 60000 / half2PaceSec;
  const ef1 = v1Mpm / half1Hr;
  const ef2 = v2Mpm / half2Hr;
  const overallEf = (ef1 + ef2) / 2;
  const paHrPct = ((ef1 - ef2) / ef1) * 100;

  let status = 'green';
  let label = '有氧穩定 (<3.5%)';
  if (paHrPct > 5.0) {
    status = 'red';
    label = '後段解耦偏高 (>5.0%)';
  } else if (paHrPct >= 3.5) {
    status = 'amber';
    label = '臨界範圍 (3.5–5.0%)';
  }

  return {
    ef1: Number(ef1.toFixed(3)),
    ef2: Number(ef2.toFixed(3)),
    overallEf: Number(overallEf.toFixed(2)),
    paHrPct: Number(paHrPct.toFixed(2)),
    status,
    label,
  };
}

/**
 * Minetti et al. (2002) 五次多項式代謝耗能與 GAP 換算
 */
export function minettiEnergyCost(gradeDecimal) {
  const g = Math.max(-0.45, Math.min(0.45, gradeDecimal));
  return (
    155.4 * Math.pow(g, 5) -
    30.4 * Math.pow(g, 4) -
    43.3 * Math.pow(g, 3) +
    46.3 * Math.pow(g, 2) +
    19.5 * g +
    3.6
  );
}

export function calcMinettiGap(actualPaceSecPerKm, gradePct) {
  const clampedGrade = Math.max(-45, Math.min(45, Number(gradePct) || 0));
  if (!(actualPaceSecPerKm > 0)) {
    return {
      gradePct: clampedGrade,
      costJ: 3.6,
      costFactor: 1,
      gapSecPerKm: 0,
      gapFormatted: '--',
      actualFormatted: '--',
    };
  }
  const costJ = minettiEnergyCost(clampedGrade / 100);
  const costFactor = costJ / 3.6;
  const gapSecPerKm = actualPaceSecPerKm / costFactor;

  return {
    gradePct: clampedGrade,
    costJ: Number(costJ.toFixed(3)),
    costFactor: Number(costFactor.toFixed(3)),
    gapSecPerKm: Number(gapSecPerKm.toFixed(1)),
    gapFormatted: fmtPaceKm(1000 / gapSecPerKm),
    actualFormatted: fmtPaceKm(1000 / actualPaceSecPerKm),
  };
}

/**
 * Magnus-Tetens 露點溫度計算與台灣濕熱環境有氧配速修正
 */
export function calcDewPointAndHeatAdjust(tempC = 24, humidityPct = 70, basePaceSecPerKm = 240) {
  const T = Number(tempC) || 0;
  const RH = Math.max(5, Math.min(100, Number(humidityPct) || 50));
  const a = 17.27;
  const b = 237.7;
  const alpha = (a * T) / (b + T) + Math.log(RH / 100);
  const dewPointC = Number(((b * alpha) / (a - alpha)).toFixed(1));

  // 轉換為華氏溫濕指數 (Temp °F + DewPoint °F) 作為耐力配速折減實務基準
  const tempF = T * 1.8 + 32;
  const dewF = dewPointC * 1.8 + 32;
  const heatSum = tempF + dewF;

  let slowdownPct = 0;
  let status = 'green';
  let label = '無明顯熱壓力損耗';

  if (heatSum <= 105 && dewPointC < 16) {
    slowdownPct = 0;
    status = 'green';
    label = '涼爽理想條件（不需折減）';
  } else if (heatSum <= 120 || dewPointC < 18.5) {
    slowdownPct = 0.8;
    status = 'green';
    label = '輕微溫熱（有氧／閾值約降速 0.5–1%）';
  } else if (heatSum <= 135 || dewPointC < 21.5) {
    slowdownPct = 2.0;
    status = 'amber';
    label = '中度濕熱（閾值／長間歇建議降速 1.5–2.5%）';
  } else if (heatSum <= 150 || dewPointC < 24.5) {
    slowdownPct = 3.8;
    status = 'amber';
    label = '高度濕熱（長距離與閾值建議降速 3–4.5% 並強化補水）';
  } else {
    slowdownPct = 6.0;
    status = 'red';
    label = '極端濕熱警戒（建議降速 5–7% 或改室內／清晨執行）';
  }

  const adjustedSec = basePaceSecPerKm * (1 + slowdownPct / 100);

  return {
    tempC: T,
    humidityPct: RH,
    dewPointC,
    slowdownPct,
    status,
    label,
    basePaceFormatted: basePaceSecPerKm > 0 ? fmtPaceKm(1000 / basePaceSecPerKm) : '--',
    adjustedPaceFormatted: basePaceSecPerKm > 0 ? fmtPaceKm(1000 / adjustedSec) : '--',
    adjusted400Split: basePaceSecPerKm > 0 ? fmtTime((adjustedSec * 400) / 1000) : '--',
  };
}
