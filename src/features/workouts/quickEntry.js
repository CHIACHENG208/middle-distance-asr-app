/** 一行文字快建跑步課表：支援 `5x600 3000配速`、`2x4x200 800配速`、`4x60 全速`、`200-400-600-400-200` 等 */
import { createEmptyBlock } from './workoutModel';

const PACE_MATCHERS = [
  { re: /3000\s*m?\s*配速|攝氧|vo2/i, mode: 'PB_3000m', low: 98, high: 102, group: 'distance', label: '3000m 配速' },
  { re: /1500\s*m?\s*配速/i, mode: 'PB_1500m', low: 98, high: 102, group: 'distance', label: '1500m 配速' },
  { re: /800\s*m?\s*配速/i, mode: 'PB_800m', low: 98, high: 102, group: 'distance', label: '800m 配速' },
  { re: /400\s*m?\s*配速/i, mode: 'PB_400m', low: 96, high: 100, group: 'sprint', label: '400m 配速' },
  { re: /200\s*m?\s*配速/i, mode: 'PB_200m', low: 95, high: 98, group: 'sprint', label: '200m 配速' },
  { re: /閾值|門檻|lt/i, mode: 'MAS', low: 85, high: 90, group: 'distance', label: '閾值' },
  { re: /輕鬆|恢復|慢跑|easy/i, mode: 'MAS', low: 68, high: 75, group: 'distance', label: '輕鬆跑' },
  { re: /節奏|tempo/i, mode: 'PB_200m', low: 65, high: 72, group: 'sprint', label: '節奏跑' },
  { re: /全速|全力|最高速|flying|衝刺/i, mode: 'MSS', low: 96, high: 100, group: 'sprint', label: '全速' },
];

function parseRestSec(raw) {
  const mMin = raw.match(/休\s*(\d+(?:\.\d+)?)\s*分/);
  if (mMin) return Math.round(Number(mMin[1]) * 60);
  const mSec = raw.match(/休\s*(\d+)\s*秒/);
  if (mSec) return Number(mSec[1]);
  return null;
}

function parsePercent(raw) {
  const mRange = raw.match(/(\d{2,3})\s*[-–~]\s*(\d{2,3})\s*%/);
  if (mRange) return { low: Number(mRange[1]), high: Number(mRange[2]) };
  const mSingle = raw.match(/(\d{2,3})\s*%/);
  if (mSingle) {
    const p = Number(mSingle[1]);
    return { low: p, high: p };
  }
  return null;
}

/**
 * 解析一行文字成跑步積木。無法辨識回傳 null。
 * @param {string} input
 */
export function parseQuickEntry(input) {
  const text = String(input || '').trim();
  if (!text) return null;

  const restSec = parseRestSec(text);
  const pct = parsePercent(text);
  const paceHit = PACE_MATCHERS.find((p) => p.re.test(text));
  const isFly = /flying|助跑/i.test(text);

  // 1. 金字塔／變距離格式：例如 200-400-600-400-200
  const ladder = text.match(/(\d{2,4}(?:\s*[-–]\s*\d{2,4}){2,})/);
  if (ladder) {
    const dists = ladder[1]
      .split(/[-–]/)
      .map((s) => Number(s.trim()))
      .filter((n) => n >= 20 && n <= 5000);
    if (dists.length >= 3) {
      const mode = paceHit?.mode || 'PB_1500m';
      const lowPct = pct?.low ?? paceHit?.low ?? 96;
      const highPct = pct?.high ?? paceHit?.high ?? 100;
      const base = createEmptyBlock('run');
      return {
        suggestedName: `${dists.join('-')}m ${paceHit?.label || '變距離'}`,
        groupIds: [paceHit?.group || 'distance'],
        block: {
          ...base,
          id: `blk-q-${Date.now().toString(36)}`,
          title: `${dists.join('-')}m`,
          runMode: 'compound',
          intensityMode: mode,
          lowPct,
          highPct,
          restAuto: restSec === null,
          repRestSec: restSec ?? 90,
          steps: dists.map((d) => ({
            unit: 'dist',
            distanceM: d,
            reps: 1,
            mode,
            lowPct,
            highPct,
            restSec: restSec ?? Math.round(d * 0.25),
            kind: 'fast',
          })),
        },
      };
    }
  }

  // 2. 多組格式：例如 2x4x200 或 2組 4x200
  let sets = 1;
  let reps = 0;
  let distanceM = 0;
  const mMulti = text.match(/(\d+)\s*(?:組\s*)?[x×*]\s*(\d+)\s*[x×*]\s*(\d+)\s*m?/i);
  const mSimple = !mMulti && text.match(/(\d+)\s*[x×*]\s*(\d+)\s*m?/i);
  if (mMulti) {
    sets = Math.max(1, Number(mMulti[1]));
    reps = Math.max(1, Number(mMulti[2]));
    distanceM = Number(mMulti[3]);
  } else if (mSimple) {
    reps = Math.max(1, Number(mSimple[1]));
    distanceM = Number(mSimple[2]);
  }

  if (!(reps > 0 && distanceM >= 10 && distanceM <= 10000)) return null;

  const inferSprint = distanceM <= 150;
  const mode = paceHit?.mode || (inferSprint ? 'PB_100m' : distanceM <= 400 ? 'PB_800m' : 'PB_3000m');
  const lowPct = pct?.low ?? paceHit?.low ?? (inferSprint ? 95 : 98);
  const highPct = pct?.high ?? paceHit?.high ?? (inferSprint ? 98 : 102);
  const group = paceHit?.group || (inferSprint ? 'sprint' : 'distance');

  const base = createEmptyBlock('run', { sprint: group === 'sprint' });
  const namePrefix = sets > 1 ? `${sets} 組 ${reps}×${distanceM}m` : `${reps}×${distanceM}m`;

  return {
    suggestedName: `${namePrefix}${paceHit ? ` ${paceHit.label}` : ''}`,
    groupIds: [group],
    block: {
      ...base,
      id: `blk-q-${Date.now().toString(36)}`,
      title: isFly ? `Flying ${distanceM}m` : namePrefix,
      distanceM,
      sets,
      reps,
      fly: isFly,
      intensityMode: mode,
      lowPct,
      highPct,
      restAuto: restSec === null,
      repRestSec: restSec ?? (inferSprint ? 180 : 90),
      setRestSec: sets > 1 ? (inferSprint ? 480 : 180) : 0,
    },
  };
}
