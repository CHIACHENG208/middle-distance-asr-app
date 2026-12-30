import NumberInput from '../../../components/common/NumberInput';
import { ArrowDown, ArrowUp, Trash2 } from 'lucide-react';
import { MOVE_UNITS } from '../../../domain/workouts/moves';

export const BOX = 'h-10 rounded-xs border border-line bg-paper text-ink';
const num = (e) => Math.max(0, Number(e.target.value) || 0);

/** 熱身和補強共用的一列：名稱、幾組、量、單位、做法。children 放各自多出來的欄位 */
export default function MoveRow({ it, i, count, listId, placeholder, onSet, onRename, onMove, onRemove, children = null }) {
  return (
    <li data-row={it.id} className="bg-surface px-2.5 pb-1 pt-2 first:rounded-t-xs last:rounded-b-xs">
      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1.5">
        <input type="text" list={listId} aria-label={`第 ${i + 1} 個動作`} value={it.name} onChange={(e) => onRename(e.target.value)} placeholder={placeholder} className={`${BOX} min-w-[9rem] flex-1 px-2 font-bold sm:max-w-xs`} />
        <span className="order-2 flex items-center gap-1 text-muted sm:order-none"><NumberInput min="1" aria-label="組數" value={it.sets} onChange={(e) => onSet({ sets: Math.max(1, num(e)) })} className={`${BOX} w-11 px-1 text-center font-mono`} />組</span>
        <span className="order-2 flex items-center sm:order-none">
          <NumberInput min="0" aria-label="量" value={it.amount} onChange={(e) => onSet({ amount: num(e) })} className={`${BOX} w-12 rounded-r-none px-1 text-center font-mono font-bold sm:w-16`} />
          <select aria-label="單位" value={it.unit} onChange={(e) => onSet({ unit: e.target.value })} className={`${BOX} w-[4.25rem] rounded-l-none border-l-0 px-1`}>{MOVE_UNITS.map((u) => <option key={u.id} value={u.id}>{u.label}</option>)}</select>
        </span>
        {children && <span className="order-2 min-w-0 flex-1 basis-[6.5rem] sm:order-none sm:flex-none sm:basis-auto">{children}</span>}
        <span className="order-1 ml-auto flex sm:order-last">
          {[['上移', ArrowUp, () => onMove(-1), i === 0], ['下移', ArrowDown, () => onMove(1), i === count - 1], ['刪除', Trash2, onRemove, false]].map(([label, Icon, run, off]) => (
            <button key={label} type="button" aria-label={`${label}${it.name || `第 ${i + 1} 個動作`}`} disabled={off} onClick={run} className="flex h-10 w-9 items-center justify-center text-muted hover:text-track disabled:opacity-30"><Icon className="h-3.5 w-3.5" /></button>
          ))}
        </span>
      </div>
      <input type="text" aria-label="做法" value={it.cue || ''} onChange={(e) => onSet({ cue: e.target.value })} placeholder="做法提醒（可不填）" className="h-9 w-full rounded-xs border border-transparent bg-transparent px-2 text-muted focus:border-line focus:bg-paper focus:text-ink" />
    </li>
  );
}

/** 上下移、刪除、改一列：兩個編輯畫面共用 */
export const rowsOf = (items, setItems) => ({
  set: (i, partial) => setItems(items.map((it, k) => (k === i ? { ...it, ...partial } : it))),
  move: (i, d) => {
    const next = [...items];
    [next[i], next[i + d]] = [next[i + d], next[i]];
    setItems(next);
  },
  remove: (i) => setItems(items.filter((_, k) => k !== i)),
});
