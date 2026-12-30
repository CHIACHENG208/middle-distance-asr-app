/**
 * 黃金測試用的虛構選手與訓練紀錄。姓名、成績都是編的，日期全部寫死。
 * 改這裡的任何數字，快照都會跟著變，所以沒有必要就不要動。
 */

/** 測試裡的「現在」：世界標準時間 3/19 17:00 ＝ 台北 3/20 01:00。兩地日期不同，用錯時區算今天就會露出來 */
export const FIXED_NOW = new Date('2026-03-19T17:00:00.000Z');
export const TODAY = '2026-03-20';

const NORMAL_PARTS = ['阿基里斯腱', '膕繩肌 (腿後)', '脛骨內側 / 小腿', '足底筋膜 / 踝關節'];
const noInjury = () => NORMAL_PARTS.map((part) => ({ part, level: 'normal', note: '' }));

/** 短跑：速度型，有 30m 飛行、2000m 測驗，手按碼錶 */
const sprinter = {
  id: '00000000-0000-4000-8000-000000000001',
  name: '測試甲',
  groupId: 'sprint',
  grade: '國三',
  sex: 'male',
  age: 15,
  heightCm: 172,
  weightKg: 62,
  rhrBaseline: 56,
  hrMaxMeasured: 203,
  cpWatts: 0,
  mainEvent: '200m',
  profileOverride: 'auto',
  masMethod: '2000m',
  masValue: 500,
  mssMethod: '30m_fly',
  mssValue: 3.2,
  mssStatus: 'measured',
  mssTimingSource: 'HAND_RAW',
  target800Sec: null,
  target1500Sec: null,
  vdotRef: null,
  personalBests: [
    { id: 'pb-a-100', event: '100m', mark: '11.80' },
    { id: 'pb-a-200', event: '200m', mark: '24.10' },
    { id: 'pb-a-400', event: '400m', mark: '55.50' },
  ],
  notes: '虛構資料',
  specialtyMetrics: {
    benchmarks: { squat: 100, deadlift: 120, powerClean: 65, benchPress: 60 },
    techMarks: { hurdle: { heightLevel: 3, heightCm: 84, spacingMeters: 8.5 } },
  },
  environment: { tempC: 30, humidityPct: 80 },
  hrv: { mean60: 72, sd60: 9, todayRmssd: 58, todayRhr: 61, measuredOn: TODAY },
  sleep: { score: 71, hours: 6.5, measuredOn: TODAY },
  subjective: { borg: 14, cr10: 6, durationMin: 70, doms: 3, avgHr: 150 },
  gear: [{ id: 'gear-a-1', name: '測試釘鞋', km: 120, limitKm: 400 }],
  injuryStatus: noInjury(),
  pmcInitial: { ctl: 30, atl: 28 },
};

/** 中長跑：1500m，800／1500／3000m 成績和目標都有，手錶與有氧測驗資料齊全 */
const runner = {
  id: '00000000-0000-4000-8000-000000000002',
  name: '測試乙',
  groupId: 'distance',
  grade: '國二',
  sex: 'male',
  age: 14,
  heightCm: 165,
  weightKg: 52,
  rhrBaseline: 50,
  hrMaxMeasured: null,
  cpWatts: 240,
  mainEvent: '1500m',
  profileOverride: 'auto',
  masMethod: '3000m',
  masValue: 630,
  mssMethod: '30m_fly',
  mssValue: 3.7,
  mssStatus: 'measured',
  mssTimingSource: 'FAT',
  target800Sec: 134,
  target1500Sec: 276,
  vdotRef: 55,
  personalBests: [
    { id: 'pb-b-400', event: '400m', mark: '60.80' },
    { id: 'pb-b-800', event: '800m', mark: '2:18.00' },
    { id: 'pb-b-1500', event: '1500m', mark: '4:42.00' },
    { id: 'pb-b-3000', event: '3000m', mark: '10:30.00' },
  ],
  notes: '虛構資料',
  specialtyMetrics: { benchmarks: { squat: 60, deadlift: 70 } },
  environment: { tempC: 24, humidityPct: 70 },
  hrv: { mean60: 85, sd60: 11, todayRmssd: 88, todayRhr: 49, measuredOn: TODAY },
  sleep: { score: 84, hours: 8, measuredOn: TODAY },
  aerobicTest: { half1PaceSec: 270, half1Hr: 158, half2PaceSec: 274, half2Hr: 165, gapActualPaceSec: 290, gapGradePct: 4 },
  biomechanics: { paceSecPerKm: 230, cadenceSpm: 182, gctMs: 215, gctBalanceLeftPct: 50.8, voCm: 8.1, powerW: 230, strydLssOverride: null },
  subjective: { borg: 12, cr10: 4, durationMin: 55, doms: 2, avgHr: 148 },
  gear: [{ id: 'gear-b-1', name: '測試慢跑鞋', km: 310, limitKm: 700 }],
  injuryStatus: noInjury(),
  pmcInitial: { ctl: 42, atl: 45 },
};

/** 跳躍：女生（器材規格、槓重不同），有起跳腳、助跑步點，沒有有氧測驗 */
const jumper = {
  id: '00000000-0000-4000-8000-000000000003',
  name: '測試丙',
  groupId: 'jumps',
  grade: '國三',
  sex: 'female',
  age: 15,
  heightCm: 166,
  weightKg: 51,
  rhrBaseline: 58,
  hrMaxMeasured: null,
  cpWatts: 0,
  mainEvent: '跳高',
  profileOverride: 'speed',
  masMethod: '6min',
  masValue: 1350,
  mssMethod: '30m_fly',
  mssValue: 3.75,
  mssStatus: 'estimated',
  mssTimingSource: 'VIDEO_240',
  target800Sec: null,
  target1500Sec: null,
  vdotRef: null,
  personalBests: [
    { id: 'pb-c-hj', event: '跳高', mark: '1.52' },
    { id: 'pb-c-lj', event: '跳遠', mark: '4.90' },
    { id: 'pb-c-100', event: '100m', mark: '13.40' },
  ],
  notes: '虛構資料',
  specialtyMetrics: {
    benchmarks: { squat: 70, quarterSquat: 95, deadlift: 80, powerClean: 42.5 },
    takeoffFoot: 'right',
    techMarks: {
      highJump: { steps: 9, radius: 7.5, out: 3.9, back: 12.4, takeoffFoot: 'right' },
      longJump: { fullDistance: 28.6, markDistanceFromStart: 17.2 },
    },
  },
  environment: { tempC: 27, humidityPct: 75 },
  injuryStatus: noInjury(),
};

/** 什麼測驗都還沒做的新選手：只有姓名和主項 */
const newcomer = {
  id: '00000000-0000-4000-8000-000000000004',
  name: '測試丁',
  groupId: 'distance',
  grade: '國一',
  sex: 'female',
  age: 13,
  mainEvent: '800m',
  masMethod: '3000m',
  masValue: null,
  mssMethod: '30m_fly',
  mssValue: null,
  mssStatus: 'estimated',
  personalBests: [],
  notes: '虛構資料',
};

export const RAW_ATHLETES = [sprinter, runner, jumper, newcomer];
export const SHORT_NAMES = ['甲', '乙', '丙', '丁'];
/** 快照檔名用英文，避免中文檔名在不同電腦上變成亂碼 */
export const FILE_NAMES = ['sprinter', 'runner', 'jumper', 'newcomer'];

/** 60 天：2026-01-20 到 2026-03-20 */
const dateAt = (i) => new Date(Date.UTC(2026, 0, 20 + i)).toISOString().slice(0, 10);
const LAST = 59;

/**
 * 一份 60 天的虛構紀錄：每 7 天休 1 天、另 1 天只有手錶紀錄；
 * 週課的日子同時有選手回報和手錶（要合併成一堂），數字用固定公式排出高低起伏。
 */
export function buildTrainingLog() {
  const logs = [];
  for (let i = 0; i <= LAST; i += 1) {
    const day = i % 7;
    if (day === 6) continue;
    const date = dateAt(i);
    const hard = day === 1 || day === 4;
    const durationMin = 40 + ((i * 7) % 35);
    const distanceKm = Number((durationMin / 6.5).toFixed(2));
    const device = {
      id: `log-${date}-watch`, externalId: `ext-${date}`, date, source: 'Garmin', activityType: 'Run', note: '手錶紀錄',
      distanceKm, durationMin: durationMin + 3, avgHr: 138 + ((i * 5) % 34), maxHr: 172 + (i % 20), cadenceSpm: 170 + (i % 12),
      cr10: null, doms: null, hrvMs: 62 + ((i * 11) % 27), rhrBpm: 49 + (i % 6), sleepHours: 6.5 + (i % 5) * 0.5,
    };
    if (day !== 5) {
      logs.push({
        id: `log-${date}-report`, date, source: 'Manual', activityType: hard ? 'Track' : 'Run', note: hard ? '間歇' : '輕鬆跑',
        distanceKm, durationMin, avgHr: 0, cr10: hard ? 7 + (i % 3) : 3 + (i % 3), doms: 1 + (i % 4), shoeName: '測試慢跑鞋',
        hooperSleep: 1 + (i % 4), hooperFatigue: 1 + ((i * 3) % 5), hooperStress: 1 + (i % 3),
        ...(hard ? { plyoPvl: 60 + i, sprintHssd90: 120 + i * 2, sprintSel: 15.5, sessionResult: { plannedReps: 6, doneReps: 5 } } : {}),
      });
    }
    if (day !== 2) logs.push(device);
  }
  return logs;
}
