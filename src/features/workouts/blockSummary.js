import { formatSeconds, runText } from '../../engine/core/runSteps';
import { intensityUnit } from '../../engine/core/pbIntensity';
import { pctText } from './workoutFormatter';

const DOSE = { reps: '下', per_side: '下/邊', seconds: '秒' };

/** 跑步區塊的一行文字；其他類型回 null */
export function runLine(b) {
  if (b.type !== 'run') return null;
  const stepped = b.runMode !== 'standard' && b.steps?.length;
  return `${runText(b)}${stepped ? '' : ` @ ${pctText(b)}${intensityUnit(b.intensityMode)}`}${!stepped && (b.reps > 1 || b.sets > 1) ? `，休 ${formatSeconds(b.repRestSec)}` : ''}`;
}
export function itemLine(b, it) {
  if (b.type === 'strength') return `${it.name} ${it.sets}×${it.pyramidText || `${it.repsValue}${DOSE[it.measureMode] || ''}`}${it.loadMode === 'pct_1rm' && it.loadValue ? ` @${it.loadValue}%` : ''}`;
  if (b.type === 'circuit') return b.mode === 'timed' ? it.name : `${it.name} ${it.sets}×${it.repsText}`;
  if (b.type === 'plyo') return `${it.name} ${it.sets}×${it.value}${it.unit === 'm' ? 'm' : '下'}`;
  return `${it.name} ${it.sets}×${it.reps}${{ reps: '趟', h: '欄' }[it.unit] || it.unit}`;
}
const named = (b) => (b.items || []).filter((it) => String(it.name || '').trim());

/** 收合時看的摘要 */
export function blockLine(b) {
  const run = runLine(b);
  if (run) return run;
  const items = named(b);
  return items.length ? items.map((it) => itemLine(b, it)).join('、') : '還沒填動作';
}

/** 沒取名字時用內容當名字 */
export function autoNameOf(blocks = []) {
  const parts = blocks.map((b) => (b.type === 'run' ? runText(b) : named(b).slice(0, 2).map((it) => it.name).join('、'))).filter(Boolean);
  return parts.slice(0, 2).join('＋') + (parts.length > 2 ? '等' : '');
}
