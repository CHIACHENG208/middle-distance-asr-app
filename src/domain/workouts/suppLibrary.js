/** 補強的整組與名稱；只有教練編輯課表時用得到 */
import { SUPP_SETS } from '../../data/suppExercises';
import { suppExercises, toItem } from '../../data/exerciseLibrary';

const TITLE = { basic: '基本操', band: '拉力帶補強', loop: '環形短拉力帶', isowall: '等長推牆' };
const MIXED = '彈力帶補強';
const AUTO = new Set([MIXED, ...Object.values(TITLE)]);
const patternOf = (id) => suppExercises().find((x) => x.id === id)?.pattern;
/** 只有一類就用那一類當名稱；教練自己取過名字就不動 */
export function suppTitle(items = [], current = '') {
  if (current && !AUTO.has(current)) return current;
  const kinds = [...new Set(items.filter((it) => String(it?.name || '').trim()).map((it) => patternOf(it.exerciseId) || ''))];
  return (kinds.length === 1 && TITLE[kinds[0]]) || MIXED;
}

export const suppSetItems = (setId) => {
  const list = suppExercises();
  return (SUPP_SETS.find((s) => s.id === setId)?.picks || []).map((id) => toItem(list.find((x) => x.id === id)));
};
