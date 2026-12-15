/**
 * 全能運動規格與計分係數
 *
 * 來源：
 * - 項目、順序、兩日分配、器材規格：113 年全國中等學校運動會田徑技術手冊（國男／國女五項、高女七項、高男十項）。
 * - 計分公式與係數：World Athletics Scoring Tables for Combined Events（2001 版公式，沿用至今）。
 *   徑賽 P = A·(B − T)^C（T 秒）；跳部 P = A·(M − B)^C（M 公分）；擲部 P = A·(D − B)^C（D 公尺）；結果無條件捨去。
 *   已用官方 1000 分成績驗算（例：男 100m 10.395、女 800m 2:07.63、女標槍 57.18m 皆為 1000 分）。
 * - 手計時：未滿 400m 的徑賽加 0.24 秒、400m 加 0.14 秒，800m 以上不加（WA 計分表規定；USATF 計算器同此）。
 *
 * 注意：國中組使用較輕器材與較低欄架，但全中運全能仍套用同一套 WA 係數計分。
 */

const HAND_SHORT = 0.24; // 未滿 400m
const HAND_400 = 0.14;

// 共用係數（同一項目跨組別相同）
const C = {
  m100: { type: 'track', a: 25.4347, b: 18, c: 1.81, hand: HAND_SHORT },
  m400: { type: 'track', a: 1.53775, b: 82, c: 1.81, hand: HAND_400 },
  m110h: { type: 'track', a: 5.74352, b: 28.5, c: 1.92, hand: HAND_SHORT },
  m1500: { type: 'track', a: 0.03768, b: 480, c: 1.85, hand: 0 },
  mLJ: { type: 'jump', a: 0.14354, b: 220, c: 1.4 },
  mHJ: { type: 'jump', a: 0.8465, b: 75, c: 1.42 },
  mPV: { type: 'jump', a: 0.2797, b: 100, c: 1.35 },
  mSP: { type: 'throw', a: 51.39, b: 1.5, c: 1.05 },
  mDT: { type: 'throw', a: 12.91, b: 4, c: 1.1 },
  mJT: { type: 'throw', a: 10.14, b: 7, c: 1.08 },
  w200: { type: 'track', a: 4.99087, b: 42.5, c: 1.81, hand: HAND_SHORT },
  w100h: { type: 'track', a: 9.23076, b: 26.7, c: 1.835, hand: HAND_SHORT },
  w800: { type: 'track', a: 0.11193, b: 254, c: 1.88, hand: 0 },
  wHJ: { type: 'jump', a: 1.84523, b: 75, c: 1.348 },
  wLJ: { type: 'jump', a: 0.188807, b: 210, c: 1.41 },
  wSP: { type: 'throw', a: 56.0211, b: 1.5, c: 1.05 },
  wJT: { type: 'throw', a: 15.9803, b: 3.8, c: 1.04 },
};

// eventKey 與系統的 normalizeEventKey 一致，用來帶入選手個人最佳
const ev = (id, day, name, short, spec, coef, eventKey, extra = {}) => ({
  id,
  day,
  name,
  short,
  spec,
  eventKey,
  ...coef,
  ...extra,
});

export const COMBINED_DIVISIONS = {
  jm5: {
    id: 'jm5',
    name: '國男五項',
    gender: 'men',
    defaultTarget: 2500,
    events: [
      ev('jm_110h', 1, '110公尺跨欄', '110mH', '欄高 0.914m', C.m110h, '110mH', { placeholder: '16.50' }),
      ev('jm_sp', 1, '鉛球', '鉛球', '5 公斤', C.mSP, '鉛球', { placeholder: '11.50' }),
      ev('jm_hj', 1, '跳高', '跳高', '公尺', C.mHJ, '跳高', { placeholder: '1.70' }),
      ev('jm_lj', 2, '跳遠', '跳遠', '公尺', C.mLJ, '跳遠', { placeholder: '5.80' }),
      ev('jm_1500', 2, '1500公尺', '1500m', '分:秒', C.m1500, '1500m', { placeholder: '4:55.0', mmss: true }),
    ],
  },
  jw5: {
    id: 'jw5',
    name: '國女五項',
    gender: 'women',
    defaultTarget: 2300,
    events: [
      ev('jw_100h', 1, '100公尺跨欄', '100mH', '欄高 0.762m', C.w100h, '100mH', { placeholder: '16.00' }),
      ev('jw_hj', 1, '跳高', '跳高', '公尺', C.wHJ, '跳高', { placeholder: '1.45' }),
      ev('jw_sp', 1, '鉛球', '鉛球', '3 公斤', C.wSP, '鉛球', { placeholder: '9.50' }),
      ev('jw_lj', 2, '跳遠', '跳遠', '公尺', C.wLJ, '跳遠', { placeholder: '4.80' }),
      ev('jw_800', 2, '800公尺', '800m', '分:秒', C.w800, '800m', { placeholder: '2:40.0', mmss: true }),
    ],
  },
  hw7: {
    id: 'hw7',
    name: '高女七項',
    gender: 'women',
    defaultTarget: 4000,
    events: [
      ev('hw_100h', 1, '100公尺跨欄', '100mH', '欄高 0.838m', C.w100h, '100mH', { placeholder: '15.50' }),
      ev('hw_hj', 1, '跳高', '跳高', '公尺', C.wHJ, '跳高', { placeholder: '1.55' }),
      ev('hw_sp', 1, '鉛球', '鉛球', '4 公斤', C.wSP, '鉛球', { placeholder: '10.00' }),
      ev('hw_200', 1, '200公尺', '200m', '秒', C.w200, '200m', { placeholder: '26.80' }),
      ev('hw_lj', 2, '跳遠', '跳遠', '公尺', C.wLJ, '跳遠', { placeholder: '5.20' }),
      ev('hw_jt', 2, '標槍', '標槍', '600 公克', C.wJT, '標槍', { placeholder: '32.00' }),
      ev('hw_800', 2, '800公尺', '800m', '分:秒', C.w800, '800m', { placeholder: '2:32.0', mmss: true }),
    ],
  },
  hm10: {
    id: 'hm10',
    name: '高男十項',
    gender: 'men',
    defaultTarget: 6000,
    events: [
      ev('hm_100', 1, '100公尺', '100m', '秒', C.m100, '100m', { placeholder: '11.40' }),
      ev('hm_lj', 1, '跳遠', '跳遠', '公尺', C.mLJ, '跳遠', { placeholder: '6.40' }),
      ev('hm_sp', 1, '鉛球', '鉛球', '6 公斤', C.mSP, '鉛球', { placeholder: '11.80' }),
      ev('hm_hj', 1, '跳高', '跳高', '公尺', C.mHJ, '跳高', { placeholder: '1.85' }),
      ev('hm_400', 1, '400公尺', '400m', '秒', C.m400, '400m', { placeholder: '52.00' }),
      ev('hm_110h', 2, '110公尺跨欄', '110mH', '欄高 0.991m', C.m110h, '110mH', { placeholder: '15.60' }),
      ev('hm_dt', 2, '鐵餅', '鐵餅', '1.75 公斤', C.mDT, '鐵餅', { placeholder: '35.00' }),
      ev('hm_pv', 2, '撐竿跳高', '撐竿跳', '公尺', C.mPV, '撐竿跳高', { placeholder: '3.80' }),
      ev('hm_jt', 2, '標槍', '標槍', '800 公克', C.mJT, '標槍', { placeholder: '48.00' }),
      ev('hm_1500', 2, '1500公尺', '1500m', '分:秒', C.m1500, '1500m', { placeholder: '4:45.0', mmss: true }),
    ],
  },
};

export const DIVISION_ORDER = ['jm5', 'jw5', 'hw7', 'hm10'];

/** 依選手性別與年級推測組別（國一～國三 → 國中；高一～高三 → 高中） */
export function guessDivisionForAthlete(athlete) {
  if (!athlete) return 'jm5';
  const female = athlete.sex === 'female';
  const senior = /高/.test(String(athlete.grade || ''));
  if (senior) return female ? 'hw7' : 'hm10';
  return female ? 'jw5' : 'jm5';
}
