/**
 * 練前快填：三個按鈕都要自己答完四題，系統不補任何數字。
 * mode：'ok' 可以練，沒有痛｜'tired' 有點累，再問有沒有哪裡痛｜'pain' 有地方痛，先問痛再問四題
 */
import { BONE_CHECK_SITES } from '../pain/painCatalog';
import { ANSWER_KEYS } from './dailyChecks';

export const EMPTY_PRE_CHECK = { hooper: {}, hasPain: null, siteCode: '', painNrs: null };

const answered = (hooper) => ANSWER_KEYS.filter((k) => Number.isInteger(hooper?.[k]) && hooper[k] >= 1 && hooper[k] <= 5).length;
export const painAsked = (mode, form) => mode === 'pain' || (mode === 'tired' && form.hasPain === true);

/** 還差幾題。0 才能送出 */
export function preCheckMissing(mode, form) {
  if (!mode) return ANSWER_KEYS.length;
  let left = ANSWER_KEYS.length - answered(form.hooper);
  if (mode === 'tired' && form.hasPain === null) left += 1;
  if (painAsked(mode, form)) left += (form.siteCode ? 0 : 1) + (form.painNrs ? 0 : 1);
  return left;
}

/** 要存的內容。四題就是選手按的，一個都不改 */
export function preCheckDraft(mode, form, date) {
  const hasPain = painAsked(mode, form);
  const redflags = {};
  if (hasPain && (BONE_CHECK_SITES.has(form.siteCode) || form.painNrs >= 6)) {
    if (form.siteCode === 'hamstring') redflags.hamstringAcutePull = true;
    else redflags.focalBoneTendernessLt5cm = true;
  }
  return { date, hooper: Object.fromEntries(ANSWER_KEYS.map((k) => [k, form.hooper[k]])), hasPain, redflags };
}
