/**
 * 跑步區塊的分段模型。標準間歇是一段重複多趟；複合、變速、金字塔是一組裡有多段。
 * 每段：{ unit:'dist'|'time', distanceM, durationSec, reps, mode, lowPct, highPct, restSec, restFloat, kind }
 * kind：'fast' 快跑｜'float' 浮動慢跑｜'strides' 漸速跑。restFloat：段間是慢跑而不是站休。
 */
import { fatigueAdjustReps } from '../physiology';
import { loadKindOf, loadText } from './runLoad';
import {
  computeMarkerGeometry,
  formatHiitText,
  formatInOutRunText,
  summarizeInOutZones,
} from './markerAndInOut';

const num = (v, fallback = 0) => (v !== '' && v !== null && Number.isFinite(Number(v)) ? Number(v) : fallback);

export const isInOutMode = (block) => block?.type === 'run' && block.runMode === 'inout';
export const isHiitMode = (block) => block?.type === 'run' && block.runMode === 'hiit';

export const isStepped = (block) =>
  block?.type === 'run' &&
  block.runMode !== 'standard' &&
  block.runMode !== 'inout' &&
  block.runMode !== 'hiit' &&
  Array.isArray(block.steps) &&
  block.steps.length > 0;

/** 舊的複合課只有文字描述、沒有分段，無法判讀，也不能假裝是標準間歇 */
export const isTextOnlyCompound = (block) =>
  block?.type === 'run' &&
  Boolean(block.runMode) &&
  !['standard', 'inout', 'hiit'].includes(block.runMode) &&
  !isStepped(block);

export function setsOf(block) {
  return Math.max(1, num(block?.sets, 1));
}

/** 一組內的分段；標準間歇、HIIT、In-and-Out 也轉成同一種格式供強度判讀與負荷統計 */
export function stepsOf(block) {
  if (block?.type && block.type !== 'run') return [];
  if (isTextOnlyCompound(block)) return [];
  if (isInOutMode(block)) {
    const sum = summarizeInOutZones(block.zones);
    if (!sum.zones.length) return [];
    return [
      {
        unit: sum.isTime ? 'time' : 'dist',
        hill: Boolean(block.hill),
        load: null,
        fly: true,
        distanceM: sum.totalDistM,
        durationSec: sum.totalSec,
        sprint90DistM: sum.sprint90DistM,
        reps: Math.max(1, num(block.reps, 1)),
        mode: block.intensityMode || 'PB_100m',
        lowPct: sum.weightedLowPct,
        highPct: sum.weightedHighPct,
        restSec: num(block.repRestSec),
        restFloat: Boolean(block.restFloat),
        kind: 'fast',
      },
    ];
  }
  const markerGeo = block?.markerSetup?.enabled ? computeMarkerGeometry(block.markerSetup) : null;
  const raw = isStepped(block)
    ? block.steps
    : [
        {
          ...block,
          ...(markerGeo ? { unit: 'dist', distanceM: markerGeo.totalDistM } : {}),
          mode: block?.intensityMode,
          restSec: block?.repRestSec,
          kind: 'fast',
        },
      ];
  return raw
    .map((s) => ({
      unit: s.unit === 'time' ? 'time' : 'dist',
      hill: Boolean(block.hill || s.hill || s.load?.kind === 'hill'),
      load: loadKindOf(s.load) ? s.load : null,
      fly: Boolean(block.fly || s.fly), // Flying Run：距離只算加速後的全速段
      distanceM: num(s.distanceM),
      durationSec: num(s.durationSec),
      reps: Math.max(1, num(s.reps, 1)),
      mode: s.mode || block.intensityMode || 'MAS',
      // 上下限填反時自動對調
      lowPct: Math.min(num(s.lowPct), num(s.highPct) || num(s.lowPct)),
      highPct: Math.max(num(s.lowPct), num(s.highPct)),
      restSec: num(s.restSec),
      restFloat: Boolean(s.restFloat),
      kind: s.kind || 'fast',
    }))
    .filter((s) => (s.unit === 'time' ? s.durationSec > 0 : s.distanceM > 0));
}

export function formatSeconds(sec) {
  const s = Math.round(num(sec));
  if (s < 60) return `${s} 秒`;
  return s % 60 ? `${Math.floor(s / 60)} 分 ${s % 60} 秒` : `${s / 60} 分`;
}

export const stepSize = (s) => (s.unit === 'time' ? formatSeconds(s.durationSec) : `${s.distanceM}m`);

/** 一段的文字，例如「4×30 秒」「100m 浮動」；不含強度 */
export function stepText(s) {
  const size = `${s.reps > 1 ? `${s.reps}×` : ''}${stepSize(s)}`;
  if (s.load) return `${size} ${loadText(s.load)}`;
  if (s.hill) return `${size} 上坡`;
  return s.kind === 'float' ? `${size} 浮動` : s.kind === 'strides' ? `${size} 漸速` : size;
}

/** 末段是浮動慢跑、又沒有設組休：整組整組接著跑，中間不停 */
export function isContinuousSets(block) {
  const steps = stepsOf(block);
  return isStepped(block) && setsOf(block) > 1 && steps[steps.length - 1]?.kind === 'float' && !(num(block.setRestSec) > 0 && block.restAuto !== true);
}

/** 整個跑步區塊的文字，例如「3 組 ×（200m ＋ 200m）」「In-and-Out [...] × 3 × 2」「30m ON / 90s OFF × 3 × 2」 */
export function runText(block) {
  if (isTextOnlyCompound(block)) return block.compoundText || '複合課（尚未填分段）';
  if (isInOutMode(block)) return formatInOutRunText(block);
  if (isHiitMode(block)) return formatHiitText(block);
  const steps = stepsOf(block);
  const sets = setsOf(block);
  const markerGeo = block?.markerSetup?.enabled ? computeMarkerGeometry(block.markerSetup) : null;
  if (!isStepped(block)) {
    const base = steps.length ? `${sets > 1 ? `${sets}×` : ''}${stepText(steps[0])}` : '';
    return markerGeo ? `${base}（${markerGeo.headline}）` : base;
  }
  const inner = steps.map(stepText).join(' ＋ ');
  return sets > 1 ? `${sets} 組 ×（${inner}）` : inner;
}

/**
 * 預定量。段間連續的複合組，選手數的是「組」；其他數「趟」。
 * 只有一趟的連續跑回傳 null。
 */
export function plannedUnitsOf(block) {
  const steps = stepsOf(block).filter((s) => s.kind !== 'float');
  if (!steps.length) return null;
  const strides = steps.every((s) => s.kind === 'strides');
  const sets = setsOf(block);
  const reps = steps.reduce((sum, s) => sum + s.reps, 0);
  const linked = isStepped(block) && sets > 1 && stepsOf(block).some((s) => s.kind === 'float' || (s.restSec <= 45 && s.reps === 1));
  if (linked) return { count: sets, unit: '組', strides };
  return reps * sets > 1 ? { count: reps * sets, unit: '趟', strides } : null;
}

/** 疲勞日減量：多組減組、多趟減趟、金字塔拿掉最後一段、連續跑減時間或距離 */
export function reduceRunBlock(block) {
  const cut = (n) => fatigueAdjustReps(1, n).adjustedReps;
  if (isTextOnlyCompound(block)) return block;
  if (isStepped(block)) {
    if (setsOf(block) > 1) return { ...block, sets: fatigueAdjustReps(setsOf(block), 1).adjustedSets };
    if (block.steps.some((s) => num(s.reps, 1) > 1)) {
      return { ...block, steps: block.steps.map((s) => (num(s.reps, 1) > 1 ? { ...s, reps: cut(num(s.reps, 1)) } : s)) };
    }
    return block.steps.length > 1 ? { ...block, steps: block.steps.slice(0, -1) } : block;
  }
  const sets = setsOf(block);
  const reps = num(block.reps, 1);
  if (sets * reps > 1) {
    const next = fatigueAdjustReps(sets, reps);
    return { ...block, sets: next.adjustedSets, reps: next.adjustedReps };
  }
  if (block.unit === 'time') return { ...block, durationSec: Math.round((num(block.durationSec) * 0.75) / 30) * 30 };
  return num(block.distanceM) >= 2000 ? { ...block, distanceM: Math.round((num(block.distanceM) * 0.75) / 100) * 100 } : block;
}
