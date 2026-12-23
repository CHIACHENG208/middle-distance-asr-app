/** 側欄要用的幾個小判斷，抽出來才好測 */
const DIALOG = '[role="dialog"][aria-modal="true"], [data-modal-open]';

/** 有視窗開著，或正在打字時，方向鍵和 Esc 都不歸側欄管 */
export function panelKeyAllowed(target, doc = document) {
  const el = target || doc.activeElement;
  if (el && (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName || '') || el.isContentEditable)) return false;
  return !doc.querySelector(DIALOG);
}

const LEVEL_TEXT = { pain: '會痛', tight: '緊繃' };
/** injuryStatus 是一組部位：[{ part, level: 'normal' | 'tight' | 'pain', note }]，只挑出有狀況的 */
export function sorePartsOf(injuryStatus) {
  return (Array.isArray(injuryStatus) ? injuryStatus : [])
    .filter((x) => x?.part && LEVEL_TEXT[x.level])
    .map((x) => ({ part: x.part, level: x.level, text: `${x.part}${LEVEL_TEXT[x.level]}` }));
}

/** 目前名單順序裡的上一位、下一位；名單沒有這個人就不動 */
export function stepInOrder(order, id, delta) {
  const at = order.indexOf(id);
  return at < 0 || order.length < 2 ? id : order[(at + delta + order.length) % order.length];
}
