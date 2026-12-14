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

export const BUILTIN_BLOCK_PRESETS = [
  {
    id: 'preset-ankle',
    label: '足踝剛性活化 (8分)',
    block: {
      type: 'plyo',
      title: '足踝剛性活化',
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
