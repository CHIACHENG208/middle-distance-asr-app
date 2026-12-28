import { POSE_ALIASES, STRENGTH_POSES } from './poseStrength';

/**
 * 動作姿勢圖要畫什麼（純函式）。側面看，人面向右邊。
 *
 * 每一格是一個姿勢，角度都是度數：
 * - t 軀幹：0 直立，正數往前傾，90 趴著、-90 躺著
 * - 手腳各節：0 垂直往下，90 指向前面，-90 指向後面，180 往上
 * - a／A 近側和遠側手臂 [上臂, 前臂]；l／L 近側和遠側腿 [大腿, 小腿, 腳掌]（腳掌 90 平放、45 踮腳）
 * - 不寫 A、L 就和近側一樣；up 離地高度；on 站在多高的東西上；x 這格的中心
 * - front 正面看（l、a 是畫面右邊，L、A 是左邊）；top 從上面看；wide 橫躺，格子加寬
 * - props：box 箱子、wall 牆、bar 橫桿、bench 椅子、ball 球、plate 槓片、hurdle 欄架、mat 墊子
 */
const STAND = { t: 0, a: [5, 15], l: [2, -2, 90] };
const AIR = { t: 2, a: [148, 166], l: [4, -6, 25] };
const KNEE_UP = [90, 0, 90];
const BACK_LEG = [10, -70, 20]; // 沒踩地的那隻腳，小腿往後收
const box = (h, x = 0, w = 44) => ({ kind: 'box', h, x, w });

export const POSES = {
  'wall-run': { title: '手推牆，身體斜一直線，左右腳快速交換', frames: [
    { t: 25, a: [92, 92], l: [85, -5, 80], L: [-25, -25, 50], props: [{ kind: 'wall', x: 30 }] },
    { t: 25, a: [92, 92], l: [-25, -25, 50], L: [85, -5, 80], props: [{ kind: 'wall', x: 30 }] },
  ] },
  'wall-iso': { title: '踮腳、膝蓋微彎，用力推牆撐住', frames: [
    { t: 18, a: [88, 88], l: [38, -38, 45], L: [30, -46, 40], props: [{ kind: 'wall', x: 30 }] },
  ] },
  pogo: { title: '膝蓋少彎，用腳踝彈', frames: [{ ...STAND, l: [6, -6, 60] }, { ...STAND, a: [20, 60], l: [2, -4, 60], up: 14 }] },
  'single-pogo': { title: '單腳用腳踝彈，做完換腳', frames: [{ ...STAND, l: [6, -6, 60], L: BACK_LEG }, { ...STAND, a: [20, 60], l: [2, -4, 60], L: BACK_LEG, up: 12 }] },
  'toe-walk': { title: '腳跟全程不碰地', frames: [{ t: 0, a: [-15, 10], A: [20, 40], l: [18, 8, 55], L: [-12, -22, 35] }, { t: 0, a: [20, 40], A: [-15, 10], l: [-12, -22, 35], L: [18, 8, 55] }] },
  'calf-raise': { title: '單腳踮到最高，再慢慢放下', frames: [{ ...STAND, L: BACK_LEG }, { ...STAND, l: [2, -2, 38], L: BACK_LEG }] },
  'box-jump': { title: '雙腳跳上去站穩，走下來', frames: [
    { t: 35, a: [-45, -35], l: [55, -25, 90], x: -14, props: [box(26, 38, 34)] },
    { t: 20, a: [60, 75], l: [45, -20, 90], on: 26, x: 8, props: [box(26, 10, 44)] },
  ] },
  'seated-jump': { title: '從坐姿直接往上跳', frames: [{ t: 20, a: [-30, -10], l: [88, -8, 90], props: [box(19, -8, 34)] }, { ...AIR, up: 16 }] },
  'kneel-jump': { title: '從跪姿用髖部發力，跳成雙腳落地', frames: [{ t: 15, a: [-40, -25], l: [62, -92, -85] }, { t: 28, a: [55, 70], l: [68, -22, 90] }] },
  'kneel-hip': { title: '從坐在腳跟上，把髖往前頂直', frames: [{ t: 25, a: [10, 50], l: [62, -92, -85] }, { t: 0, a: [5, 40], l: [0, -90, -85] }] },
  'single-drop': { title: '單腳走下高台，落地站穩', frames: [
    { t: 3, a: [20, 30], l: [2, -4, 90], L: [35, 20, 90], on: 26, x: -6, props: [box(26, -8, 40)] },
    { t: 22, a: [40, 60], l: [42, -22, 90], L: [10, -65, 20] },
  ] },
  'balance-knee': { title: '單腳站穩，另一腳抬到大腿水平', frames: [{ ...STAND }, { ...STAND, a: [-25, 40], l: KNEE_UP, L: [2, -2, 90] }] },
  'mountain-climber': { title: '手撐直，左右腳輪流往前收', frames: [
    { t: 72, a: [0, 0], l: [62, -75, -80], L: [-78, -78, 5] },
    { t: 72, a: [0, 0], l: [-78, -78, 5], L: [62, -75, -80] },
  ] },
  'toe-squat-jump': { title: '踮著腳蹲，直接往上跳', frames: [{ t: 32, a: [-35, -20], l: [72, -38, 45] }, { ...AIR, up: 16 }] },
  'lj-cont': { title: '走兩步就跳，落地接著走下一輪', frames: [
    { t: 3, a: [-25, 10], A: [30, 55], l: [25, 15, 95], L: [-20, -35, 45], label: '1' },
    { t: 3, a: [30, 55], A: [-25, 10], l: [-20, -35, 45], L: [25, 15, 95], label: '2' },
    { t: 0, a: [-20, 30], A: [70, 130], l: [-8, -14, 25], L: [88, -5, 80], up: 16, label: '跳' },
  ] },
  'lj-land': { title: '腳往前伸，腳跟先到，臀部再跟上', frames: [
    { t: 30, a: [95, 95], l: [82, 62, 130], up: 22 },
    { t: 35, a: [60, 70], l: [80, 48, 125] },
    { t: 45, a: [70, 80], l: [100, -20, 90] },
  ] },
  'hj-back': { title: '背對桿子往上跳，肩膀先過，髖往上頂', frames: [
    { t: 22, a: [-30, -10], l: [50, -28, 90], x: 16, props: [{ kind: 'bar', x: -38, h: 48 }] },
    { t: -112, a: [-75, -75], l: [62, -25, 60], up: 38, x: 0, props: [{ kind: 'bar', x: -2, h: 48 }, { kind: 'mat', x: -28, h: 14, w: 60 }] },
  ] },
  'hurdle-under': { title: '蹲低從欄架下面鑽過去', frames: [
    { ...STAND, x: -16, props: [{ kind: 'hurdle', x: 34, h: 64 }] },
    { t: 62, a: [30, 60], l: [98, -28, 90], L: [40, -62, 40], x: 0, props: [{ kind: 'hurdle', x: 6, h: 64 }] },
  ] },
  plank: { title: '手肘在肩膀下面，身體一直線', frames: [{ t: 85, a: [0, 90], l: [-85, -85, 5], wide: true }] },
  'side-plank': { title: '側面撐，髖不要掉下去', frames: [{ t: 77, a: [0, 90], A: [180, 180], l: [-80, -80, -10], wide: true }] },
  'step-up': { title: '用上面那隻腳站上去', frames: [
    { t: 18, a: [0, 10], l: [82, 2, 90], L: [-6, -14, 70], x: -14, props: [box(24, 14, 40)] },
    { ...STAND, L: KNEE_UP, on: 24, x: 4, props: [box(24, 4, 44)] },
  ] },
  'hip-thrust': { title: '上背靠椅子，髖往上頂到身體水平', frames: [
    { t: -60, a: [35, 60], l: [132, 0, 90], x: 6, wide: true, props: [{ kind: 'bench', x: -32, h: 19, w: 26 }, { kind: 'plate', at: 'hip' }] },
    { t: -90, a: [70, 90], l: [90, 0, 90], x: 6, wide: true, props: [{ kind: 'bench', x: -28, h: 19, w: 26 }, { kind: 'plate', at: 'hip' }] },
  ] },
  'split-squat': { title: '一前一後站，直直往下蹲', frames: [{ t: 2, a: [3, 10], l: [22, 6, 90], L: [-18, -32, 45] }, { t: 5, a: [3, 10], l: [82, -4, 90], L: [-8, -82, 15] }] },
  'back-ext': { title: '趴著把胸口抬起來，再慢慢放下', frames: [{ t: 90, a: [80, 80], l: [-90, -90, -80], wide: true }, { t: 66, a: [70, 95], l: [-90, -90, -80], wide: true }] },
  ...STRENGTH_POSES,
};

export const poseOf = (id) => POSES[POSE_ALIASES[id] || id] || null;

const LEN = { torso: 30, arm: 14, fore: 13, thigh: 21, shin: 21, foot: 9 };
const HEAD = 6.5;
const rad = (d) => (d * Math.PI) / 180;
const go = ([x, y], deg, len) => [x + Math.sin(rad(deg)) * len, y + Math.cos(rad(deg)) * len];

/** 角度換成座標：地面 y = 0，往上是負的；整個人自動貼到地面（或 on 的高度）再抬高 up */
export function skeletonOf(frame) {
  const hip = [0, 0];
  const up = [Math.sin(rad(frame.t)), -Math.cos(rad(frame.t))];
  const shoulder = [up[0] * LEN.torso, up[1] * LEN.torso];
  const head = [up[0] * (LEN.torso + HEAD + 4), up[1] * (LEN.torso + HEAD + 4)];
  const arm = ([u, f]) => { const e = go(shoulder, u, LEN.arm); return [shoulder, e, go(e, f, LEN.fore)]; };
  const leg = ([th, sh, ft]) => { const k = go(hip, th, LEN.thigh); const a = go(k, sh, LEN.shin); return [hip, k, a, go(a, ft, frame.front ? 4 : LEN.foot)]; };
  const parts = {
    torso: [hip, shoulder], head: [head],
    armNear: arm(frame.a), armFar: arm(frame.A || frame.a), legNear: leg(frame.l), legFar: leg(frame.L || frame.l),
  };
  const all = Object.values(parts).flat();
  const low = Math.max(...all.map((p) => p[1]));
  const xs = all.map((p) => p[0]);
  const dx = (frame.x || 0) - (Math.min(...xs) + Math.max(...xs)) / 2;
  const dy = -low - (frame.on || 0) - (frame.up || 0);
  return Object.fromEntries(Object.entries(parts).map(([k, pts]) => [k, pts.map(([x, y]) => [x + dx, y + dy])]));
}

/** 這個動作要多高才畫得下 */
export const heightOf = (pose) => Math.ceil(Math.max(44, ...pose.frames.flatMap((f) => [
  -skeletonOf(f).head[0][1] + HEAD, ...(f.props || []).filter((x) => /^hand/.test(x.at || '')).map((x) => -skeletonOf(f)[x.at === 'handFar' ? 'armFar' : 'armNear'][2][1] + (x.r || 6) + 2), (f.props || []).some((x) => x.kind === 'sled') ? 16 - skeletonOf(f).legNear[3][1] : 0, ...Object.values(skeletonOf(f)).flat().map((q) => -q[1] + 3), ...(f.props || []).map((x) => (x.kind === 'wall' ? 104 : (x.h || 0) + 4)), f.label ? 104 : 0,
])));
