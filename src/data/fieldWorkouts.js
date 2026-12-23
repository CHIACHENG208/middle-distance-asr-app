/**
 * 常用課表 34 份：200m 操場的中長跑、短跑、接力、跨欄、跳部、雨天、考試週、比賽期間在校。
 * 既有 J01–J16 與教練自訂課表不動；這批由 mergeBuiltinWorkouts 補進課表庫。
 * 趟數與休息是給國中生的起始值。出處留空＝沒有直接對應的文獻，畫面會寫「起始值」，不要掛沒讀過的來源。
 * 最後一欄 light：賽前或考試週的輕量課，不算重的課。
 */
import { run, moves } from './eventWorkouts';

const MIN = 60;
const RAW = [
  // 中長跑，200m 操場好帶的距離
  ['fm01', '1500m 配速 2 組 4×200m', ['distance'], ['SPP', 'COMP'], 'haugen2021',
    [run('1500m 配速 200m', 200, 4, 'PB_1500m', 98, 102, 60, { sets: 2, setRestSec: 3 * MIN, restAuto: true })],
    '每圈報過線時間，前 4 趟不要衝太快，組間休 3 分', '前兩趟快 3 秒，後面掉速'],
  ['fm02', '800m 配速 2 組 4×200m', ['distance'], ['SPP', 'COMP'], 'haugen2021',
    [run('800m 配速 200m', 200, 4, 'PB_800m', 98, 102, 75, { sets: 2, setRestSec: 3 * MIN, restAuto: true })],
    '組間慢走恢復，第二組維持同配速', '第一組當衝刺跑'],
  ['fm03', '800m 配速 3×300m', ['distance'], ['SPP', 'COMP'], 'haugen2021',
    [run('800m 配速 300m', 300, 3, 'PB_800m', 98, 102, 165, { restAuto: true })],
    '200m 操場先在 100m 報時，再報 300m 終點', '休息太短導致姿勢變形'],
  ['fm04', '800m 分段 2×(600m＋200m)', ['distance'], ['COMP'], 'haugen2021',
    [run('分段跑', 600, 1, 'PB_800m', 97, 101, 0, {
      runMode: 'compound', sets: 2, setRestSec: 8 * MIN,
      steps: [
        { unit: 'dist', distanceM: 600, reps: 1, mode: 'PB_800m', lowPct: 97, highPct: 101, restSec: 60, kind: 'fast' },
        { unit: 'dist', distanceM: 200, reps: 1, mode: 'PB_800m', lowPct: 99, highPct: 103, restSec: 0, kind: 'fast' },
      ],
    })],
    '600m 照比賽節奏，休 1 分後 200m 練最後衝刺', '600m 跑成全力導致 200m 跑不動'],
  ['fm05', '3000m 配速 6×400m', ['distance'], ['GPP', 'SPP'], 'haugen2021',
    [run('3000m 配速 400m', 400, 6, 'PB_3000m', 98, 102, 85, { restAuto: true })],
    '每圈 200m 過線平順，不忽快忽慢', '搶跑前 200m'],
  ['fm06', '3000m 配速 5×600m', ['distance'], ['SPP'], 'haugen2021',
    [run('3000m 配速 600m', 600, 5, 'PB_3000m', 98, 102, 125, { restAuto: true })],
    '每趟 3 圈，看 200/400/600m 累計秒數', '最後一趟硬衝，節奏跑掉'],
  ['fm07', '3000m 配速 4×800m', ['distance'], ['SPP', 'COMP'], 'haugen2021',
    [run('3000m 配速 800m', 800, 4, 'PB_3000m', 98, 102, 165, { restAuto: true })],
    '專注第 3 圈維持步頻不掉', '前面跟太快導致第 4 趟放棄'],
  ['fm08', '配速變化 200-400-600-400-200m', ['distance'], ['SPP'], 'haugen2021',
    [run('金字塔間歇', 200, 1, 'PB_1500m', 95, 100, 0, {
      runMode: 'compound', sets: 1, setRestSec: 0,
      steps: [200, 400, 600, 400, 200].map((d) => ({
        unit: 'dist', distanceM: d, reps: 1, mode: 'PB_1500m', lowPct: 95, highPct: 100, restSec: Math.round(d * 0.25), kind: 'fast',
      })),
    })],
    '上下階配速一致，休息約等於跑的時間', '600m 跑太慢或最後 200m 亂衝'],
  ['fm09', '閾值間歇 5×1000m', ['distance'], ['GPP', 'SPP'], 'haugen2021',
    [run('閾值 1000m', 1000, 5, 'MAS', 85, 90, 60)],
    '每趟 5 圈，呼吸有節奏、不會喘到講不出話', '跑成 3000m 比賽配速'],
  ['fm10', '閾值短間歇 10×400m', ['distance'], ['GPP', 'SPP'], 'haugen2021',
    [run('閾值 400m', 400, 10, 'MAS', 86, 91, 45)],
    '休 45 秒，呼吸還順就出發', '休息太長變成無氧間歇'],

  // 短跑
  ['fs01', '起跑加速 5×20m', ['sprint', 'jumps'], ['GPP', 'SPP', 'COMP'], 'haugen2019',
    [run('起跑加速 20m', 20, 5, 'PB_100m', 98, 100, 2 * MIN)],
    '前 5 步低重心推蹬，每趟充分休息', '急著抬頭看終點'],
  ['fs02', 'Flying 10m × 4（前面 20m 加速）', ['sprint', 'jumps'], ['SPP', 'COMP'], 'haugen2019',
    [run('Flying 10m', 10, 4, 'MSS', 96, 100, 4 * MIN, { fly: true })],
    '前面 20m 放鬆加速，最後 10m 全速', '助跑段太僵硬'],
  ['fs03', '出彎接直道 3×60m', ['sprint'], ['SPP', 'COMP'], 'haugen2019',
    [run('出彎接直道 60m', 60, 3, 'PB_200m', 95, 98, 6 * MIN)],
    '在 200m 操場彎道進直道，體重順勢往內帶再展開', '出彎時雙肩僵硬左右晃'],
  ['fs04', '速度耐力 2 組 3×60m（92%）', ['sprint', 'jumps'], ['GPP', 'SPP'], 'haugen2019',
    [run('次極速 60m', 60, 3, 'PB_100m', 90, 94, 2 * MIN, { sets: 2, setRestSec: 8 * MIN })],
    '維持約 92% 放鬆快跑，組間休 8 分', '每趟都拚 100% 導致腿後拉傷風險'],
  ['fs05', '節奏跑 10×100m（半圈跑、半圈走）', ['sprint', 'jumps'], ['GPP', 'SPP'], 'haugen2019',
    [run('節奏跑 100m', 100, 10, 'PB_200m', 64, 70, 60)],
    '200m 操場跑半圈、走半圈，注意跑姿', '越跑越快，變成在比賽'],
  ['fs06', '起跑反應 6×15m（口令／哨音）', ['sprint'], ['SPP', 'COMP'], 'haugen2019',
    [run('聽令起跑 15m', 15, 6, 'PB_100m', 98, 100, 2 * MIN)],
    '練聽槍反應與第一步推蹬方向', '搶跑或第一步跨太遠'],

  // 接力
  ['fr01', '接力：原地和慢跑接棒', ['sprint'], ['GPP', 'SPP'], '', moves('relay-stand:2x10', 'relay-jog:1x8'), '口令固定，接的人不回頭', '還沒喊就先伸手'],
  ['fr02', '接力：全速接棒 3 次', ['sprint'], ['SPP', 'COMP'], '', moves('relay-mark:1x3', 'relay-full:1x3'), '每一棒的記號寫下來，比賽照著貼', '為了練熟一直跑，越跑越慢'],
  ['fr03', '接力：彎道接棒 4 次', ['sprint'], ['SPP', 'COMP'], '', moves('relay-mark:1x2', 'relay-bend:1x4'), '分清楚站內側還是外側', '接的人站太外面，多跑距離'],
  ['fr04', '4×400m 接棒', ['sprint', 'distance'], ['SPP', 'COMP'], '', moves('relay-stand:1x10', 'relay-400:1x4'), '看隊友剩多少力氣，決定多早起跑', '站在原地等棒'],

  // 跨欄。欄高和欄距依比賽組別，不寫死
  ['fu01', '跨欄：前 3 欄 6 趟', ['sprint'], ['GPP', 'SPP'], '', moves('hurdle-start:1x3', 'hurdle-three:1x6'), '攻欄腳主動下壓，欄間重心維持高', '第 1 欄前踩小碎步'],
  ['fu02', '跨欄：5 欄 4 趟（欄距縮短）', ['sprint'], ['SPP', 'COMP'], '', moves('hurdle-side:2x8', 'hurdle-five:1x4'), '用較短的欄距練出三步節奏', '欄間越跑越慢'],
  ['fu03', '跨欄：低欄三步節奏 6 趟', ['sprint'], ['GPP', 'SPP'], '', moves('lead-trail:2x5', 'hurdle-low:1x6'), '剛練跨欄從這份開始', '怕撞欄而跳太高'],
  ['fu04', '跨欄：領腿和跟腿分解', ['sprint'], ['GPP', 'SPP'], '', moves('hurdle-walk:2x8', 'hurdle-side:2x10', 'lead-trail:4x5'), '髖打開、腳尖勾起，上半身不後仰', '跟腿膝蓋低於腳踝'],
  ['fu05', '跨欄：7 欄 3 趟', ['sprint'], ['COMP'], '', moves('hurdle-start:1x2', 'hurdle-seven:1x3'), '第 5 到第 7 欄也要主動攻', '累了還硬跑第 4 趟'],
  ['fu06', '400m 跨欄：直道 3 欄 4 趟', ['sprint', 'distance'], ['SPP', 'COMP'], '', moves('hurdle-start:1x2', 'hurdle-400:1x4'), '先決定欄間幾步，兩隻腳都練', '每欄前減速換腳'],

  // 跳部
  ['fj01', '跳部：Wicket Run 6×6 欄', ['jumps'], ['GPP', 'SPP'], '', moves('a-skip:2x20', 'wicket:6x6'), '間距 1.5–1.8m，骨盆維持高度', '為了跨過欄架往後仰'],
  ['fj02', '跳遠／三級跳：短助跑踩板 6 趟', ['jumps'], ['SPP', 'COMP'], '', moves('lj-board:1x6'), '固定起點，記下踩到哪裡', '最後兩步刻意拉大或縮小'],
  ['fj03', '跳高：5 步弧線摸高 6 次', ['jumps'], ['GPP', 'SPP'], '', moves('hj-curve5:1x4', 'hj-touch:1x6'), '起跳腳順著弧線放，往上跳', '還沒起跳身體就往墊子倒'],

  // 雨天、考試週、比賽期間在校
  ['fd01', '雨天室內：跑姿、彈跳、核心', ['distance', 'sprint', 'jumps'], ['GPP', 'SPP', 'COMP'], '', moves('wm-highknee:3x20', 'wall-run:3x20', 'pogo:3x10', 'plank:3x30 秒', 'side-plank:3x20 秒/邊'), '地板溼就拿掉彈跳，改做核心和伸展', '在溼的走廊或樓梯跑跳', 'indoor'],
  ['fd02', '考試週：4×400m', ['distance'], ['GPP', 'SPP'], '', [run('考試週 400m', 400, 4, 'PB_3000m', 96, 100, 90, { restAuto: true })], '含熱身 30 分鐘做完', '考前還加量'],
  ['fd03', '考試週：4×30m 輕快跑', ['sprint', 'jumps'], ['GPP', 'SPP'], '', [run('輕快跑 30m', 30, 4, 'PB_100m', 90, 93, 3 * MIN)], '動作做好就好，不拚秒數', '練太累，晚上讀不下書', 'low'],
  ['fd04', '比賽前一天在校：3×30m 輕快跑', ['distance', 'sprint', 'jumps'], ['COMP'], '', [run('輕快跑 30m', 30, 3, 'PB_100m', 90, 93, 3 * MIN)], '先慢跑 8 分鐘和伸展，25 分鐘收工。下雨改室內伸展', '賽前一天跑太多趟', 'taper'],
  ['fd05', '比賽隔天在校：輕鬆跑 18 分', ['distance', 'sprint', 'jumps'], ['COMP'], '', [run('輕鬆跑', 0, 1, 'MAS', 65, 72, 0, { unit: 'time', durationSec: 18 * MIN })], '跑到能聊天，跑完伸展', '剛比完就排重的課'],
];

export const FIELD_WORKOUT_SPECS = RAW.map(([id, name, groupIds, phases, ref, blocks, cues, mistakes, tag]) => ({
  id,
  code: id.toUpperCase(),
  name,
  groupIds,
  phases,
  ref,
  blocks: blocks.map((b, i) => ({
    ...b,
    id: `${id}-b${i + 1}`,
    ...(b.items ? { items: b.items.map((it, j) => ({ ...it, id: `${id}-b${i + 1}-${j + 1}` })) } : {}),
  })),
  cues,
  mistakes,
  ...(tag === 'indoor' ? { indoor: true, light: 'low' } : tag ? { light: tag } : {}),
}));
