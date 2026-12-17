/**
 * 跳高助跑建議：選 9 或 11 步、填身高，就給標記位置和節奏，不用量每一步。
 *
 * 弧線固定 5 步（日本田協國中手冊 4–5 步、北谷的國高中講義 9–11 步中弧線 5 步）。
 * 弧線幾何沿用 highJumpApproach 的公式；步長用身高估計，是設計值，只當第一次試跑的位置，之後照落點微調。
 * 算出來的「往外」和美國高中教練建議的男 3.2–3.5m、女 2.9–3.2m 相近。
 */
import { computeApproach } from './highJumpApproach';

export const STEP_OPTIONS = [9, 11];
export const CURVE_STEPS = 5;
const CURVE_STEP_RATIO = 0.93; // 弧線平均步長 ÷ 身高（設計值；15 歲選手最後一步男 1.72m、女 1.58m）
const FINAL_STEP_ANGLE = 28; // 最後一步和橫桿的夾角（15 歲男 29、女 22 度）
// 直線每一步 ÷ 身高：一步比一步大（Dapena 2007：前段逐步加大加快）；比例是設計值
const STRAIGHT_RATIOS = { 4: [0.7, 0.8, 0.87, 0.92], 6: [0.65, 0.74, 0.81, 0.87, 0.91, 0.93] };
// 起跳點：離橫桿取 15 歲選手平均；沿橫桿往內參考靜岡田協（男 70、女 50cm 以上）
const TAKEOFF = { male: { alongCm: 70, awayCm: 77 }, female: { alongCm: 60, awayCm: 67 } };
export const HEIGHT_RANGE = { min: 130, max: 200 };

const RUN_SCALE = { min: 0.75, max: 1.25 }; // 實際直線總長 ÷ 身高估計，超出多半是量錯或步數算錯

const ZERO = { curveCm: 0, awayCm: 0, alongCm: 0 };

/** 身高估計的全程步長總和（公尺），也就是直線跑同樣步數大約會跑多遠 */
export function estimatedRun(steps, heightCm) {
  const straight = STRAIGHT_RATIOS[steps - CURVE_STEPS];
  if (!straight) return null;
  return ((straight.reduce((a, b) => a + b, 0) + CURVE_STEPS * CURVE_STEP_RATIO) * Number(heightCm)) / 100;
}

/**
 * runM（可不填）：直線跑同樣步數，從起跑腳尖到最後一步的距離。有量就用他自己的步長，等比例放大或縮小。
 * fix 是試跑後的微調（公分）：
 * curveCm 入彎那一步超過標記為正 → 只有起跑點往後移
 * awayCm  起跳離桿太近為正 → 全部標記往後移
 * alongCm 起跳太靠墊子中間為正 → 全部標記往外移
 */
export function presetApproach({ steps, heightCm, sex, runM = '', fix = ZERO }) {
  const h = heightCm === '' || heightCm == null ? NaN : Number(heightCm);
  const takeoff = TAKEOFF[sex];
  if (!STEP_OPTIONS.includes(Number(steps)) || !takeoff || !Number.isFinite(h)) return { status: 'missing' };
  if (h < HEIGHT_RANGE.min || h > HEIGHT_RANGE.max) return { status: 'invalid', message: `身高請填 ${HEIGHT_RANGE.min}–${HEIGHT_RANGE.max} cm。` };

  const measured = Number(runM) > 0;
  const stride = measured ? Number(runM) / estimatedRun(Number(steps), h) : 1;
  if (stride < RUN_SCALE.min || stride > RUN_SCALE.max) {
    return { status: 'invalid', message: `這個身高跑 ${steps} 步大約 ${estimatedRun(Number(steps), h).toFixed(1)} m，填的數字差太多。請確認步數和單位（公尺），或先清空。` };
  }

  const base = computeApproach({ curveSteps: CURVE_STEPS, stepCm: h * CURVE_STEP_RATIO * stride, angleDeg: FINAL_STEP_ANGLE, ...takeoff });
  if (base.status !== 'ok') return base;

  const straightSteps = steps - CURVE_STEPS;
  const lengths = STRAIGHT_RATIOS[straightSteps].map((r) => (r * h * stride) / 100);
  const dx = fix.alongCm / 100;
  const dy = fix.awayCm / 100;
  // 標記移動後，起跳點會回到建議位置；弧線上的腳印按進度銜接
  const bend = (p, done) => ({ ...p, x: p.x + dx * (1 - done), y: p.y + dy * (1 - done) });
  const startY = base.curveY + lengths.reduce((a, b) => a + b, 0) + dy + fix.curveCm / 100;
  // 圖上直線段腳印按比例分配，最後一步落在入彎點
  const total = lengths.reduce((a, b) => a + b, 0);
  const scale = (startY - (base.curveY + dy)) / total;
  let y = startY;
  const straight = lengths.map((len) => ({ x: base.curveX + dx, y: (y -= len * scale), part: 'straight' }));

  return {
    ...base,
    straightSteps, totalSteps: Number(steps),
    curveX: base.curveX + dx, curveY: base.curveY + dy,
    startX: base.curveX + dx, startY,
    guide: bend(base.guide, 0),
    measured, finalStepDeg: FINAL_STEP_ANGLE,
    contacts: [...straight, ...base.contacts.map((p, i) => bend(p, (i + 1) / CURVE_STEPS))],
  };
}

/** 兩支立柱的距離：規則是 4.00–4.04m */
export const POST_GAP = 4;

/**
 * 近端立柱到標記的「距離＋角度」，以及不用量角器的兩條皮尺量法。
 * 角度從橫桿往外的延長線起算；立柱之間的距離預設 4m。
 */
export function markPolar(x, y, postGap = POST_GAP) {
  return {
    distance: Math.hypot(x, y),
    angleDeg: (Math.atan2(y, x) * 180) / Math.PI,
    farDistance: Math.hypot(x + postGap, y),
  };
}

/**
 * 選手檔案 → 計算用的資料。檔案的身高、性別優先，長高後打開就會重算；教練微調過的數字保留。
 * heightChanged：上次存的身高和現在不同時，回傳舊身高，提醒教練重新試跑。
 */
export function presetFormOf(athlete) {
  const saved = athlete?.specialtyMetrics?.techMarks?.highJump?.preset || {};
  const fileSex = ['male', 'female'].includes(athlete?.sex) ? athlete.sex : '';
  const fileHeight = Number(athlete?.heightCm) > 0 ? athlete.heightCm : '';
  return {
    form: {
      steps: 9, takeoffFoot: 'left', runM: '', fix: ZERO, speed: 'normal', ...saved,
      sex: fileSex || saved.sex || '', heightCm: fileHeight || saved.heightCm || '',
    },
    heightChanged: fileHeight && saved.heightCm && Number(saved.heightCm) !== Number(fileHeight) ? Number(saved.heightCm) : null,
  };
}

/**
 * 每一步踩地之間的秒數（第 1 步到最後一步）。
 * 最後三步的比例依 7 名世界決賽男選手：約 0.27 秒接 0.19 秒（Nicholson 2024 的觸地加騰空時間），
 * 也就是「噠—噠噠」；前面逐步加快和整體快慢是設計值。
 */
export const RHYTHM_SPEEDS = [
  { id: 'slow', label: '慢', scale: 1.15 },
  { id: 'normal', label: '中', scale: 1 },
  { id: 'fast', label: '快', scale: 0.92 },
];
const STRAIGHT_GAPS = { 4: [0.38, 0.35, 0.33], 6: [0.42, 0.39, 0.37, 0.35, 0.33] };
const CURVE_GAPS = [0.31, 0.3, 0.29, 0.28, 0.2];

export function rhythmOf(steps, speed = 'normal') {
  const straight = STRAIGHT_GAPS[steps - CURVE_STEPS];
  if (!straight) return null;
  const { scale } = RHYTHM_SPEEDS.find((s) => s.id === speed) || RHYTHM_SPEEDS[1];
  let at = 0;
  return [0, ...straight, ...CURVE_GAPS].map((gap, i) => {
    at += gap * scale;
    const curveStep = i + 1 - (steps - CURVE_STEPS);
    return { step: i + 1, at, count: curveStep > 0 ? curveStep : i + 1, part: curveStep > 0 ? 'curve' : 'straight', last3: i >= steps - 3, takeoffFoot: (steps - 1 - i) % 2 === 0 };
  });
}
