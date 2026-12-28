/**
 * 跨欄、接力、小欄架的場地圖要畫什麼（純函式）。看動作庫的 id，不存進課表，舊課表也會有圖。
 *
 * 出處
 * - 起點到第 1 欄、欄距：HURDLE_EVENT_STANDARDS（110m 欄 13.72／9.14、100m 欄 13.00／8.50、400m 欄 45／35）
 * - 到第 1 欄 8 步、欄間 3 步；起跨離欄 男約 2.1 女約 2.0、下欄離欄 男約 1.4 女約 1.0：
 *   https://trackandfieldnews.com/track-coach/sprint-hurdle-technique/ 、https://brianmac.co.uk/hurdles/index.htm
 * - 4×100m 接力區 30m，中線離起點 20m；4×400m 接力區 20m，中線在正中間；棒次的手和內外側；
 *   在接力區剩 5m 處給棒；記號 男 7–9m、女 6–7m、兒童 5–6m：https://brianmac.co.uk/sprints/relay.htm
 * - 欄距縮短 0.3–0.5m、Wicket 間距 1.5–1.8m：起始值，教練在課表裡訂的
 */
import { EXERCISES } from '../../data/exerciseLibrary';
import { HURDLE_EVENT_STANDARDS } from '../../data/technicalConversionTables';

const standard = (event) => {
  const { toFirstM, betweenM } = HURDLE_EVENT_STANDARDS.find((x) => x.event === event);
  return { toFirstM, betweenM };
};
const SPRINT_HURDLES = {
  male: { label: '110m 欄', ...standard('高男 110m 欄'), takeoff: 2.1, touchdown: 1.4 },
  female: { label: '100m 欄', ...standard('公開／高女 100m 欄'), takeoff: 2, touchdown: 1 },
};
const LONG_HURDLES = standard('女子 400m 欄');
const STEPS_TO_FIRST = 8;
const STEPS_BETWEEN = 3;
const SHORTER = [0.3, 0.5];

const sexOf = (athlete) => (athlete?.sex === 'female' || athlete?.sex === 'male' ? athlete.sex : null);
const m2 = (v) => Number(v).toFixed(2);

/** 起跨腳 T（深）和領腿 S（淺）輪流；下欄是領腿，再 3 步起跨 */
function hurdleFeet(hurdles, { takeoff, touchdown }, fromStart) {
  const feet = [];
  const stride = (from, to, n) => {
    for (let i = 1; i <= n; i += 1) feet.push({ x: from + ((to - from) * i) / n, f: (n - i) % 2 === 0 ? 'T' : 'S' });
  };
  if (fromStart) stride(0, hurdles[0] - takeoff, STEPS_TO_FIRST);
  hurdles.forEach((h, i) => {
    feet.push({ x: h + touchdown, f: 'S', landing: true });
    if (i < hurdles.length - 1) stride(h + touchdown, hurdles[i + 1] - takeoff, STEPS_BETWEEN);
  });
  return feet;
}

function sprintHurdles({ count, shorten = false, low = false, feet = true, focusFrom = 0, notes = [] }, athlete) {
  const sex = sexOf(athlete);
  const spec = SPRINT_HURDLES[sex || 'female'];
  const gap = spec.betweenM - (shorten ? (SHORTER[0] + SHORTER[1]) / 2 : 0);
  const hurdles = Array.from({ length: count }, (_, i) => spec.toFirstM + gap * i);
  const between = (s) => (shorten ? `${m2(s.betweenM - SHORTER[1])}–${m2(s.betweenM - SHORTER[0])}` : m2(s.betweenM));
  const line = (s) => `${s.label}：起點到第 1 欄 ${m2(s.toFirstM)}m${count > 1 ? `，欄距 ${between(s)}m` : ''}`;
  return {
    kind: 'hurdles', hurdles, feet: feet ? hurdleFeet(hurdles, spec, true) : [], end: hurdles.at(-1) + 4, focusFrom, low,
    stepLabels: feet ? { first: `${STEPS_TO_FIRST} 步`, between: count > 1 ? `${STEPS_BETWEEN} 步` : '' } : null,
    title: count > 1 ? (feet ? `到第 1 欄 ${STEPS_TO_FIRST} 步，欄間 ${STEPS_BETWEEN} 步` : `${count} 欄`) : `到第 1 欄 ${STEPS_TO_FIRST} 步`,
    notes: [...(low ? ['欄距調到跑得出 3 步'] : (sex ? [spec] : Object.values(SPRINT_HURDLES)).map(line)), ...notes],
    legend: feet ? '深色是起跨腳，淺色是領腿' : '',
  };
}

const HANDS = ['給棒的人右手、接棒的人左手；2、3 棒之間相反'];
// 4×400m 沒有固定的手
const handsOf = (ids) => (ids.has('relay-400') ? [] : HANDS);

const VISUALS = {
  // 同一段有 400m 跨欄時，第 1 欄是 45m，不是 13m
  'hurdle-start': (a, ids) => ids.has('hurdle-400') ? {
    kind: 'hurdles', hurdles: [LONG_HURDLES.toFirstM], end: LONG_HURDLES.toFirstM + 6, feet: [], focusFrom: 0, low: false,
    stepLabels: { first: `${LONG_HURDLES.toFirstM}m`, between: '' },
    title: `起點到第 1 欄 ${LONG_HURDLES.toFirstM}m`, notes: ['跑幾步每次都一樣，寫下來'], legend: '',
  } : sprintHurdles({ count: 1, notes: ['也有人用 7 步，步數固定就好'] }, a),
  'hurdle-three': (a) => sprintHurdles({ count: 3 }, a),
  'hurdle-five': (a) => sprintHurdles({ count: 5, shorten: true }, a),
  'hurdle-low': (a) => sprintHurdles({ count: 5, low: true }, a),
  'hurdle-seven': (a) => sprintHurdles({ count: 7, feet: false, focusFrom: 5, notes: ['第 5 到第 7 欄也要主動攻'] }, a),
  'hurdle-400': () => ({
    kind: 'hurdles', hurdles: [0, 1, 2].map((i) => 12 + LONG_HURDLES.betweenM * i), end: 12 + LONG_HURDLES.betweenM * 2 + 8, feet: [], focusFrom: 0, low: false, noStart: true,
    stepLabels: { first: '', between: `${LONG_HURDLES.betweenM}m` },
    title: `欄距 ${LONG_HURDLES.betweenM}m`, notes: ['先決定欄間跑幾步，兩隻腳都練攻欄'], legend: '',
  }),
  'hurdle-walk': () => ({ kind: 'over', mode: 'walk', title: '走過欄架，左右腳輪流跨', notes: [], legend: '藍色左腳、橘色右腳' }),
  'hurdle-side': () => ({ kind: 'over', mode: 'side', title: '身體側對欄架，一隻腳先過、另一隻跟上', notes: ['左右兩個方向都做'], legend: '藍色左腳、橘色右腳' }),
  'lead-trail': () => ({ kind: 'leadtrail', title: '在欄架旁邊跑，一次只練一隻腳', notes: [], legend: '深色是跟腿（起跨腳），淺色是領腿' }),
  wicket: () => ({ kind: 'over', mode: 'wicket', title: '每一格踩一步', notes: ['間距 1.5–1.8m'], legend: '藍色左腳、橘色右腳' }),
  'relay-stand': (a, ids) => ({ kind: 'pass', moving: false, title: '前後站，伸直手剛好碰到棒', notes: handsOf(ids), legend: '' }),
  'relay-jog': (a, ids) => ({ kind: 'pass', moving: true, title: '速度一樣了再喊「接」', notes: handsOf(ids), legend: '' }),
  'relay-mark': () => ({ kind: 'zone', mark: true, title: '接棒的人站在接力區起點，往後量記號', notes: ['隊友踩到記號就起跑', '第一次可以先量：男 7–9m、女 6–7m、國小 5–6m'], legend: '' }),
  'relay-full': () => ({ kind: 'zone', mark: true, title: '接力區 30m，剩 5m 左右給棒', notes: ['棒子要在接力區裡交接'], legend: '' }),
  'relay-bend': () => ({ kind: 'bend', title: '1→2 棒、3→4 棒：給的人跑內側，接的人站外側', notes: ['給棒用右手，接棒用左手'], legend: '' }),
  'relay-400': () => ({ kind: 'zone400', title: '接力區 20m，中線前後各 10m', notes: ['第 3、4 棒照隊友剩 200m 時的名次，由內往外站'], legend: '' }),
};

const byName = new Map(EXERCISES.filter((x) => VISUALS[x.id]).map((x) => [x.name, x.id]));

const idOf = (item) => (item?.exerciseId ? (VISUALS[item.exerciseId] ? item.exerciseId : null) : byName.get(String(item?.name || '').trim()) || null);

export function drillVisualOf(item, block = null, athlete = null) {
  const id = idOf(item);
  return id ? VISUALS[id](athlete, new Set((block?.items || []).map(idOf))) : null;
}

export const DRILL_VISUAL_IDS = Object.keys(VISUALS);
