import NumberInput from '../../../components/common/NumberInput';
import { useState } from 'react';
import { ArrowDown, ArrowUp, ClipboardPaste, Plus, Trash2 } from 'lucide-react';
import { EXERCISES } from '../../../data/exerciseLibrary';
import { MOVE_UNITS, movesFromText, newMove, summarizeMoves } from '../moves';

const WARM = EXERCISES.filter((x) => x.type === 'moves');
const BOX = 'h-10 rounded-xs border border-line bg-paper text-ink';
const num = (e) => Math.max(0, Number(e.target.value) || 0);

/** 熱身、活動、收操：一行一個動作 */
export default function MovesBlockEditor({ block, onChange }) {
  const [paste, setPaste] = useState(null);
  const items = block.items || [];
  const setItems = (next) => onChange({ ...block, items: next });
  const set = (i, partial) => setItems(items.map((it, k) => (k === i ? { ...it, ...partial } : it)));
  const rename = (i, name) => {
    const x = WARM.find((w) => w.name === name);
    set(i, x ? { name, sets: x.sets, amount: x.reps, unit: x.unit, run: Boolean(x.run), cue: x.cue || '' } : { name });
  };
  const move = (i, d) => {
    const next = [...items];
    [next[i], next[i + d]] = [next[i + d], next[i]];
    setItems(next);
  };
  const sum = summarizeMoves(items);
  return (
    <div className="space-y-2.5 text-xs num-precision">
      <datalist id={`mv-${block.id}`}>{WARM.map((w) => <option key={w.id} value={w.name} />)}</datalist>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-muted">約 <strong className="text-ink">{sum.minutes}</strong> 分{sum.meters > 0 && <>，跑 <strong className="text-ink">{sum.meters}</strong> 公尺（算進跑量）</>}</span>
        <button type="button" onClick={() => setPaste((v) => (v === null ? '' : null))} className="inline-flex h-10 items-center gap-1 rounded-xs border border-line bg-surface px-2.5 font-bold text-ink hover:border-track"><ClipboardPaste className="h-3.5 w-3.5 text-track" />貼上文字</button>
      </div>
      {paste !== null && (
        <div className="flex gap-1.5">
          <input type="text" autoFocus aria-label="熱身文字" value={paste} onChange={(e) => setPaste(e.target.value)} placeholder="例：慢跑 800m + 擺腿 10下 + 3×60m 漸速跑" className={`${BOX} min-w-0 flex-1 bg-surface px-2.5`} />
          <button type="button" disabled={!paste.trim()} onClick={() => { setItems([...items.filter((it) => it.name.trim()), ...movesFromText(paste)]); setPaste(null); }} className="h-10 rounded-xs bg-ink px-3 font-bold text-white disabled:opacity-40">加入</button>
        </div>
      )}
      <ul className="divide-y divide-line rounded-xs border border-line bg-surface">
        {items.map((it, i) => (
          <li key={it.id || i} className="space-y-2 p-2.5">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-2">
              <input type="text" list={`mv-${block.id}`} aria-label={`第 ${i + 1} 個動作`} value={it.name} onChange={(e) => rename(i, e.target.value)} placeholder="動作名稱（如：擺腿）" className={`${BOX} min-w-[10rem] max-w-xs flex-1 px-2 font-bold`} />
              <span className="flex items-center gap-1 text-muted"><NumberInput min="1" aria-label="組數" value={it.sets} onChange={(e) => set(i, { sets: Math.max(1, num(e)) })} className={`${BOX} w-12 px-1 text-center font-mono`} />組</span>
              <span className="flex items-center">
                <NumberInput min="0" aria-label="量" value={it.amount} onChange={(e) => set(i, { amount: num(e) })} className={`${BOX} w-16 rounded-r-none px-1 text-center font-mono font-bold`} />
                <select aria-label="單位" value={it.unit} onChange={(e) => set(i, { unit: e.target.value })} className={`${BOX} w-[4.5rem] rounded-l-none border-l-0 px-1`}>{MOVE_UNITS.map((u) => <option key={u.id} value={u.id}>{u.label}</option>)}</select>
              </span>
              {it.unit !== 'reps' && it.unit !== 'per_side' && (
                <label className="inline-flex min-h-10 items-center gap-1.5 font-bold text-ink"><input type="checkbox" checked={Boolean(it.run)} onChange={(e) => set(i, { run: e.target.checked })} className="accent-[#C83E2B]" />算跑量</label>
              )}
              <span className="ml-auto flex">
                {[['上移', ArrowUp, () => move(i, -1), i === 0], ['下移', ArrowDown, () => move(i, 1), i === items.length - 1], ['刪除', Trash2, () => setItems(items.filter((_, k) => k !== i)), false]].map(([label, Icon, run, off]) => (
                  <button key={label} type="button" aria-label={`${label}${it.name || `第 ${i + 1} 個動作`}`} disabled={off} onClick={run} className="flex h-10 w-9 items-center justify-center text-muted hover:text-track disabled:opacity-30"><Icon className="h-3.5 w-3.5" /></button>
                ))}
              </span>
            </div>
            <input type="text" aria-label="做法" value={it.cue || ''} onChange={(e) => set(i, { cue: e.target.value })} placeholder="做法提醒（可不填）" className={`${BOX} w-full max-w-md px-2`} />
          </li>
        ))}
        {!items.length && <li className="p-3 text-muted">還沒有動作。</li>}
      </ul>
      <button type="button" onClick={() => setItems([...items, newMove()])} className="inline-flex h-10 items-center gap-1 rounded-xs border border-dashed border-line bg-surface px-3 font-bold text-ink hover:border-track"><Plus className="h-3.5 w-3.5 text-track" />加一個動作</button>
    </div>
  );
}
