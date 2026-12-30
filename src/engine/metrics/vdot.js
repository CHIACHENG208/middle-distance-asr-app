/** VDOT 跑力和五個配速區間（Daniels、Gilbert） */
import { fmtPaceKm, fmtTime } from '../physiology';

export function calcVdot(distM, timeSec) {
  if (!(distM > 0) || !(timeSec > 0)) return 0;
  const tMin = timeSec / 60;
  const vMpm = distM / tMin;
  const vo2 = -4.6 + 0.182258 * vMpm + 0.000104 * vMpm * vMpm;
  const pct =
    0.8 +
    0.1894393 * Math.exp(-0.012778 * tMin) +
    0.2989558 * Math.exp(-0.1932605 * tMin);
  return vo2 / pct;
}

export function speedFromVo2Ms(vo2) {
  const a = 0.000104;
  const b = 0.182258;
  const c = -(4.6 + vo2);
  const disc = b * b - 4 * a * c;
  if (disc < 0) return 0;
  const vMpm = (-b + Math.sqrt(disc)) / (2 * a);
  return vMpm / 60;
}

export function calcVdotZones(vdot) {
  if (!(vdot > 0)) return null;
  const range = (lowFrac, highFrac) => {
    const vLo = speedFromVo2Ms(vdot * lowFrac);
    const vHi = speedFromVo2Ms(vdot * highFrac);
    return {
      fastKm: fmtPaceKm(vHi),
      slowKm: fmtPaceKm(vLo),
      paceText: `${fmtPaceKm(vHi).replace('/km', '')}–${fmtPaceKm(vLo)}`,
      split400: `${fmtTime(400 / vHi)}–${fmtTime(400 / vLo)}`,
      split200: `${fmtTime(200 / vHi)}–${fmtTime(200 / vLo)}`,
    };
  };

  const tZone = range(0.83, 0.88);
  return {
    vdot: Number(vdot.toFixed(1)),
    E: { label: 'E 輕鬆跑 (59–74%)', ...range(0.59, 0.74) },
    M: { label: 'M 馬拉松 (75–84%)', ...range(0.75, 0.84) },
    T: { label: 'T 乳酸閾值 (83–88%)', ...tZone },
    I: { label: 'I 最大攝氧 (95–100%)', ...range(0.95, 1.0) },
    R: { label: 'R 速度反覆 (105–110%)', ...range(1.05, 1.1) },
    tPaceText: tZone.paceText,
  };
}
