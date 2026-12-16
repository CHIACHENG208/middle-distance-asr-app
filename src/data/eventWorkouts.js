/**
 * 短跑、跳遠、跳高課表。依公開的訓練回顧與教練教育資料的劑量範圍編排，再調整到國中生可以開始的量；不是照抄任何一份課表。
 * ref 對應 EVENT_SOURCES，會顯示在課表詳情。
 */
import { addExercises, pick } from './exerciseLibrary';

export const EVENT_SOURCES = {
  haugen2019: { label: 'Haugen 等 2019（短跑訓練回顧）', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC6872694/' },
  grigg2012: { label: 'Grigg 2012（400m 訓練，美國教練協會）', url: 'https://www.ustfccca.org/assets/symposiums/2012/PDFs/Grigg-Ron-400-meter-training.pdf' },
  aaLongJump: { label: '澳洲田協：跳遠教練指引', url: 'https://coachathletics.com.au/coaching-education/coaching-long-jump' },
  aaHighJump: { label: '澳洲田協：跳高技術要點（Ritzdorf）', url: 'https://coachathletics.com.au/coaching-education/key-elements-of-the-high-jump-technique' },
  la84: { label: 'LA84 基金會：高中跳高訓練', url: 'https://www.bozemantrack.com/uploads/9/8/1/1/98115980/la84_high_jump.pdf' },
  jumpFreq: { label: '跳躍訓練每週 2 次與 3 次的比較（17–23 歲跳部選手）', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC12515833/' },
  lesinski2016: { label: 'Lesinski 等 2016（青少年選手阻力訓練）', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4941165' },
};

const run = (title, distanceM, reps, mode, lowPct, highPct, repRestSec, over = {}) => ({
  type: 'run', title, fatigueRule: 'reduce', runMode: 'standard', unit: 'dist', distanceM, durationSec: 60, steps: [], sets: 1, reps, repRestSec, setRestSec: 0,
  restAuto: false, intensityMode: mode, lowPct, highPct, fixedSec: '', compoundText: '', isNonMotorized: false, cue: '', ...over,
});
const moves = (...specs) => addExercises([], specs.map(pick));
const MIN = 60;

const W = [
  ['s01', '起跑加速 10–30m', ['sprint', 'jumps'], ['GPP', 'SPP', 'COMP'], 'haugen2019',
    [run('起跑 10m', 10, 3, 'PB_100m', 98, 100, 120), run('起跑 20m', 20, 3, 'PB_100m', 98, 100, 120), run('起跑 30m', 30, 3, 'PB_100m', 98, 100, 180)],
    '三點或蹲踞起跑，前幾步往後推', '動作變形就停'],
  ['s02', '上坡衝刺 8×5 秒', ['sprint', 'jumps'], ['GPP'], 'haugen2019', [run('上坡衝刺', 0, 8, 'MSS', 92, 97, 2 * MIN, { unit: 'time', durationSec: 5, hill: true })], '坡度不要太陡，保持推蹬角度', '坡太陡會變成爬坡'],
  ['s03', '飛躍跑 4×20m', ['sprint', 'jumps'], ['SPP', 'COMP'], 'haugen2019', [run('飛躍跑（前面 20m 加速）', 20, 4, 'MSS', 96, 100, 330, { fly: true })], '加速段放鬆，進到 20m 再全速', '休不夠就不是練極速'],
  ['s09', '飛躍跑入門 5×10m', ['sprint', 'jumps'], ['GPP', 'SPP'], 'haugen2019', [run('飛躍跑（前面 20m 加速）', 10, 5, 'MSS', 96, 100, 4 * MIN, { fly: true })], '20m 慢慢加速，最後 10m 最快', '起跑就用力，後面沒有速度'],
  ['s10', '賽前喚醒 4×30m＋80m', ['sprint', 'jumps'], ['COMP'], 'haugen2019', [run('起跑', 30, 4, 'PB_100m', 95, 97, 4 * MIN), run('放鬆快跑', 80, 1, 'PB_100m', 95, 95, 0)], '賽前 4 天左右，量少、完全恢復', '賽前還想補量'],
  ['s04', '短跑專項耐力 3×100m', ['sprint'], ['SPP', 'COMP'], 'haugen2019', [run('專項耐力', 100, 3, 'PB_100m', 95, 98, 10 * MIN)], '後段放鬆維持步頻', '一趟比一趟慢很多就停'],
  ['s05', '速度耐力 2 組 4×60m', ['sprint', 'jumps'], ['GPP', 'SPP'], 'haugen2019', [run('速度耐力', 60, 4, 'PB_100m', 90, 94, 2 * MIN, { sets: 2, setRestSec: 8 * MIN })], '每趟秒數接近', '第一趟不要衝太快'],
  ['s06', '節奏跑 10×100m', ['sprint', 'jumps'], ['GPP', 'SPP', 'COMP'], 'haugen2019', [run('節奏跑', 100, 10, 'PB_200m', 62, 68, MIN)], '草地或操場，跑姿優先', '這堂是恢復與體能，不是拚秒數'],
  ['s07', '節奏跑 6×200m', ['sprint'], ['GPP', 'SPP'], 'haugen2019', [run('節奏跑', 200, 6, 'PB_200m', 62, 68, 2 * MIN)], '全程輕鬆有節奏', '不要越跑越快'],
  ['s08', '起跑 ＋ 跳躍', ['sprint', 'jumps'], ['SPP'], 'haugen2019', [run('起跑加速', 30, 4, 'PB_100m', 98, 100, 3 * MIN), ...moves('broad-jump:3x5', 'bound:3x8', 'hurdle-hop:3x5')], '先跑再跳，跳前休 3–5 分鐘', '跳躍觸地變長就停'],
  ['s21', '200m 彎道專項 3×120m', ['sprint'], ['SPP', 'COMP'], 'haugen2019', [run('彎道進直道', 120, 3, 'PB_200m', 95, 98, 12 * MIN)], '彎道內傾，出彎放鬆加速', '不要在彎道硬撐步幅'],
  ['s22', '200m 速度耐力 3×150m', ['sprint'], ['SPP', 'COMP'], 'grigg2012', [run('速度耐力', 150, 3, 'PB_200m', 93, 96, 10 * MIN)], '前 60m 加速，中段放鬆', '休息不足會變成耐受課'],
  ['s41', '400m 專項耐力 3×250m', ['sprint'], ['SPP', 'COMP'], 'grigg2012', [run('專項耐力', 250, 3, 'PB_400m', 98, 102, 12 * MIN)], '用 400m 前 250m 的節奏', '不是三趟全力'],
  ['s42', '400m 強節奏 4×300m', ['sprint'], ['GPP', 'SPP'], 'grigg2012', [run('強節奏跑', 300, 4, 'PB_400m', 82, 86, 4 * MIN)], '每趟誤差 1 秒內', '第一趟最慢、最後一趟最快'],
  ['s43', '400m 分段模擬 2×(300m＋100m)', ['sprint'], ['SPP', 'COMP'], 'grigg2012',
    [run('分段模擬', 300, 1, 'PB_400m', 96, 100, 0, { runMode: 'compound', sets: 2, setRestSec: 15 * MIN, steps: [{ unit: 'dist', distanceM: 300, reps: 1, mode: 'PB_400m', lowPct: 94, highPct: 97, restSec: 60, kind: 'fast' }, { unit: 'dist', distanceM: 100, reps: 1, mode: 'PB_400m', lowPct: 94, highPct: 97, restSec: 0, kind: 'fast' }] })],
    '最後 100m 維持跑姿', '這堂很重，隔 2–3 天再排硬課'],
  ['s44', '400m 體能節奏 10×150m', ['sprint'], ['GPP'], 'grigg2012', [run('節奏跑', 150, 10, 'PB_200m', 66, 72, MIN)], '走回起點就是休息', '心跳太高就加長休息'],

  ['l01', '跳遠：助跑速度 ＋ 短助跑', ['jumps'], ['GPP'], 'aaLongJump', [run('加速跑', 30, 4, 'PB_100m', 95, 100, 3 * MIN), ...moves('lj-drill', 'lj-four:1x8', 'straight-bound')], '起跳腿快速扒地，軀幹直立', '不要為了跳遠而跨大最後一步'],
  ['l02', '跳遠：基礎跳躍與落地', ['jumps'], ['GPP'], 'aaLongJump', moves('a-skip', 'b-skip', 'lj-cont', 'lj-land', 'box-jump:3x5'), '先求姿勢與節奏', '落地聲音大代表緩衝不夠'],
  ['l03', '跳遠：6–8 步助跑', ['jumps'], ['SPP'], 'aaLongJump', [run('加速跑', 30, 3, 'PB_100m', 95, 100, 3 * MIN), ...moves('lj-drill:3x4', 'lj-short:1x8')], '倒數第二步低而快', '板前減速或小碎步'],
  ['l04', '跳遠：8–12 步助跑主課', ['jumps'], ['SPP'], 'aaLongJump', moves('lj-cont:3x6', 'lj-mid:1x6', 'lj-land:2x6'), '每次跳完走回，休 3–5 分鐘', '助跑速度掉了就結束'],
  ['l05', '跳遠：助跑速度與步點', ['jumps'], ['SPP', 'COMP'], 'aaLongJump', [run('飛躍跑（前面 20m 加速）', 20, 3, 'MSS', 95, 98, 330, { fly: true }), ...moves('lj-run:1x6')], '最後 10m 的速度最重要', '看板調步'],
  ['l06', '跳遠：全程助跑主課', ['jumps'], ['COMP'], 'aaLongJump', moves('a-skip:2x20', 'lj-run:1x3', 'lj-full:1x5'), '照比賽流程，每次完全恢復', '跳太多，品質下降'],

  ['h01', '跳高：弧線與剪式', ['jumps'], ['GPP'], 'la84', moves('hj-curve', 'hj-scissor:1x8', 'hj-back:1x8'), '身體往圓心傾，起跳往上', '太早轉身背向桿子'],
  ['h02', '跳高：起跳速度', ['jumps'], ['GPP', 'SPP'], 'aaHighJump', moves('hj-curve:1x5', 'hj-touch:1x8', 'single-hurdle:3x5', 'pogo:3x10'), '起跳短而快，膝蓋少彎', '蹲太深、觸地太久'],
  ['h03', '跳高：彎道速度', ['jumps'], ['GPP', 'SPP'], 'la84', [run('彎道跑', 50, 6, 'PB_100m', 88, 93, 3 * MIN), ...moves('hj-runby:1x6')], '彎道內傾，放鬆擺臂', '用力過度、步頻亂'],
  ['h04', '跳高：短助跑過桿', ['jumps'], ['SPP'], 'aaHighJump', moves('hj-curve:1x4', 'hj-back:1x6', 'hj-short:1x8'), '少量、高品質', '短助跑跳太多會讓起跳變慢'],
  ['h05', '跳高：全助跑過桿', ['jumps'], ['SPP', 'COMP'], 'aaHighJump', moves('hj-runby:1x4', 'hj-full:1x10'), '桿高低於最佳 15cm 開始，最多 15 次', '一週最多 2 堂過桿課'],
  ['h06', '跳高：賽前模擬', ['jumps'], ['COMP'], 'la84', moves('hj-runby:1x3', 'hj-full:1x6', 'a-skip:2x20'), '照比賽間隔升桿', '賽前一週內不做極限高度'],

  ['p01', '肌力 A：蹲 ＋ 腿後', ['sprint', 'jumps', 'distance'], ['GPP', 'SPP'], 'lesinski2016', moves('half-squat:3x8@67', 'nordic:3x5', 'calf-raise:3x10', 'row:3x8', 'plank', 'copenhagen'), '每組留 2–3 下餘力', '為了重量犧牲深度'],
  ['p02', '肌力 B：髖主導 ＋ 單腳', ['sprint', 'jumps', 'distance'], ['GPP', 'SPP'], 'lesinski2016', moves('trap-deadlift:3x6@67', 'split-squat:3x8', 'single-curl:3x6', 'single-bench:3x8', 'side-plank', 'deadbug'), '腰椎中立', '圓背拉起'],
  ['p03', '跳躍：入門 70 次觸地', ['sprint', 'jumps', 'distance'], ['GPP'], 'jumpFreq', moves('pogo:3x10', 'box-jump:3x5', 'broad-jump:3x5', 'skip-jump:2x5'), '每週最多 2 次', '做到痠才停'],
  ['p04', '跳躍：進階約 90 次觸地', ['sprint', 'jumps'], ['SPP'], 'jumpFreq', moves('single-pogo:2x10', 'hurdle-hop:4x6', 'bound:4x8', 'five-bound:3x5'), '每組休 2–3 分鐘', '觸地變長還繼續做'],
];

const CODE = (id) => `${id[0].toUpperCase()}${id.slice(1)}`;

/** 尚未判讀與反編譯的原始內容；由 features/workouts/builtinWorkouts.js 補上相容欄位 */
export const EVENT_WORKOUT_SPECS = W.map(([id, name, groupIds, phases, ref, blocks, cues, mistakes]) => ({
  id, code: CODE(id), name, groupIds, phases, cues, mistakes, ref,
  blocks: blocks.map((b, i) => ({ ...b, id: `${id}-b${i + 1}`, ...(b.items ? { items: b.items.map((it, j) => ({ ...it, id: `${id}-b${i + 1}-${j + 1}` })) } : {}) })),
}));
