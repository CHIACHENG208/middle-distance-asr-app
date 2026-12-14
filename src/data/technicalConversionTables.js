/**
 * 田徑專項技術訓練換算常數表 (v3.2)
 * 涵蓋：欄架高度／96% & 94% 欄間距表、跳高 4/6/8/10 步弧線丈量表、
 *       跳遠／三級跳 18 步逐一步長模型與 Fly 10m 飛躍跑速度對照表
 */

// ==========================================
// 一、欄架（Hurdles）高度與距離換算資料
// ==========================================

export const HURDLE_HEIGHTS = [
  { level: 1, inches: 30, cm: 76.2, formula: '2.54 × 30 = 76.2', note: '女子 400m 欄／國女 100m 欄基準' },
  { level: 2, inches: 33, cm: 83.8, formula: '2.54 × 33 = 83.82 ≒ 83.8', note: '修正原標註 84.0；公開女 100m 欄' },
  { level: 3, inches: 36, cm: 91.4, formula: '2.54 × 36 = 91.44 ≒ 91.4', note: '國男 110m 欄／男子 400m 欄' },
  { level: 4, inches: 39, cm: 99.1, formula: '2.54 × 39 = 99.06 ≒ 99.1', note: '修正原標註 99.0；高男／U20 110m 欄' },
  { level: 5, inches: 42, cm: 106.7, formula: '2.54 × 42 = 106.68 ≒ 106.7', note: '公開男 110m 欄最高標準' },
];

export const HURDLE_110M_STANDARD = {
  yards: 10,
  cm: 914,
  meters: 9.14,
  formula: '10 × 3 呎/碼 × 12 吋/呎 × 2.54 公分/吋 = 914 cm = 9.14 m',
};

export const HURDLE_EVENT_STANDARDS = [
  { event: '國女 100m 欄', heightLevel: 1, heightCm: 76.2, toFirstM: 13.0, betweenM: 8.5, hurdles: 10 },
  { event: '公開／高女 100m 欄', heightLevel: 2, heightCm: 83.8, toFirstM: 13.0, betweenM: 8.5, hurdles: 10 },
  { event: '國男 110m 欄', heightLevel: 3, heightCm: 91.4, toFirstM: 13.72, betweenM: 9.14, hurdles: 10 },
  { event: '高男 110m 欄', heightLevel: 4, heightCm: 99.1, toFirstM: 13.72, betweenM: 9.14, hurdles: 10 },
  { event: '公開男 110m 欄', heightLevel: 5, heightCm: 106.7, toFirstM: 13.72, betweenM: 9.14, hurdles: 10 },
  { event: '女子 400m 欄', heightLevel: 1, heightCm: 76.2, toFirstM: 45.0, betweenM: 35.0, hurdles: 10 },
  { event: '男子 400m 欄', heightLevel: 3, heightCm: 91.4, toFirstM: 45.0, betweenM: 35.0, hurdles: 10 },
];

// 速度百分比 → 目標步幅模式 (13–17 步) → 實際練習步數 (9–17 步) → 欄間距 (m)
export const HURDLE_SPACING_METERS = {
  // 待補齊：原檔案 98% 僅有空白底圖，未擷取到數值，預留鍵值供後續直接填入
  98: null,
  96: {
    13: { 9: 24.13, 10: 26.5, 11: 28.86, 12: 31.22, 13: 33.6 },
    14: { 9: 22.67, 10: 24.86, 11: 27.06, 12: 29.26, 13: 31.46, 14: 33.6 },
    15: { 9: 21.31, 10: 23.36, 11: 25.41, 12: 27.46, 13: 29.5, 14: 31.55, 15: 33.6 },
    16: { 9: 20.16, 10: 22.08, 11: 24.0, 12: 25.92, 13: 27.84, 14: 29.76, 15: 31.68, 16: 33.6 },
    17: { 9: 19.14, 10: 20.95, 11: 22.76, 12: 24.56, 13: 26.37, 14: 28.18, 15: 29.99, 16: 31.79, 17: 33.6 },
  },
  94: {
    13: { 9: 23.63, 10: 25.94, 11: 28.26, 12: 30.57, 13: 32.9 },
    14: { 9: 22.19, 10: 24.35, 11: 26.5, 12: 28.65, 13: 30.8, 14: 32.9 },
    15: { 9: 20.87, 10: 22.87, 11: 24.88, 12: 26.88, 13: 28.89, 14: 30.89, 15: 32.9 },
    16: { 9: 19.74, 10: 21.62, 11: 23.5, 12: 25.38, 13: 27.26, 14: 29.14, 15: 31.02, 16: 32.9 },
    17: { 9: 18.74, 10: 20.51, 11: 22.28, 12: 24.05, 13: 25.82, 14: 27.59, 15: 29.36, 16: 31.13, 17: 32.9 },
  },
};

export const HURDLE_STRIDE_PATTERNS = [13, 14, 15, 16, 17];
export const HURDLE_PRACTICE_STEPS = [9, 10, 11, 12, 13, 14, 15, 16, 17];

// ==========================================
// 二、跳高（High Jump）助跑步數與弧線距離換算表
// ==========================================

export const HIGH_JUMP_APPROACH_DATA = {
  takeoffMidlineOffset: {
    women: 0.65,
    men: 0.85,
  },
  heightBrackets: [
    { id: '1.56-1.65', min: 1.56, max: 1.65 },
    { id: '1.66-1.75', min: 1.66, max: 1.75 },
    { id: '1.76-1.85', min: 1.76, max: 1.85 },
    { id: '1.86-1.95', min: 1.86, max: 1.95 },
    { id: '1.96-2.05', min: 1.96, max: 2.05 },
    { id: '2.06-2.15', min: 2.06, max: 2.15 },
    { id: '2.16-2.25', min: 2.16, max: 2.25 },
    { id: '2.26-2.35', min: 2.26, max: 2.35 },
  ],
  bySteps: {
    10: [
      { radius: 5.4, out: 3.4, back: 17.1 },
      { radius: 5.5, out: 3.5, back: 17.42 },
      { radius: 5.6, out: 3.6, back: 17.74 },
      { radius: 5.7, out: 3.7, back: 18.05 },
      { radius: 5.8, out: 3.8, back: 18.37 }, // 依原 Excel 表數值 3.8
      { radius: 5.9, out: 3.9, back: 18.69 },
      { radius: 6.0, out: 4.0, back: 19.0 },
      { radius: 6.1, out: 4.1, back: 19.32 },
    ],
    8: [
      { radius: 5.1, out: 3.1, back: 13.0 },
      { radius: 5.2, out: 3.2, back: 13.24 },
      { radius: 5.3, out: 3.3, back: 13.48 },
      { radius: 5.4, out: 3.4, back: 13.72 },
      { radius: 5.5, out: 3.5, back: 13.96 },
      { radius: 5.6, out: 3.6, back: 14.2 },
      { radius: 5.7, out: 3.7, back: 14.44 },
      { radius: 5.8, out: 3.8, back: 14.68 },
    ],
    6: [
      { radius: 4.6, out: 2.6, back: 8.77 },
      { radius: 4.7, out: 2.7, back: 8.94 },
      { radius: 4.8, out: 2.8, back: 9.1 },
      { radius: 4.9, out: 2.9, back: 9.26 },
      { radius: 5.0, out: 3.0, back: 9.42 },
      { radius: 5.0, out: 3.0, back: 9.59 },
      { radius: 5.1, out: 3.1, back: 9.75 },
      { radius: 5.2, out: 3.2, back: 9.91 },
    ],
    4: [
      { radius: 4.0, out: 2.0, back: 5.03 },
      { radius: 4.0, out: 2.0, back: 5.12 },
      { radius: 4.1, out: 2.1, back: 5.22 },
      { radius: 4.2, out: 2.2, back: 5.31 },
      { radius: 4.3, out: 2.3, back: 5.4 },
      { radius: 4.3, out: 2.3, back: 5.5 },
      { radius: 4.4, out: 2.4, back: 5.59 },
      { radius: 4.5, out: 2.5, back: 5.68 },
    ],
  },
};

export const HIGH_JUMP_KEY_MARKS = [
  { id: 'start', code: 'START', label: '起跑點 (Start)', desc: '助跑起點，直線穩定加速並建立節奏進入弧線。' },
  { id: 'mid', code: 'MARK 2', label: '助跑第二標記 (Mid Approach)', desc: '弧線中央檢查點，用於核對路線半徑與身體內傾角。' },
  { id: 'transition', code: 'TRANSITION', label: '轉折點 (Transition Step)', desc: '直線轉弧線之重心轉換，外側腳支撐並順勢導入弧線。' },
  { id: 'penultimate', code: 'PEN-ULTIMATE', label: '準備起跳區 (Pen-Ultimate)', desc: '倒數第 2 步維持跑在弧線上、重心微降，不可提前切直線。' },
];

export const HIGH_JUMP_LEVEL_TIERS = [
  { label: '初學者', range: '1.40m – 1.60m', suggestedSteps: 6 },
  { label: '進階者', range: '1.70m – 1.90m', suggestedSteps: 8 },
  { label: '高階者', range: '2.00m 以上', suggestedSteps: 10 },
];

export const HIGH_JUMP_ERROR_CHECKS = [
  { id: 'rhythm_unstable', label: '助跑節奏不穩' },
  { id: 'takeoff_timing', label: '起跳點提早或過晚' },
  { id: 'no_arch', label: '過桿身體未拱形' },
  { id: 'head_drop', label: '頭部過早低下' },
];

// ==========================================
// 三、跳遠／三級跳（Long Jump / Triple Jump）18 步模型與 Fly 10 速度對照表
// ==========================================

export const LONG_JUMP_ZONES = [
  { id: 'zone1', label: 'ZONE 1 加速區', sheetSteps: '第 1–5 步', briefSteps: '1–6 步', gct: '0.10–0.12s', desc: '積極推蹬加速，由起跑點建立節奏' },
  { id: 'zone2', label: 'ZONE 2 飄浮跑區', sheetSteps: '第 6–10 步', briefSteps: '7–12 步', gct: '0.09–0.11s', desc: '維持可控制之最高助跑速度' },
  { id: 'zone3', label: 'ZONE 3 起跳準備區', sheetSteps: '第 11–18 步', briefSteps: '13–18 步', gct: '~0.12s', desc: '第 14 步為 MARK，第 15–18 步為倒數 4 步教練檢查區' },
];

export const LONG_JUMP_APPROACH_MODELS = [
  // Group A: 5.64m - 6.64m（偏女子／青少級距）
  {
    id: '5.64-6.09',
    group: 'A',
    ljMin: 5.64,
    ljMax: 6.09,
    tjRef: 12.69,
    coachesCheck: 7.36,
    strideLengths: [1.06, 1.21, 1.36, 1.49, 1.61, 1.71, 1.79, 1.87, 1.92, 1.93, 1.94, 1.95, 1.95, 1.93, 1.89, 1.84, 1.79, 1.84],
  },
  {
    id: '6.10-6.39',
    group: 'A',
    ljMin: 6.1,
    ljMax: 6.39,
    tjRef: 13.72,
    coachesCheck: 7.68,
    strideLengths: [1.14, 1.29, 1.44, 1.57, 1.69, 1.79, 1.87, 1.95, 2.0, 2.01, 2.02, 2.03, 2.03, 2.01, 1.97, 1.92, 1.87, 1.92],
  },
  {
    id: '6.40-6.54',
    group: 'A',
    ljMin: 6.4,
    ljMax: 6.54,
    tjRef: 14.4,
    coachesCheck: 7.88,
    strideLengths: [1.19, 1.34, 1.49, 1.62, 1.74, 1.84, 1.92, 2.0, 2.05, 2.06, 2.07, 2.08, 2.08, 2.06, 2.02, 1.97, 1.92, 1.97],
  },
  {
    id: '6.55-6.64',
    group: 'A',
    ljMin: 6.55,
    ljMax: 6.64,
    tjRef: 14.73,
    coachesCheck: 8.0,
    strideLengths: [1.22, 1.37, 1.52, 1.65, 1.77, 1.87, 1.95, 2.03, 2.08, 2.09, 2.1, 2.11, 2.11, 2.09, 2.05, 2.0, 1.95, 2.0],
  },
  // Group B: 7.30m - 8.34m（偏男子／高階級距）
  {
    id: '7.30-7.44',
    group: 'B',
    ljMin: 7.3,
    ljMax: 7.44,
    tjRef: 16.42,
    coachesCheck: 8.52,
    strideLengths: [1.28, 1.46, 1.61, 1.74, 1.86, 1.96, 2.05, 2.13, 2.19, 2.22, 2.23, 2.24, 2.24, 2.22, 2.18, 2.13, 2.08, 2.13],
  },
  {
    id: '7.45-7.59',
    group: 'B',
    ljMin: 7.45,
    ljMax: 7.59,
    tjRef: 16.76,
    coachesCheck: 8.64,
    strideLengths: [1.31, 1.49, 1.64, 1.77, 1.89, 1.99, 2.08, 2.16, 2.22, 2.25, 2.26, 2.27, 2.27, 2.25, 2.21, 2.16, 2.11, 2.16],
  },
  {
    id: '7.75-7.89',
    group: 'B',
    ljMin: 7.75,
    ljMax: 7.89,
    tjRef: 17.4,
    coachesCheck: 8.76,
    strideLengths: [1.34, 1.52, 1.67, 1.8, 1.92, 2.02, 2.11, 2.19, 2.25, 2.28, 2.29, 2.3, 2.3, 2.28, 2.24, 2.19, 2.14, 2.19],
  },
  {
    id: '7.90-8.04',
    group: 'B',
    ljMin: 7.9,
    ljMax: 8.04,
    tjRef: 17.7,
    coachesCheck: 8.96,
    strideLengths: [1.39, 1.57, 1.72, 1.85, 1.97, 2.07, 2.16, 2.24, 2.3, 2.33, 2.34, 2.35, 2.35, 2.33, 2.29, 2.24, 2.19, 2.24],
  },
  {
    id: '8.05-8.19',
    group: 'B',
    ljMin: 8.05,
    ljMax: 8.19,
    tjRef: 18.0,
    coachesCheck: 9.08,
    strideLengths: [1.42, 1.6, 1.75, 1.88, 2.0, 2.1, 2.19, 2.27, 2.33, 2.36, 2.37, 2.38, 2.38, 2.36, 2.32, 2.27, 2.22, 2.27],
  },
  {
    id: '8.20-8.34',
    group: 'B',
    ljMin: 8.2,
    ljMax: 8.34,
    tjRef: null,
    coachesCheck: 9.16,
    // 採單步步長陣列即時加總：第 14 步為 29.67m、全程為 38.83m（修正原 Excel 累計多 0.01m 誤差）
    strideLengths: [1.44, 1.62, 1.77, 1.9, 2.02, 2.12, 2.21, 2.29, 2.35, 2.38, 2.39, 2.4, 2.4, 2.38, 2.34, 2.29, 2.24, 2.29],
  },
];

export const JUMP_FLY10_SPEED_TABLE = [
  { ljMin: 5.64, ljMax: 5.9, tjRef: 12.69, fly10: 1.22, velocity: 8.2 },
  { ljMin: 5.91, ljMax: 6.09, tjRef: 13.2975, fly10: 1.17, velocity: 8.55 },
  { ljMin: 6.1, ljMax: 6.39, tjRef: 13.725, fly10: 1.1, velocity: 9.09 },
  { ljMin: 6.4, ljMax: 6.54, tjRef: 14.4, fly10: 1.07, velocity: 9.35 },
  { ljMin: 6.55, ljMax: 6.64, tjRef: 14.7375, fly10: 1.05, velocity: 9.52 },
  { ljMin: 7.0, ljMax: 7.14, tjRef: 15.75, fly10: 1.01, velocity: 9.9 },
  { ljMin: 7.15, ljMax: 7.29, tjRef: 16.0875, fly10: 0.98, velocity: 10.2 },
  { ljMin: 7.3, ljMax: 7.44, tjRef: 16.425, fly10: 0.97, velocity: 10.31 },
  { ljMin: 7.45, ljMax: 7.59, tjRef: 16.7625, fly10: 0.95, velocity: 10.58 },
  { ljMin: 7.75, ljMax: 7.89, tjRef: 17.4375, fly10: 0.93, velocity: 10.76 },
  { ljMin: 7.9, ljMax: 8.04, tjRef: 17.775, fly10: 0.91, velocity: 11.05 },
  { ljMin: 8.05, ljMax: 8.19, tjRef: 18.0, fly10: 0.9, velocity: 11.11 },
];
