/** 跑步動態：步頻、觸地時間、振幅、功率 */
import { fmtPaceKm } from '../physiology';

export function calcBiomechanics(bio, weightKg = 62, heightCm = 176, cpWatts = 340) {
  const paceSec = Number(bio.paceSecPerKm);
  const cadenceSpm = Number(bio.cadenceSpm);
  const gctMs = Number(bio.gctMs);
  const voCm = Number(bio.voCm);
  const leftPct = Math.max(40, Math.min(60, Number(bio.gctBalanceLeftPct) || 50));
  const rightPct = Number((100 - leftPct).toFixed(1));
  const powerW = Number(bio.powerW) || 0;

  const speedMs = paceSec > 0 ? 1000 / paceSec : 0;
  const stepFreq = cadenceSpm > 0 ? cadenceSpm / 60 : 0;
  const strideM = stepFreq > 0 ? speedMs / stepFreq : 0;
  const vrPct = strideM > 0 ? (voCm / (strideM * 100)) * 100 : 0;

  // Morin et al. (2005) 正弦波下肢彈簧剛度模型
  const tc = gctMs / 1000;
  const tStep = stepFreq > 0 ? 1 / stepFreq : 0;
  const tf = tStep - tc;
  const g = 9.81;
  const legLengthM = 0.53 * (heightCm / 100);

  let fMaxN = null;
  let kLegKnM = null;
  let kVertKnM = null;

  const underRoot = legLengthM * legLengthM - Math.pow((speedMs * tc) / 2, 2);
  if (tf > 0.005 && tc > 0.05 && underRoot > 0 && weightKg > 20) {
    fMaxN = weightKg * g * (Math.PI / 2) * (tf / tc + 1);
    const dyC = (fMaxN * tc * tc) / (weightKg * Math.PI * Math.PI) - (g * tc * tc) / 8;
    const dL = legLengthM - Math.sqrt(underRoot) + dyC;
    if (dL > 0 && dyC > 0) {
      kLegKnM = Number(((fMaxN / dL) / 1000).toFixed(2));
      kVertKnM = Number(((fMaxN / dyC) / 1000).toFixed(1));
      fMaxN = Math.round(fMaxN);
    }
  }

  const vrStatus = vrPct <= 0 ? 'green' : vrPct < 6.5 ? 'green' : vrPct <= 8.0 ? 'amber' : 'red';
  const vrLabel =
    vrPct <= 0
      ? '待量測'
      : vrPct < 6.5
        ? '高效率 (<6.5%)'
        : vrPct <= 8.0
          ? '良好 (6.5–8.0%)'
          : '偏高 (>8.5%)';

  const balDiff = Math.abs(leftPct - 50);
  const gctBalStatus = balDiff <= 0.5 ? 'green' : balDiff <= 1.2 ? 'amber' : 'red';
  const gctBalLabel = balDiff <= 0.5 ? '左右對稱' : balDiff <= 1.2 ? '輕微不對稱' : '明顯偏移注意';

  const gctStatus = gctMs <= 0 ? 'green' : gctMs <= 205 ? 'green' : gctMs <= 240 ? 'amber' : 'red';
  const cadenceStatus =
    cadenceSpm <= 0 ? 'green' : cadenceSpm >= 175 ? 'green' : cadenceSpm >= 168 ? 'amber' : 'red';

  const wPerKg = weightKg > 0 && powerW > 0 ? Number((powerW / weightKg).toFixed(2)) : 0;
  const pctCp = cpWatts > 0 && powerW > 0 ? Number(((powerW / cpWatts) * 100).toFixed(1)) : null;

  return {
    speedMs: Number(speedMs.toFixed(2)),
    paceFormatted: paceSec > 0 ? fmtPaceKm(speedMs) : '--',
    cadenceSpm,
    cadenceStatus,
    strideM: Number(strideM.toFixed(2)),
    gctMs,
    gctStatus,
    gctBalanceLeftPct: Number(leftPct.toFixed(1)),
    gctBalanceRightPct: rightPct,
    gctBalStatus,
    gctBalLabel,
    voCm,
    vrPct: Number(vrPct.toFixed(2)),
    vrStatus,
    vrLabel,
    tfMs: tf > 0 ? Math.round(tf * 1000) : 0,
    fMaxN,
    kLegKnM,
    kVertKnM,
    effectiveLss: bio.strydLssOverride ? Number(bio.strydLssOverride) : kLegKnM,
    lssSource: bio.strydLssOverride ? '感測器讀值' : 'Morin (2005) 模型',
    powerW,
    wPerKg,
    cpWatts,
    pctCp,
  };
}
