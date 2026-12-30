import { formatSeconds, isHiitMode, isInOutMode, runText, stepsOf } from '../../engine/core/runSteps';
import { computeMarkerGeometry } from '../../engine/core/markerAndInOut';
import { intensityUnit } from '../../engine/core/pbIntensity';
import { restTextOf } from '../../domain/workouts/workoutAdapter';
import { pctText } from '../../domain/workouts/workoutFormatter';
import { loadEffortText } from '../../engine/core/runLoad';
import { barTextOf, techUnit } from '../../domain/workouts/jumpSession';
import { moveText } from '../../domain/workouts/moves';
import { suppLine, suppText } from '../../domain/workouts/supp';
import { DOSE_UNIT, fixedLoadText } from '../../domain/workouts/strengthLoad';
import { isAsWritten } from '../../domain/workouts/legacyDose';


/** 跑步區塊的一行文字；其他類型回 null */
export function runLine(b) {
  if (b.type !== 'run') return null;
  if (isInOutMode(b) || isHiitMode(b)) {
    const step = stepsOf(b)[0] || b;
    const rest = restTextOf(b);
    return `${runText(b)} @ ${pctText(step)}${intensityUnit(b.intensityMode)}${rest ? ` (${rest})` : ''}`;
  }
  const stepped = b.runMode !== 'standard' && b.steps?.length;
  return `${runText(b)}${stepped ? '' : b.load ? `，${loadEffortText({ kind: 'fast', lowPct: Number(b.lowPct), highPct: Number(b.highPct), load: b.load })}` : ` @ ${pctText(b)}${intensityUnit(b.intensityMode)}`}${!stepped && (b.reps > 1 || b.sets > 1) ? `，休 ${formatSeconds(b.repRestSec)}` : ''}`;
}
export function itemLine(b, it) {
  if (isAsWritten(it)) return it.name;
  if (b.type === 'strength') return `${it.name} ${it.sets}×${it.pyramidText || `${it.repsValue}${DOSE_UNIT[it.measureMode] || ''}`}${fixedLoadText(it)}`;
  if (b.type === 'moves') return moveText(it);
  if (b.type === 'supp') return suppText(it);
  if (b.type === 'circuit') return b.mode === 'timed' ? it.name : `${it.name} ${it.sets}×${it.repsText}`;
  if (b.type === 'plyo') return `${it.name} ${it.sets}×${it.value}${it.unit === 'm' ? 'm' : '下'}`;
  const extra = [/^\d/.test(it.approachSteps || '') && !it.name.includes('步') ? `${it.approachSteps} 步` : '', barTextOf(it)].filter(Boolean).join('，');
  return `${it.name} ${it.sets}×${it.reps}${techUnit(it.unit)}${extra ? `（${extra}）` : ''}`;
}
const named = (b) => (b.items || []).filter((it) => String(it.name || '').trim());

/** 收合時看的摘要 */
export function blockLine(b) {
  const run = runLine(b);
  if (run) return run;
  if (b.type === 'supp') return suppLine(b.items) || '還沒填動作';
  const items = named(b);
  const markerHead = b.markerSetup?.enabled ? computeMarkerGeometry(b.markerSetup).headline : '';
  const itemPart = items.map((it) => itemLine(b, it)).join('、');
  if (markerHead && itemPart) return `${markerHead} · ${itemPart}`;
  if (markerHead) return markerHead;
  return itemPart || '還沒填動作';
}

/** 沒取名字時用內容當名字 */
export function autoNameOf(blocks = []) {
  const parts = blocks
    .map((b) => {
      if (b.type === 'run') return runText(b);
      if (b.type === 'supp') return named(b).length ? b.title : '';
      const itemNames = named(b).slice(0, 2).map((it) => it.name).join('、');
      if (b.markerSetup?.enabled) {
        const head = computeMarkerGeometry(b.markerSetup).headline;
        return itemNames ? `${head}＋${itemNames}` : head;
      }
      return itemNames;
    })
    .filter(Boolean);
  return parts.slice(0, 2).join('＋') + (parts.length > 2 ? '等' : '');
}
