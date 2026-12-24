import { HOOPER_CHOICES } from './checkinConfig';

// 回報當下的 Hooper 判定。只看「這一次回報」填的四題，不拿舊資料或預設值補。

const HOOPER_MIN = Math.min(...HOOPER_CHOICES);
const HOOPER_MAX = Math.max(...HOOPER_CHOICES);

// 四題總分（4–20）達到此值即列為黃燈
export const HOOPER_YELLOW_TOTAL = 14;

function readScore(value) {
  const n = Number(value);
  return Number.isInteger(n) && n >= HOOPER_MIN && n <= HOOPER_MAX ? n : undefined;
}

/** 從回報 payload 取出四題分數；沒填或超出範圍的題目為 undefined */
export function readHooperFromPayload(payload = {}) {
  return {
    sleep: readScore(payload.hooperSleep),
    fatigue: readScore(payload.hooperFatigue),
    doms: readScore(payload.doms),
    stress: readScore(payload.hooperStress),
  };
}

export function isHooperComplete(hooper) {
  // null、空字串、0 都算沒填，不然會加出 0 分的總分
  return ['sleep', 'fatigue', 'doms', 'stress'].every((k) => readScore(hooper?.[k]) !== undefined);
}

/** 四題都有填才計算總分，否則回傳 null（不補值） */
export function hooperTotalOrNull(hooper) {
  if (!isHooperComplete(hooper)) return null;
  return hooper.sleep + hooper.fatigue + hooper.doms + hooper.stress;
}

/**
 * 回報當下的分級：紅旗優先；其次 Hooper 總分；Hooper 不完整時不據以判定黃燈。
 * （紅旗引擎的黃燈規則與準備度的統一判定留待 S7 處理。）
 */
export function computeCheckinTriage({ hasHardOverride = false, hooper } = {}) {
  const hooperTotal = hooperTotalOrNull(hooper);
  let triageLevel = 'green';
  if (hasHardOverride) triageLevel = 'red';
  else if (hooperTotal !== null && hooperTotal >= HOOPER_YELLOW_TOTAL) triageLevel = 'yellow';
  return { triageLevel, hooperTotal, hooperComplete: hooperTotal !== null };
}

/**
 * 要存回選手資料的 Hooper：本次四題完整才整組更新；不完整就保留原本的紀錄，
 * 避免把今天的部分答案和以前的答案（或預設值）混在一起。
 */
export function nextStoredHooper(previous, hooper, nowIso = new Date().toISOString()) {
  if (!isHooperComplete(hooper)) return previous || {};
  return { ...(previous || {}), ...hooper, updatedAt: nowIso };
}
