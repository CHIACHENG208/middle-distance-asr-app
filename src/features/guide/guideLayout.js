/** 教學框的位置怎麼算。純計算，不碰畫面，方便測試 */
export const GAP = 12;
const MIN_BOX = 56;
const PAD = 6;

/** 目標現在的位置放得下說明卡嗎？放得下就不要捲動畫面 */
export function fits(rect, region, vh, cardH) {
  const seen = rect.top >= region.top - 1 && rect.bottom <= region.bottom + 1;
  return seen && (vh - GAP - rect.bottom >= cardH + GAP || rect.top - GAP >= cardH + GAP);
}

/**
 * 圈起來的框和說明卡放哪裡。
 * rect：目標現在的位置；region：捲動區裡看得到的上下界；card：說明卡大小。
 * 先放下面，放不下放上面；都放不下就把框縮短，讓卡片不會蓋到正在講的東西。
 */
export function placeGuide({ rect, region, vw, vh, card, safeTop = 0 }) {
  const minTop = safeTop + GAP; // 說明卡不能放到狀態列和動態島下面
  const left = Math.max(GAP, Math.min(rect ? rect.left : (vw - card.width) / 2, vw - card.width - GAP));
  if (!rect) return { box: null, card: { left: Math.max(GAP, (vw - card.width) / 2), top: Math.max(minTop, (vh - card.height) * 0.35) } };
  const top = Math.max(PAD, Math.max(rect.top, region.top) - PAD);
  let bottom = Math.min(vh - PAD, Math.min(rect.bottom, region.bottom) + PAD);
  const box = { left: Math.max(PAD, rect.left - PAD), width: Math.min(rect.right + PAD, vw - PAD) - Math.max(PAD, rect.left - PAD), top };
  let cardTop;
  if (vh - GAP - bottom >= card.height + GAP) cardTop = bottom + GAP;
  else if (top - GAP - card.height >= minTop) cardTop = top - GAP - card.height;
  else {
    bottom = Math.max(top + MIN_BOX, vh - card.height - GAP * 2);
    cardTop = Math.min(bottom + GAP, vh - card.height - GAP);
  }
  return { box: { ...box, height: Math.max(0, bottom - top) }, card: { left, top: Math.max(minTop, cardTop) } };
}
