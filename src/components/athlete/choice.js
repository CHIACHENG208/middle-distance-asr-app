/** 選手端所有「點一個」的按鈕共用同一種樣子：選到就是主題色。綠色只留給「做完了」 */
export const choice = (active, extra = '') =>
  `min-h-11 rounded-xs border font-bold transition disabled:opacity-40 ${active ? 'border-track bg-track text-white' : 'border-line bg-surface text-ink hover:border-ink'} ${extra}`;
