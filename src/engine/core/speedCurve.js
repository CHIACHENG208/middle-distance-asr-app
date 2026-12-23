/**
 * 距離—速度曲線：估計某個距離「全力跑」的平均速度。
 * 用途：把「200m 用 400m PB 的 95%」換成「約是 200m 最佳的幾 %」與「相當於幾公尺的比賽配速」。
 *
 * 1500m 以內的形狀取自男子世界紀錄的平均速度（以 400m 為 1）。1500m 以上世界紀錄太平，
 * 不像一般選手，改用每加倍距離慢約 7%（設計值）。只用比例，不用絕對值。
 * 選手有兩項以上 PB 時，改用自己的成績校正；沒有時只是估計，畫面要標「約」。
 */
import { PB_DISTANCES, resolvePbSpeed } from './pbIntensity';

const SHAPE = [
  [20, 0.74], [30, 0.855], [40, 0.925], [60, 1.018], [80, 1.085], [100, 1.123], [150, 1.124], [200, 1.121],
  [300, 1.048], [400, 1], [600, 0.886], [800, 0.853], [1000, 0.815], [1500, 0.783], [2000, 0.76],
  [3000, 0.731], [5000, 0.694], [10000, 0.648], [21097, 0.601], [42195, 0.561],
];
// 沒有成績時用來估計單趟時間，約等於 400m 62 秒
const DEFAULT_V400 = 6.4;
// 最高速度與 400m 平均速度的比（Flying Run，不含起跑加速）
export const MAX_VELOCITY_RATIO = 1.3;

function interpolateLog(points, d) {
  if (d <= points[0][0]) return points[0][1];
  for (let i = 1; i < points.length; i += 1) {
    const [x1, y1] = points[i - 1];
    const [x2, y2] = points[i];
    if (d <= x2) return y1 + (y2 - y1) * (Math.log(d / x1) / Math.log(x2 / x1));
  }
  return points[points.length - 1][1];
}

/** 回傳 { speedAt(d), knows(d), personal }；speedAt 單位 m/s */
export function buildSpeedCurve(athlete = null) {
  const anchors = athlete
    ? PB_DISTANCES.map((d) => [d, resolvePbSpeed(`PB_${d}m`, athlete).v]).filter(([, v]) => v > 0)
    : [];
  const scales = anchors.map(([d, v]) => [d, v / interpolateLog(SHAPE, d)]);
  const scaleAt = (d) => (scales.length ? interpolateLog(scales, d) : DEFAULT_V400);
  return {
    personal: anchors.length > 0,
    speedAt: (d) => interpolateLog(SHAPE, d) * scaleAt(d),
    // 該距離就有成績，或介於兩項成績之間，才足以拿來說「比他自己的最佳還快」
    knows: (d) => anchors.length > 0 && d >= anchors[0][0] && d <= anchors[anchors.length - 1][0],
  };
}

/** 這個速度相當於幾公尺的比賽配速（200m 以上才有意義） */
export function racePaceDistance(curve, speed) {
  if (speed >= curve.speedAt(200)) return 200;
  let lo = 200;
  let hi = 42195;
  if (speed <= curve.speedAt(hi)) return hi;
  for (let i = 0; i < 40; i += 1) {
    const mid = Math.sqrt(lo * hi);
    if (curve.speedAt(mid) > speed) lo = mid;
    else hi = mid;
  }
  return lo;
}
