/**
 * 計畫跑量的共用算法。選手課表底部、預覽頁、週統計都用這一份，才不會同一堂課寫出兩種公里數。
 * 用時間開的跑步：距離＝時間 × 這位選手目標速度的中間值。沒有速度就是不知道，不拿別的數字補。
 */
import { isStepped, stepsOf } from './runSteps';
import { loadSpeedFactor } from './runLoad';

/** 上坡比平地慢多少 */
export const HILL_SPEED_FACTOR = 0.72;

const middle = (seg) => ((seg?.vLo ?? NaN) + (seg?.vHi ?? NaN)) / 2;

/** 這一段實際的速度（公尺／秒）；不知道回傳 NaN。負重跑距離固定，速度只影響時間估計，沒成績先用 5 */
export function stepSpeed(step, seg) {
  const flat = middle(seg);
  if (step.load) return (flat > 0 ? flat : 5) * loadSpeedFactor(step.load);
  return flat * (step.hill ? HILL_SPEED_FACTOR : 1);
}

/** 跑一趟幾公尺 */
export const repMeters = (step, seg) => (step.unit === 'time' ? stepSpeed(step, seg) * step.durationSec : step.distanceM);

/** 多區塊、分段、分鐘制、負重的課逐段累計；單一標準間歇用課表庫原本的算法 */
export function countsByBlocks(workout) {
  const blocks = workout?.schemaVersion === 2 && workout.restPlanned ? workout.blocks || [] : [];
  const runs = blocks.filter((b) => b.type === 'run');
  if (!runs.length) return false;
  return runs.some((b) => stepsOf(b).some((s) => s.load)) || blocks.length !== 1 || isStepped(runs[0]) || runs[0].unit === 'time';
}

/**
 * 主課以外也會跑到的距離：組間慢跑、衝刺前的助跑。課表庫裡有寫的才算。
 * mas：有氧速度；reps：總趟數；float：變速跑浮動段 { speed, sec }
 */
export function extraMeters(workoutId, { mas, reps, float = null }) {
  const jog = (m) => ({ kind: 'jog', meters: m });
  switch (workoutId) {
    case 'w01': return jog(Math.max(0, reps - 1) * mas * 0.62 * 180); // 組休 3 分慢跑
    case 'w02': return jog(reps * mas * 0.45 * 15);
    case 'w03': return jog(reps * mas * 0.5 * 30);
    case 'w04':
    case 'w18': return jog(Math.max(0, reps - 1) * 200); // 組間慢跑 200m
    case 'w08':
    case 'w09': return { kind: 'runup', meters: reps * 25 };
    case 'w17': return jog(float ? float.speed * float.sec : NaN);
    default: return { kind: '', meters: 0 };
  }
}
