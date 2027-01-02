import { normalizeWorkoutToV2 } from './workoutAdapter';

const cache = new WeakMap(); // 課表改了會是新的物件，不會讀到舊的

function read(workout) {
  if (!cache.has(workout)) {
    const moves = (normalizeWorkoutToV2(workout)?.blocks || []).flatMap((b) => b.items || []).filter((x) => String(x?.name || '').trim());
    const text = [workout.name, workout.code, workout.structure?.standardText || (typeof workout.structure === 'string' ? workout.structure : ''), ...moves.map((x) => x.name)].join(' ').normalize('NFKC').toLowerCase();
    cache.set(workout, { moves, text });
  }
  return cache.get(workout);
}

/** 課表裡的每一個動作（有名稱的） */
export const workoutMoves = (workout) => read(workout).moves;

/** 找課表用的字：名稱、編號、組數結構、裡面的動作 */
export const workoutText = (workout) => read(workout).text;

/** 平常的說法和課表庫的寫法不同，一起找 */
const ALSO = { 平板: ['棒式'], 平板支撐: ['棒式'], 弓箭步: ['弓步'], 深蹲: ['半蹲', '全蹲'], 背蹲: ['全蹲', '半蹲'], 後蹲: ['全蹲'], 仰臥起坐: ['捲腹'], lsd: ['恢復跑'], 慢跑: ['恢復跑'], 長跑: ['連續節奏跑', '恢復跑'], 上坡: ['陡坡'], 坡道: ['陡坡'], 接力: ['接棒'], 抗力球: ['瑜伽球'], 速耐力: ['乳酸'] };

/** 打的字，加上課表庫用的說法 */
export const searchWords = (q) => [q, ...(ALSO[q] || [])];
