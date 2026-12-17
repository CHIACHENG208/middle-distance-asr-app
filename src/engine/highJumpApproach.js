/**
 * 跳高助跑丈量：由選手自己的腳印推算入彎點、起跑點。
 * 幾何公式參考澳洲田協助跑弧線計算機 2.0 版（2026-09-24）：假設先垂直橫桿直跑、弧線半徑固定、每步等長。
 * 原頁說明這是幾何估計，沒有經過研究驗證，只當作試跑的起點。
 *
 * 座標（公尺）：原點是近端立柱旁、橫桿端點正下方的地面。x 沿橫桿延長線往外，y 垂直橫桿往助跑區。
 */
export const APPROACH_SOURCE_URL = 'https://coachathletics.com.au/coaching-education/the-high-jump-approach-finding-where-to-start-the-curve';

const rad = (deg) => (deg * Math.PI) / 180;
const toDeg = (r) => (r * 180) / Math.PI;
const numberOf = (v) => (v === '' || v == null ? NaN : Number(v));

/** 合理範圍是設計值，用來擋掉打錯的數字 */
export const APPROACH_FIELDS = {
  curveSteps: { label: '弧線步數', min: 3, max: 7, unit: '步' },
  stepCm: { label: '弧線平均步長', min: 80, max: 260, unit: 'cm' },
  angleDeg: { label: '最後一步的角度', min: 5, max: 60, unit: '度' },
  alongCm: { label: '起跳點沿橫桿', min: 0, max: 300, unit: 'cm' },
  awayCm: { label: '起跳點離橫桿', min: 20, max: 300, unit: 'cm' },
};
const STRAIGHT_FIELDS = {
  straightSteps: { label: '直線步數', min: 0, max: 8, unit: '步' },
  straightStepCm: { label: '直線平均步長', min: 60, max: 260, unit: 'cm' },
};

/** 填幾格就平均幾格；都沒填回傳 null */
export function averageStep(values = []) {
  const ok = values.map(numberOf).filter((n) => Number.isFinite(n) && n > 0);
  return ok.length ? ok.reduce((a, b) => a + b, 0) / ok.length : null;
}

/** 最後一步沿橫桿走多少、往橫桿靠近多少（cm）→ 和橫桿的夾角 */
export function angleFromOffsets(parallelCm, towardCm) {
  const [p, t] = [parallelCm, towardCm].map(numberOf);
  return p > 0 && t > 0 ? toDeg(Math.atan2(t, p)) : null;
}

function solve({ curveSteps: n, stepCm, angleDeg, alongCm, awayCm }) {
  const turn = (90 - angleDeg) / (n - 0.5); // 每步轉幾度
  const finalDeg = 90 - n * turn; // 起跳點上，路線和橫桿的夾角
  const radius = stepCm / 100 / (2 * Math.sin(rad(turn / 2)));
  return {
    turn, finalDeg, radius,
    curveX: radius * (1 - Math.sin(rad(finalDeg))) - alongCm / 100,
    curveY: radius * Math.cos(rad(finalDeg)) + awayCm / 100,
  };
}

/** 回傳 status：missing（缺資料）、invalid（數字不合理）、ok。缺資料不推估。 */
export function computeApproach(input = {}) {
  const v = Object.fromEntries(Object.keys({ ...APPROACH_FIELDS, ...STRAIGHT_FIELDS }).map((k) => [k, numberOf(input[k])]));
  const missing = Object.keys(APPROACH_FIELDS).filter((k) => !Number.isFinite(v[k]));
  if (missing.length) return { status: 'missing', missing: missing.map((k) => APPROACH_FIELDS[k].label) };

  const outOfRange = (fields) => Object.entries(fields).find(([k, f]) => v[k] < f.min || v[k] > f.max || (f.unit === '步' && !Number.isInteger(v[k])));
  const bad = outOfRange(APPROACH_FIELDS);
  if (bad) return { status: 'invalid', message: `${bad[1].label}應該在 ${bad[1].min}–${bad[1].max} ${bad[1].unit}之間，請再量一次。` };

  const core = solve(v);
  if (core.finalDeg <= 0) return { status: 'invalid', message: '算出來最後一步會平行或離開橫桿，請重新確認弧線步數和最後一步的角度。' };
  if (core.curveX < 0) return { status: 'invalid', message: '算出來入彎點在立柱內側，請重新確認步長、步數和起跳點位置。' };

  const { radius, curveX, curveY, turn } = core;
  // 沿弧線走到第 i 步的位置；i 可以是小數
  const onCurve = (deg) => ({ x: curveX - radius * (1 - Math.cos(rad(deg))), y: curveY - radius * Math.sin(rad(deg)) });
  const n = v.curveSteps;

  const hasStraight = v.straightSteps > 0 && Number.isFinite(v.straightStepCm);
  if (hasStraight) {
    const badStraight = outOfRange(STRAIGHT_FIELDS);
    if (badStraight) return { status: 'invalid', message: `${badStraight[1].label}應該在 ${badStraight[1].min}–${badStraight[1].max} ${badStraight[1].unit}之間，請再量一次。` };
  }
  const straightSteps = hasStraight ? v.straightSteps : 0;
  const straightLen = hasStraight ? v.straightStepCm / 100 : 0;
  const startY = curveY + straightSteps * straightLen;

  return {
    status: 'ok', ...core,
    curveSteps: n, straightSteps, totalSteps: n + straightSteps,
    startX: curveX, startY,
    guide: onCurve(toDeg(1 / radius)), // 入彎後沿弧線 1m，給選手看方向
    takeoff: { x: -v.alongCm / 100, y: v.awayCm / 100 },
    contacts: [
      ...Array.from({ length: straightSteps }, (_, i) => ({ x: curveX, y: startY - (i + 1) * straightLen, part: 'straight' })),
      ...Array.from({ length: n }, (_, i) => ({ ...onCurve((i + 1) * turn), part: 'curve' })),
    ],
  };
}

/** 量測有誤差時，入彎點最多會差多少（公尺） */
export function approachSensitivity(input, { stepErrorCm = 5, angleErrorDeg = 3 } = {}) {
  const base = computeApproach(input);
  if (base.status !== 'ok') return null;
  const shift = (variants) => {
    const rows = variants.map((v) => solve({ ...Object.fromEntries(Object.keys(APPROACH_FIELDS).map((k) => [k, Number(input[k])])), ...v }));
    return { x: Math.max(...rows.map((r) => Math.abs(r.curveX - base.curveX))), y: Math.max(...rows.map((r) => Math.abs(r.curveY - base.curveY))) };
  };
  const [s, a, n] = [Number(input.stepCm), Number(input.angleDeg), Number(input.curveSteps)];
  return {
    step: shift([{ stepCm: s - stepErrorCm }, { stepCm: s + stepErrorCm }]),
    angle: shift([{ angleDeg: a - angleErrorDeg }, { angleDeg: a + angleErrorDeg }]),
    count: shift([{ curveSteps: n - 1 }, { curveSteps: n + 1 }]),
  };
}

/**
 * 用速度核對半徑：男 v²÷6.8、女 v²÷4.8（Dapena 2006，對象是成人菁英，國中生只能當參考）。
 * 差 20% 以上提醒重量是設計值。
 */
const SPEED_DIVISOR = { male: 6.8, female: 4.8 };
export function checkRadiusBySpeed(radius, speed, sex) {
  const v = numberOf(speed);
  if (!(radius > 0) || !(v >= 3 && v <= 9) || !SPEED_DIVISOR[sex]) return null;
  const expected = v ** 2 / SPEED_DIVISOR[sex];
  const diffPct = (radius / expected - 1) * 100;
  return { expected, diffPct, recheck: Math.abs(diffPct) > 20 };
}

export const TRIAL_RULES = { runs: 5, need: 4, marginCm: 20, timeSpreadSec: 0.2 };

/** 5 趟試跑是否過關；沒填滿是 null，不算沒過 */
export function judgeTrials(trials = []) {
  const { runs, need, marginCm, timeSpreadSec } = TRIAL_RULES;
  const column = (key) => trials.slice(0, runs).map((t) => numberOf(t?.[key])).filter(Number.isFinite);
  const within = (key) => {
    const list = column(key);
    return list.length < runs ? null : list.filter((d) => Math.abs(d) <= marginCm).length >= need;
  };
  const times = column('timeSec').filter((t) => t > 0);
  return {
    takeoff: within('takeoffCm'),
    curve: within('curveCm'),
    time: times.length < runs ? null : Math.max(...times) - Math.min(...times) <= timeSpreadSec + 1e-9,
  };
}

/** 已存標記的一行文字；手機首頁、課表、技術分析共用 */
export function highJumpMarkText(mark) {
  if (!mark) return '';
  const m = (v) => `${Number(v).toFixed(2)}m`;
  if (mark.method) { // footprint 腳印丈量、preset 建議標記
    const at = (back) => {
      const out = Number(mark.out);
      return `離近端立柱 ${m(Math.hypot(out, Number(back)))}、${Math.round((Math.atan2(Number(back), out) * 180) / Math.PI)}°`;
    };
    const start = mark.straightSteps > 0 ? `・起跑點 ${at(mark.back)}` : '';
    const square = `往外 ${m(mark.out)}，再往後 ${mark.straightSteps > 0 ? `${m(mark.back)} 起跑、` : ''}${m(mark.curveBack)} 入彎`;
    return `${mark.steps} 步${start}・入彎點 ${at(mark.curveBack)}（或${square}）`;
  }
  return `${mark.steps} 步・半徑 ${Number(mark.radius).toFixed(1)}m／外 ${Number(mark.out).toFixed(1)}m／後 ${m(mark.back)}（高度參考表）`;
}
