/**
 * 用文獻寫出的典型課表驗算判讀：類型要對，自動建議的休息要落在文獻寫的範圍。
 * 來源：Haugen 2021 表 2（中長跑）、Haugen 2019 表 2 與文字（短跑）、Billat 2000（短間歇）。
 */
import { describe, expect, it } from 'vitest';
import { analyzeRunBlock } from '../core/sessionInsight';

const run = (distanceM, reps, mode, pct, over = {}) => ({
  type: 'run', runMode: 'standard', distanceM, reps, sets: 1, intensityMode: mode, lowPct: pct, highPct: pct, restAuto: true, ...over,
});
const M = 60;
const CASES = [
  ['8×1000m 半馬配速，休 1 分', run(1000, 8, 'MAS', 80), 'distance', 'threshold', [45, 60]],
  ['2×10 分 閾值，休 2–3 分', { ...run(0, 2, 'MAS', 80), unit: 'time', durationSec: 600 }, 'distance', 'threshold', [2 * M, 3 * M]],
  ['5×1000m 3000m 配速，休 2–3 分', run(1000, 5, 'PB_3000m', 100), 'distance', 'vo2max', [2 * M, 3 * M]],
  ['挪威 4×4 分 90–92% MAS', { ...run(0, 4, 'MAS', 91), unit: 'time', durationSec: 240 }, 'distance', 'vo2max', [2 * M, 3 * M]],
  ['2×(6×400m) 3000m 配速，休 30–60 秒、組休 2–3 分', run(400, 6, 'PB_3000m', 97, { sets: 2 }), 'distance', 'vo2max', [30, 90], [2 * M, 3 * M]],
  ['12×200m 800m 配速，休 1 分', run(200, 12, 'PB_800m', 100), 'distance', 'lactate_tolerance', [60, 75]],
  ['3×(4×400m) 1500m 配速，休 60–90 秒、組休 3–5 分', run(400, 4, 'PB_1500m', 100, { sets: 3 }), 'distance', 'lactate_tolerance', [60, 90], [3 * M, 5 * M]],
  ['6×300m 600m 配速，休 3–5 分', run(300, 6, 'PB_400m', 90), 'distance', 'lactate_production', [3 * M, 5 * M]],
  ['4×400m 近全力，休 7–15 分', run(400, 4, 'PB_400m', 97), 'distance', 'lactate_production', [7 * M, 15 * M]],
  ['短跑 20m 蹲踞起跑，休 2 分', run(20, 5, 'PB_100m', 100), 'sprint', 'acceleration', [2 * M, 2 * M]],
  ['短跑 10m 飛躍，休約 4 分', run(30, 4, 'MSS', 100), 'sprint', 'max_velocity', [4 * M, 15 * M]],
  ['短跑 3×100m，休約 10 分', run(100, 3, 'PB_100m', 97), 'sprint', 'sprint_endurance', [8 * M, 15 * M]],
  ['短跑 60–80m 90–95%，休 2–4 分、組休 8–15 分', run(80, 4, 'PB_100m', 92, { sets: 3 }), 'sprint', 'speed_endurance', [2 * M, 4 * M], [8 * M, 15 * M]],
  ['短跑 8×200m 節奏跑 65%，休 1–3 分', run(200, 8, 'PB_200m', 65), 'sprint', 'tempo', [1 * M, 3 * M]],
];

describe('以文獻典型課表驗算', () => {
  it.each(CASES)('%s', (_name, block, scheme, type, rest, setRest) => {
    const r = analyzeRunBlock(block, { scheme });
    expect(r.type).toBe(type);
    expect(r.restSec).toBeGreaterThanOrEqual(rest[0]);
    expect(r.restSec).toBeLessThanOrEqual(rest[1]);
    if (setRest) {
      expect(r.setRestSec).toBeGreaterThanOrEqual(setRest[0]);
      expect(r.setRestSec).toBeLessThanOrEqual(setRest[1]);
    }
  });
});
