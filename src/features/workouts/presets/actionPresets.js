export const STRENGTH_ACTION_PRESETS = [
  { name: '上搏', refLift: 'powerClean', defaultPct: 80 },
  { name: '高拉', refLift: 'powerClean', defaultPct: 85 },
  { name: '1/4 蹲', refLift: 'quarterSquat', defaultPct: 80 },
  { name: '半蹲', refLift: 'squat', defaultPct: 67 },
  { name: '全蹲', refLift: 'squat', defaultPct: 75 },
  { name: '六角槓硬舉', refLift: 'deadlift', defaultPct: 75 },
  { name: '羅馬尼亞硬舉 (RDL)', refLift: 'deadlift', defaultPct: 70 },
  { name: '地雷管 RDL', refLift: 'deadlift', defaultPct: 60 },
  { name: '臥推', refLift: 'benchPress', defaultPct: 70 },
  { name: '借力推舉', refLift: 'benchPress', defaultPct: 75 },
  { name: 'Kbox 離心半蹲', refLift: '', defaultPct: null },
  { name: 'Nordic 腿後離心', refLift: '', defaultPct: null },
  { name: '慢速腿後收', refLift: '', defaultPct: null },
  { name: '等長舉踵', refLift: '', defaultPct: null },
  { name: '哥本哈根內收', refLift: '', defaultPct: null },
];

// 重量是起始值：雪橇 20% 體重是 13–15 歲男生研究的起點（Uthoff 2021），背心 5% 是保守的設計值
const sprint = { type: 'run', fatigueRule: 'reduce', runMode: 'standard', unit: 'dist', durationSec: 60, steps: [], distanceM: 20, sets: 2, reps: 4, restAuto: true, repRestSec: 120, setRestSec: 240, intensityMode: 'PB_100m', lowPct: 95, highPct: 100, fixedSec: '', compoundText: '', isNonMotorized: false, cue: '' };
const step = (distanceM, reps, restSec, load = null) => ({ unit: 'dist', distanceM, reps, restSec, kind: 'fast', mode: 'PB_100m', lowPct: 95, highPct: 100, load });
const sled = { kind: 'sled_pull', unit: 'bw', value: 20, dir: 'fwd' };

export const LOADED_BLOCK_PRESETS = [
  { id: 'preset-sled', label: '拉雪橇衝刺 2×4×20m', block: { ...sprint, title: '拉雪橇衝刺', load: sled, cue: '身體前傾，用力往後蹬' } },
  { id: 'preset-sled-back', label: '倒退拉雪橇 2×4×15m', block: { ...sprint, title: '倒退拉雪橇', distanceM: 15, load: { ...sled, dir: 'back' }, cue: '坐低，小步快蹬，確認後面沒有人' } },
  { id: 'preset-sled-free', label: '拉雪橇接空手衝刺', block: { ...sprint, title: '拉雪橇接空手衝刺', runMode: 'compound', sets: 3, steps: [step(20, 2, 120, sled), step(30, 1, 0)] } },
  { id: 'preset-vest', label: '負重背心加速跑 2×4×30m', block: { ...sprint, title: '負重背心加速跑', distanceM: 30, load: { kind: 'vest', unit: 'bw', value: 5, dir: 'fwd' }, cue: '姿勢跑掉就減重量' } },
];

export const BUILTIN_BLOCK_PRESETS = [
  {
    id: 'preset-ankle',
    label: '腳踝彈跳熱身 (8分)',
    block: {
      type: 'plyo',
      title: '腳踝彈跳熱身',
      fatigueRule: 'reduce',
      items: [
        { id: 'pa1', name: 'Toe walk', sets: 3, value: 15, unit: 'm', wf: 1.0, restSec: 60, equip: '' },
        { id: 'pa2', name: 'Pogo jump', sets: 4, value: 15, unit: 'm', wf: 2.0, restSec: 90, equip: '' },
      ],
    },
  },
  {
    id: 'preset-core-30',
    label: '核心 30s/15s 循環 (3組)',
    block: {
      type: 'circuit',
      title: '專項核心穩定循環',
      mode: 'timed',
      workSec: 30,
      stationRestSec: 15,
      rounds: 3,
      roundRestSec: 120,
      fatigueRule: 'keep',
      items: [
        { id: 'pc1', name: '棒式', equip: '地墊' },
        { id: 'pc2', name: '側棒', equip: '地墊' },
        { id: 'pc3', name: '哥本哈根內收', equip: '地墊' },
        { id: 'pc4', name: '瑜伽球死蟲', equip: '瑜伽球' },
      ],
    },
  },
  {
    id: 'preset-hurdle-mob',
    label: '欄架活動度暖身',
    block: {
      type: 'tech',
      title: '欄架動態活動度',
      discipline: 'hurdle',
      autoInjectTechMarks: true,
      fatigueRule: 'keep',
      items: [
        { id: 'ph1', name: '走欄', sets: 5, reps: 8, unit: 'h', maleSpec: '0.914m', femaleSpec: '0.762m', cue: '骨盆正對前方' },
        { id: 'ph2', name: '穿欄', sets: 5, reps: 8, unit: 'h', maleSpec: '0.914m', femaleSpec: '0.762m', cue: '後腿積極提膝' },
      ],
    },
  },
];
