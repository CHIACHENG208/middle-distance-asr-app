import { plainWording } from '../../data/workoutWording';
import { EXERCISE_MAP } from '../../data/exerciseLibrary';
/**
 * 內建 22 份跑步課表的正確分段。
 * 舊格式只存一段強度與文字說明，轉成積木時分鐘制會變成 400m、休息會變成預設 90 秒，
 * 選手端與判讀都會錯，所以在這裡逐份寫清楚。只在課表內容沒被改過時使用。
 */
const run = (over) => ({
  type: 'run', title: '主課', fatigueRule: 'reduce', runMode: 'standard', unit: 'dist', sets: 1, reps: 1,
  repRestSec: 0, setRestSec: 0, restAuto: false, fixedSec: '', compoundText: '', isNonMotorized: false, cue: '', ...over,
});
const steps = (list, over) => run({ runMode: 'compound', steps: list, ...over });
const m = (distanceM, mode, lowPct, highPct, over = {}) => ({ unit: 'dist', distanceM, reps: 1, mode, lowPct, highPct, restSec: 0, kind: 'fast', ...over });
const t = (durationSec, mode, lowPct, highPct, over = {}) => ({ unit: 'time', durationSec, reps: 1, mode, lowPct, highPct, restSec: 0, kind: 'fast', ...over });
const easy = (min, title = '輕鬆跑') => run({ title, unit: 'time', durationSec: min * 60, intensityMode: 'MAS', lowPct: 65, highPct: 72 });

export const LIBRARY_BLOCKS = {
  w01: [run({ unit: 'time', durationSec: 240, reps: 4, repRestSec: 180, intensityMode: 'MAS', lowPct: 90, highPct: 92 })],
  w02: [run({ unit: 'time', durationSec: 15, sets: 2, reps: 12, repRestSec: 15, setRestSec: 180, intensityMode: 'ASR', lowPct: 15, highPct: 25 })],
  w03: [run({ unit: 'time', durationSec: 30, sets: 2, reps: 10, repRestSec: 30, setRestSec: 180, intensityMode: 'ASR', lowPct: 5, highPct: 15 })],
  w04: [run({ distanceM: 800, reps: 5, repRestSec: 165, intensityMode: 'MAS', lowPct: 95, highPct: 100 })],
  w05: [run({ distanceM: 1000, reps: 6, repRestSec: 60, intensityMode: 'MAS', lowPct: 85, highPct: 89 })],
  w06: [run({ unit: 'time', durationSec: 1200, intensityMode: 'MAS', lowPct: 82, highPct: 86 })],
  w07: [{ ...easy(30), cue: '30–45 分鐘，依當天狀況調整' }],
  w08: [run({ distanceM: 40, reps: 4, repRestSec: 300, intensityMode: 'MSS', lowPct: 95, highPct: 100 })],
  w09: [run({ distanceM: 30, reps: 6, repRestSec: 150, intensityMode: 'MSS', lowPct: 88, highPct: 95 })],
  w10: [run({ unit: 'time', durationSec: 10, hill: true, reps: 8, repRestSec: 165, intensityMode: 'MSS', lowPct: 90, highPct: 98 })],
  w11: [run({ distanceM: 300, reps: 3, repRestSec: 420, intensityMode: 'RP800', lowPct: 100, highPct: 103 })],
  w12: [run({ distanceM: 400, reps: 5, repRestSec: 135, intensityMode: 'RP1500', lowPct: 100, highPct: 102 })],
  w13: [steps([m(200, 'RP800', 98, 102, { restSec: 30 }), m(200, 'RP800', 98, 102)], { sets: 3, setRestSec: 420 })],
  w14: [easy(25), steps([m(100, 'MSS', 85, 90, { reps: 6, restSec: 75, kind: 'strides' })], { title: '漸速跑' })],
  w15: [
    easy(20),
    steps([m(300, 'RP1500', 100, 102, { reps: 3, restSec: 120 }), m(200, 'RP800', 100, 100, { reps: 2, restSec: 180 })]),
  ],
  w16: [run({ unit: 'time', durationSec: 360, reps: 5, repRestSec: 60, intensityMode: 'MAS', lowPct: 82, highPct: 85, cue: '短版：20×400m，88–92% MAS，休 30 秒' })],
  w17: [
    steps([90, 60, 30, 15].map((sec, i) => t(sec, 'MAS', 95, 105, { reps: i === 0 ? 2 : 4, restSec: sec, restFloat: true }))),
  ],
  w18: [run({ distanceM: 1200, reps: 4, repRestSec: 180, intensityMode: 'MAS', lowPct: 93, highPct: 97 })],
  w19: [steps([m(200, 'RP1500', 100, 102), m(200, 'MAS', 80, 85, { kind: 'float' })], { sets: 6 })],
  w20: [
    steps([m(500, 'RP800', 100, 100, { restSec: 45 }), m(300, 'RP800', 100, 100)], { title: '800m 專項（1500m 選手改 800＋400m）', sets: 2, setRestSec: 420 }),
  ],
  w21: [
    run({ title: '加速跑', distanceM: 20, reps: 4, repRestSec: 150, intensityMode: 'MSS', lowPct: 95, highPct: 100 }),
    { type: 'plyo', title: '跨步跳', fatigueRule: 'skip_on_red', items: [{ id: 'w21-bound', name: '跨步跳（或跳深）', sets: 3, value: 6, unit: 'reps', wf: 2.5, restSec: 180, equip: '', cue: '觸地要短，膝蓋和腳踝穩住', footPattern: EXERCISE_MAP.get('bound')?.footPattern }] },
  ],
  w22: [
    easy(15),
    steps([m(100, 'MSS', 85, 90, { reps: 3, restSec: 75, kind: 'strides' })], { title: '漸速跑' }),
    run({ title: '專項節奏', distanceM: 150, reps: 2, repRestSec: 240, intensityMode: 'RP800', lowPct: 95, highPct: 100 }),
  ],
};

const signature = (w) =>
  JSON.stringify([
    w?.structure?.standardText || '',
    (w?.segments || []).map((s) => [s.mode, Number(s.lowPct), Number(s.highPct), s.unitType, Number(s.unitVal)]),
  ]);

/** 內容和內建版本一致才回傳，教練改過的課表不套用 */
export function libraryBlocksOf(workout, defaults) {
  const blocks = LIBRARY_BLOCKS[workout?.id];
  const original = blocks && defaults.find((w) => w.id === workout.id);
  // 出廠文字與白話版文字都算沒改過
  if (!original || ![original, plainWording(original)].some((w) => signature(w) === signature(workout))) return null;
  return blocks.map((b, i) => ({ ...b, id: `${workout.id}-b${i + 1}` }));
}
