/**
 * 短跑、跳遠、跳高課表。依公開的訓練回顧與教練教育資料的劑量範圍編排，再調整到國中生可以開始的量；不是照抄任何一份課表。
 * ref 對應 EVENT_SOURCES，會顯示在課表詳情。
 */
import { addExercises, pick } from './exerciseLibrary';

export const EVENT_SOURCES = {
  haugen2019: { label: 'Haugen 2019 短跑訓練論文', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC6872694/' },
  haugen2021: { label: 'Haugen 2021 中長跑訓練論文', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8363530/' },
  grigg2012: { label: '美國教練協會 400m 訓練講義', url: 'https://www.ustfccca.org/assets/symposiums/2012/PDFs/Grigg-Ron-400-meter-training.pdf' },
  aaLongJump: { label: '澳洲田協跳遠教材', url: 'https://coachathletics.com.au/coaching-education/coaching-long-jump' },
  tripleGuide: { label: '三級跳教材（4 步、6 步助跑）', url: 'https://assets.sportstg.com/assets/console/customitem/attachments/TripleJump.pdf' },
  aaHighJump: { label: '澳洲田協跳高教材', url: 'https://coachathletics.com.au/coaching-education/key-elements-of-the-high-jump-technique' },
  la84: { label: 'LA84 高中跳高教材', url: 'https://www.bozemantrack.com/uploads/9/8/1/1/98115980/la84_high_jump.pdf' },
  nsaHighJump: { label: 'Bora 2012 跳高賽前訓練', url: 'https://lida.sport-iat.de/ta/Record/4041428?lng=en' },
  jaafJhs: { label: '日本田協國中社團指導手冊（跳高）', url: 'https://www.jaaf.or.jp/files/upload/202003/jhs-003-006.pdf' },
  aaYouthFlop: { label: '澳洲青少年背向跳指引', url: 'https://issuu.com/athleticscoach/docs/dec_3.3/s/38267' },
  schiffer2012: { label: 'Schiffer 2012 彈跳訓練與跳高', url: 'https://www.bisp-surf.de/Record/PU201304002967' },
  fujimori2023: { label: 'Fujimori 2023 跳高起跳的髖與膝', url: 'https://commons.nmu.edu/isbs/vol41/iss1/37' },
  jumpFreq: { label: '跳部選手每週跳 2 次和 3 次的比較', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC12515833/' },
  lesinski2016: { label: 'Lesinski 2016 青少年重訓論文', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4941165' },
};

export const run = (title, distanceM, reps, mode, lowPct, highPct, repRestSec, over = {}) => ({
  type: 'run', title, fatigueRule: 'reduce', runMode: 'standard', unit: 'dist', distanceM, durationSec: 60, steps: [], sets: 1, reps, repRestSec, setRestSec: 0,
  restAuto: false, intensityMode: mode, lowPct, highPct, fixedSec: '', compoundText: '', isNonMotorized: false, cue: '', ...over,
});
export const moves = (...specs) => addExercises([], specs.map(pick));
const MIN = 60;

const W = [
  ['s01', '起跑加速 10–30m', ['sprint', 'jumps'], ['GPP', 'SPP', 'COMP'], 'haugen2019',
    [run('起跑 10m', 10, 3, 'PB_100m', 98, 100, 120), run('起跑 20m', 20, 3, 'PB_100m', 98, 100, 120), run('起跑 30m', 30, 3, 'PB_100m', 98, 100, 180)],
    '三點或蹲踞起跑，前幾步用力往後推', '動作跑掉了還繼續跑'],
  ['s02', '上坡衝刺 8×5 秒', ['sprint', 'jumps'], ['GPP'], 'haugen2019', [run('上坡衝刺', 0, 8, 'MSS', 92, 97, 2 * MIN, { unit: 'time', durationSec: 5, hill: true })], '找緩坡，身體前傾用力推', '坡太陡，變成用爬的'],
  ['s03', 'Flying Run 4×20m', ['sprint', 'jumps'], ['SPP', 'COMP'], 'haugen2019', [run('Flying 20m（前面 20m 加速）', 20, 4, 'MSS', 96, 100, 330, { fly: true })], '前段放鬆加速，進到 20m 再全速', '休息不夠，後面幾趟跑不到最快'],
  ['s09', 'Flying Run 入門 5×10m', ['sprint', 'jumps'], ['GPP', 'SPP'], 'haugen2019', [run('Flying 10m（前面 20m 加速）', 10, 5, 'MSS', 96, 100, 4 * MIN, { fly: true })], '20m 慢慢加速，最後 10m 最快', '一起跑就用力，後面反而快不起來'],
  ['s10', '賽前輕快跑 4×30m＋80m', ['sprint', 'jumps'], ['COMP'], 'haugen2019', [run('起跑', 30, 4, 'PB_100m', 95, 97, 4 * MIN), run('放鬆快跑', 80, 1, 'PB_100m', 95, 95, 0)], '賽前 4 天左右做，每趟休息夠再跑', '怕練不夠，賽前又加量'],
  ['s04', '短跑專項耐力 3×100m', ['sprint'], ['SPP', 'COMP'], 'haugen2019', [run('專項耐力', 100, 3, 'PB_100m', 95, 98, 10 * MIN)], '後段放鬆，步頻不要掉', '一趟比一趟慢很多還繼續跑'],
  ['s05', '速度耐力 2 組 4×60m', ['sprint', 'jumps'], ['GPP', 'SPP'], 'haugen2019', [run('速度耐力', 60, 4, 'PB_100m', 90, 94, 2 * MIN, { sets: 2, setRestSec: 8 * MIN })], '每趟秒數差不多', '第一趟衝太快'],
  ['s06', '節奏跑 10×100m', ['sprint', 'jumps'], ['GPP', 'SPP', 'COMP'], 'haugen2019', [run('節奏跑', 100, 10, 'PB_200m', 62, 68, MIN)], '草地或操場都可以，輕鬆跑，注意跑姿', '跑成在拚秒數'],
  ['s07', '節奏跑 6×200m', ['sprint'], ['GPP', 'SPP'], 'haugen2019', [run('節奏跑', 200, 6, 'PB_200m', 62, 68, 2 * MIN)], '輕鬆跑，每趟速度一樣', '越跑越快'],
  ['s08', '起跑 ＋ 跳躍', ['sprint', 'jumps'], ['SPP'], 'haugen2019', [run('起跑加速', 30, 4, 'PB_100m', 98, 100, 3 * MIN), ...moves('broad-jump:3x5', 'bound:3x8', 'hurdle-hop:3x5')], '先跑再跳，跳之前休 3–5 分鐘', '腳黏在地上、彈不起來還繼續跳'],
  ['s21', '200m 彎道專項 3×120m', ['sprint'], ['SPP', 'COMP'], 'haugen2019', [run('彎道進直道', 120, 3, 'PB_200m', 95, 98, 12 * MIN)], '彎道身體往內傾，出彎放鬆加速', '在彎道硬跨大步'],
  ['s22', '200m 速度耐力 3×150m', ['sprint'], ['SPP', 'COMP'], 'grigg2012', [run('速度耐力', 150, 3, 'PB_200m', 93, 96, 10 * MIN)], '前 60m 加速，中段放鬆', '休息不夠，後面速度掉下來'],
  ['s41', '400m 專項耐力 3×250m', ['sprint'], ['SPP', 'COMP'], 'grigg2012', [run('專項耐力', 250, 3, 'PB_400m', 98, 102, 12 * MIN)], '照 400m 比賽前 250m 的節奏跑', '三趟都跑到全力'],
  ['s42', '400m 節奏跑 4×300m（較快）', ['sprint'], ['GPP', 'SPP'], 'grigg2012', [run('節奏跑（較快）', 300, 4, 'PB_400m', 82, 86, 4 * MIN)], '四趟秒數差在 1 秒內', '前面慢、最後一趟才衝'],
  ['s43', '400m 分段跑 2×(300m＋100m)', ['sprint'], ['SPP', 'COMP'], 'grigg2012',
    [run('分段跑', 300, 1, 'PB_400m', 96, 100, 0, { runMode: 'compound', sets: 2, setRestSec: 15 * MIN, steps: [{ unit: 'dist', distanceM: 300, reps: 1, mode: 'PB_400m', lowPct: 94, highPct: 97, restSec: 60, kind: 'fast' }, { unit: 'dist', distanceM: 100, reps: 1, mode: 'PB_400m', lowPct: 94, highPct: 97, restSec: 0, kind: 'fast' }] })],
    '最後 100m 不要亂掉。這堂很累，隔 2–3 天再排高強度課', '前面 300m 跑太快'],
  ['s44', '400m 節奏跑 10×150m', ['sprint'], ['GPP'], 'grigg2012', [run('節奏跑', 150, 10, 'PB_200m', 66, 72, MIN)], '走回起點當休息，喘不過來就多休一下', '越跑越快'],

  ['l01', '跳遠：助跑速度 ＋ 短助跑', ['jumps'], ['GPP'], 'aaLongJump', [run('加速跑', 30, 4, 'PB_100m', 95, 100, 3 * MIN), ...moves('lj-drill', 'lj-four:1x8', 'straight-bound')], '起跳腳快速往下扒，上半身挺直', '最後一步跨太大'],
  ['l02', '跳遠：基礎跳躍與落地', ['jumps'], ['GPP'], 'aaLongJump', moves('a-skip', 'b-skip', 'lj-cont', 'lj-land', 'box-jump:3x5'), '先把姿勢和節奏做對', '落地很大聲，代表膝蓋沒有緩衝'],
  ['l03', '跳遠：6–8 步助跑', ['jumps'], ['SPP'], 'aaLongJump', [run('加速跑', 30, 3, 'PB_100m', 95, 100, 3 * MIN), ...moves('lj-drill:3x4', 'lj-short:1x8')], '倒數第二步壓低、跑快', '到板前減速或踩小碎步'],
  ['l04', '跳遠：8–12 步助跑', ['jumps'], ['SPP'], 'aaLongJump', moves('lj-cont:3x6', 'lj-mid:1x6', 'lj-land:2x6'), '每次跳完走回，休 3–5 分鐘', '助跑變慢了還繼續跳'],
  ['l05', '跳遠：助跑速度與步點', ['jumps'], ['SPP', 'COMP'], 'aaLongJump', [run('Flying 20m（前面 20m 加速）', 20, 3, 'MSS', 95, 98, 330, { fly: true }), ...moves('lj-run:1x6')], '最後 10m 要最快', '低頭看板、臨時調步'],
  ['l06', '跳遠：全程助跑', ['jumps'], ['COMP'], 'aaLongJump', moves('a-skip:2x20', 'lj-run:1x3', 'lj-full:1x5'), '照比賽的流程跳，每次休息夠', '跳太多次，後面越跳越差'],

  ['t01', '三級跳：腳步與節奏', ['jumps'], ['GPP'], 'tripleGuide', moves('a-skip:2x20', 'tj-stand:1x6', 'tj-hopstep:1x6', 'tj-combo:1x6'), '三跳的節奏一樣，每一步都往前', '第一跳跳太高，第二跳就踩不出去'],
  ['t02', '三級跳：4 步到 6 步助跑', ['jumps'], ['SPP'], 'tripleGuide', moves('tj-hopstep:1x4', 'tj-four:1x5', 'tj-six:1x5'), '助跑輕鬆，先把三跳跳完整', '為了跑快，第二跳變成小碎步'],
  ['t03', '三級跳：全程助跑', ['jumps'], ['COMP'], 'tripleGuide', moves('a-skip:2x20', 'tj-run:1x4', 'tj-full:1x4'), '照比賽的流程跳，每次休息夠', '跳太多次，後面膝蓋撐不住'],

  ['h01', '跳高：弧線與剪式', ['jumps'], ['GPP'], 'la84', moves('hj-curve', 'hj-scissor:1x8', 'hj-back:1x8'), '身體往圓心傾，起跳往上跳', '太早轉身背對桿子'],
  ['h02', '跳高：起跳速度', ['jumps'], ['GPP', 'SPP'], 'aaHighJump', moves('hj-curve:1x5', 'hj-touch:1x8', 'single-hurdle:3x5', 'pogo:3x10'), '起跳要快，膝蓋不要彎太多', '蹲太深，腳在地上停太久'],
  ['h03', '跳高：彎道速度', ['jumps'], ['GPP', 'SPP'], 'la84', [run('彎道跑', 50, 6, 'PB_100m', 88, 93, 3 * MIN), ...moves('hj-runby:1x6')], '彎道身體往內傾，手臂放鬆擺', '太用力，步伐亂掉'],
  ['h04', '跳高：短助跑過桿', ['jumps'], ['SPP'], 'aaHighJump', moves('hj-curve:1x4', 'hj-back:1x6', 'hj-short:1x8'), '跳 8 次就好，每次都專心', '短助跑跳太多，起跳會變慢'],
  ['h05', '跳高：全助跑過桿', ['jumps'], ['SPP', 'COMP'], 'aaHighJump', moves('hj-runby:1x4', 'hj-full:1x10'), '桿子比最佳成績低 15cm 開始，最多跳 15 次；一週最多 2 堂', '一直升高度、一直失敗還硬跳'],
  ['h06', '跳高：照比賽流程', ['jumps'], ['COMP'], 'la84', moves('hj-runby:1x3', 'hj-full:1x6', 'a-skip:2x20'), '照比賽的順序升桿', '賽前一週還在挑戰最高高度'],
  ['h07', '跳高：助跑節奏與弧線', ['jumps'], ['GPP', 'SPP', 'COMP'], 'jaafJhs', moves('hj-rhythm:1x6', 'hj-curve:1x6', 'hj-transition:1x5', 'hj-curve5:1x5'), '最後兩步要快；整個人往內傾，不折腰。這堂不過桿', '一入彎就切向桿子'],
  ['h08', '跳高：助跑接起跳', ['jumps'], ['GPP', 'SPP'], 'jaafJhs', moves('hj-rhythm:1x4', 'hj-runby:1x4', 'hj-pop:1x6'), '開頭放鬆，越跑越快，往正上方跳。還跑不穩弧線時，先上「助跑節奏與弧線」', '膝蓋會痛還繼續跳'],
  ['h09', '跳高：短助跑 5 步到 7 步', ['jumps'], ['GPP', 'SPP'], 'nsaHighJump', moves('hj-rhythm:1x4', 'hj-135:1x5', 'hj-short7:1x6'), '7 步的最後三步要和 5 步一樣；一堂起跳 10–15 次就停', '多了兩步就衝太快，最後反而變慢'],
  ['h10', '跳高：放腳和擺腿', ['jumps'], ['GPP', 'SPP'], 'aaYouthFlop', moves('hj-plant:2x8', 'hj-drive:2x6', 'hj-straight3:1x6', 'hj-scissor:1x4'), '腿撐直、擺動腿快速提膝，身體站直往上跳。剪式跳從直線跑', '腳跟煞車，或起跳時膝蓋塌下去'],
  ['h11', '跳高：快起跳', ['jumps'], ['GPP', 'SPP'], 'schiffer2012', moves('hj-plant:1x6', 'hj-touch:1x6', 'hj-pop:1x4', 'low-box:2x5'), '腳一碰地就走。還跑不穩弧線時，把弧線輕跳換成 3 步直線起跳', '跳的高度變低、聲音變重還繼續跳'],
  ['h12', '跳高：起跳腿力量', ['jumps'], ['GPP', 'SPP', 'COMP'], 'fujimori2023', moves('step-up:3x6', 'hip-thrust:3x8', 'split-squat:2x8', 'calf-raise:3x10', 'pogo:2x10'), '先把動作做標準再加重量；比賽期每項減成 1–2 組', '為了加重量，膝蓋往內倒'],

  ['p01', '肌力 A：蹲 ＋ 腿後', ['sprint', 'jumps', 'distance'], ['GPP', 'SPP'], 'lesinski2016', moves('half-squat:3x8@67', 'nordic:3x5', 'calf-raise:3x10', 'row:3x8', 'plank', 'copenhagen'), '每組做完要還能再做 2–3 下', '為了加重量，蹲得越來越淺'],
  ['p02', '肌力 B：臀腿後側 ＋ 單腳', ['sprint', 'jumps', 'distance'], ['GPP', 'SPP'], 'lesinski2016', moves('trap-deadlift:3x6@67', 'split-squat:3x8', 'single-curl:3x6', 'single-bench:3x8', 'side-plank', 'deadbug'), '背打直，用腿和臀把重量推起來', '圓背硬拉'],
  ['p03', '跳躍：入門 70 次觸地', ['sprint', 'jumps', 'distance'], ['GPP'], 'jumpFreq', moves('pogo:3x10', 'box-jump:3x5', 'broad-jump:3x5', 'skip-jump:2x5'), '落地要輕，每週最多 2 次', '跳到腿痠才停'],
  ['p04', '跳躍：進階約 90 次觸地', ['sprint', 'jumps'], ['SPP'], 'jumpFreq', moves('single-pogo:2x10', 'hurdle-hop:4x6', 'bound:4x8', 'five-bound:3x5'), '每組休 2–3 分鐘，觸地越短越好', '彈不起來還繼續跳'],
];

const CODE = (id) => `${id[0].toUpperCase()}${id.slice(1)}`;

/** 尚未判讀與反編譯的原始內容；由 features/workouts/builtinWorkouts.js 補上相容欄位 */
export const EVENT_WORKOUT_SPECS = W.map(([id, name, groupIds, phases, ref, blocks, cues, mistakes]) => ({
  id, code: CODE(id), name, groupIds, phases, cues, mistakes, ref,
  blocks: blocks.map((b, i) => ({ ...b, id: `${id}-b${i + 1}`, ...(b.items ? { items: b.items.map((it, j) => ({ ...it, id: `${id}-b${i + 1}-${j + 1}` })) } : {}) })),
}));
