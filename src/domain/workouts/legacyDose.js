/**
 * 舊課表把組數和次數寫在動作名稱裡（「半蹲：4×8 (67%｜坐椅子控制深度)」）。這裡把一行拆成名稱、組數、次數、說明。
 * 寫法固定是「組×次」。一行裡有好幾個動作、或單位看不懂時不猜，回傳 null。
 */
const LINE = /^(?:\d+[.)]\s*)?([^：]+)：\s*(\d+)(?:–(\d+))?×(\d+)(?:–(\d+))?\s*(\/side|\/邊|m|sec|秒)?\s*((?:[（(][^（）()]*[）)]\s*)*)$/;
const UNIT = { '/side': 'per_side', '/邊': 'per_side', sec: 'seconds', 秒: 'seconds', m: 'm' };

export function readDoseLine(line) {
  const m = LINE.exec(String(line || '').trim());
  if (!m) return null;
  const [, name, sets, setsMax, reps, repsMax, unit, tail] = m;
  const pct = /[（(]\s*(?:約\s*)?(\d{2,3})(?:–\d+)?\s*%/.exec(tail);
  const notes = [...tail.matchAll(/[（(]([^（）()]*)[）)]/g)]
    .flatMap((x) => x[1].split('｜'))
    .map((x) => x.replace(/^執行提示：/, '').trim())
    .map((x) => x.replace(/^\d+(?:–\d+)?%(?:\s*RM)?(?:\s*\/\s*|$)/, ''))
    .filter(Boolean);
  // 只寫一個休息時間的才讀得準；寫範圍的留在說明裡
  const rest = notes.map((x) => /(?:^|，)休\s*~?(\d+)\s*min$/.exec(x)).find(Boolean);
  if (rest) notes.splice(0, notes.length, ...notes.map((x) => x.replace(rest[0], '')).filter(Boolean));
  if (setsMax) notes.unshift(`${sets}–${setsMax} 組`);
  return {
    name: name.trim(),
    sets: Number(sets),
    reps: Number(reps),
    repsText: repsMax ? `${reps}–${repsMax}` : '',
    unit: UNIT[unit] || 'reps',
    pct: pct ? Number(pct[1]) : null,
    restSec: rest ? Number(rest[1]) * 60 : null,
    note: notes.join('；'),
  };
}

/** 這一行自己寫了量，但拆不開（好幾個動作寫在一起） */
export const hasOwnDose = (line) => /[×x]\s*(?:\d|Hold)|\d\s*(?:趟|次|下|組|秒|圈|\/side|\/邊)/.test(String(line || ''));

const doseKey = (it) => `${it.sets}×${it.repsValue ?? it.value ?? it.reps ?? it.repsText}`;
/** 舊課表沒寫每個動作休多久；120 秒只是計算用的預設值，畫面不顯示 */
export const LEGACY_REST = 120;
export const showsRest = (it) => Number(it?.restSec) > 0 && !(it.restUnknown && Number(it.restSec) === LEGACY_REST);
/** 照原文顯示：量已經寫在名稱裡，後面不再補一個預設的組數 */
export const markAsWritten = (it) => ({ ...it, asWritten: doseKey(it) });
/** 教練之後改了組數或次數，就恢復正常顯示 */
export const isAsWritten = (it) => Boolean(it?.asWritten) && it.asWritten === doseKey(it);
