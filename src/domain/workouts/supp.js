/** 平常的補強（基本操、拉力帶、環形短拉力帶、等長推牆）：一行一個動作，另外記用什麼帶子、多重 */
import { cutCount } from '../../engine/core/fatigueReduction';
import { moveDose, moveText } from './moves';

export const SUPP_EQUIP = [
  { id: '', label: '徒手' },
  { id: 'band', label: '拉力帶' },
  { id: 'loop', label: '環形短拉力帶' },
];
export const BAND_LEVELS = ['輕', '中', '重'];

const named = (items = []) => items.filter((it) => String(it?.name || '').trim());
const LABEL = Object.fromEntries(SUPP_EQUIP.map((e) => [e.id, e.label]));
/** 「拉力帶（中）」；教練沒寫輕重就只寫帶子，徒手不寫 */
export const equipText = (it) => (it?.equip && LABEL[it.equip] ? `${LABEL[it.equip]}${it.band ? `（${it.band}）` : ''}` : '');

/** 整段用同一種帶子時，帶子寫在最上面一次就好；混著用才每一列寫 */
export function sameEquip(items = []) {
  const kinds = new Set(named(items).map(equipText));
  return kinds.size === 1 ? [...kinds][0] : null;
}

export const suppText = (it) => [moveText(it), equipText(it)].filter(Boolean).join('，');

/** 一行寫完整段：同一種帶子只寫一次 */
export function suppLine(items = []) {
  const groups = new Map();
  for (const it of named(items)) {
    const key = equipText(it);
    groups.set(key, [...(groups.get(key) || []), moveText(it)]);
  }
  return [...groups].map(([key, list]) => `${key ? `${key}：` : ''}${list.join('、')}`).join('；');
}

/** 疲勞的時候組數打 75 折，至少一組 */
export const suppDose = (it, reduced = false) => moveDose(reduced ? { ...it, sets: cutCount(Number(it.sets) || 1) } : it);
