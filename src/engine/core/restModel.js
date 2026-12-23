/** 趟休：依配速平順變化，不因為跨過分類界線就跳一倍。 */
// [相當於幾公尺的比賽配速, 休息是跑步時間的幾倍]
// 800、1500、3000、7000 取自 sessionRules 現有的 Haugen 2021 規則；400、600 是起始值
export const REST_ANCHORS = [[400, 7], [600, 3.5], [800, 2], [1500, 1], [3000, 1], [7000, 0.5]];
export const PACED_TYPES = new Set(['lactate_production', 'lactate_tolerance', 'vo2max']);
const SPRINT_TYPES = new Set(['acceleration', 'max_velocity']);
const clamp01 = (x) => Math.min(1, Math.max(0, x));

export function restMultiple(raceM) {
  const a = REST_ANCHORS;
  if (!(raceM > a[0][0])) return a[0][1];
  for (let i = 1; i < a.length; i += 1) {
    const [x1, y1] = a[i - 1];
    const [x2, y2] = a[i];
    if (raceM <= x2) return y1 + (y2 - y1) * (Math.log(raceM / x1) / Math.log(x2 / x1));
  }
  return a[a.length - 1][1];
}

/**
 * 比 800m 配速更快、又接近全力時休更久：佔該距離最佳 88% 起漸進，93% 完全改用原本的 5–11 倍。
 * 800m 以上的配速不套用；否則 5×1000m 會因為「接近該距離最佳」被算成休 11 分鐘。
 */
export function pacedRestSec({ workSec, raceM, rel }) {
  const base = restMultiple(raceM);
  const nearMax = Math.min(11, Math.max(5, 5 + (rel - 0.85) * 42));
  const w = clamp01((rel - 0.88) / 0.05) * clamp01((800 - raceM) / 200);
  return workSec * (base + (Math.max(base, nearMax) - base) * w);
}

/** 短衝刺沒跑到全速時縮短：96% 以上照原本，88% 降到四成，最少 2 分鐘（起始值） */
export const submaxFactor = (rel) => 0.4 + 0.6 * clamp01((rel - 0.88) / 0.08);
export const isSprintRest = (type) => SPRINT_TYPES.has(type);
