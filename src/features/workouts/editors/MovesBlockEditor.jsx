import { useState } from 'react';
import { ClipboardPaste, Plus } from 'lucide-react';
import { EXERCISES } from '../../../data/exerciseLibrary';
import { movesFromText, newMove, summarizeMoves } from '../moves';
import MoveRow, { BOX, rowsOf } from './MoveRow';

const WARM = EXERCISES.filter((x) => x.type === 'moves');

/** 熱身、活動、收操：一行一個動作 */
export default function MovesBlockEditor({ block, onChange }) {
  const [paste, setPaste] = useState(null);
  const items = block.items || [];
  const setItems = (next) => onChange({ ...block, items: next });
  const rows = rowsOf(items, setItems);
  const rename = (i, name) => {
    const x = WARM.find((w) => w.name === name);
    rows.set(i, x ? { name, sets: x.sets, amount: x.reps, unit: x.unit, run: Boolean(x.run), cue: x.cue || '' } : { name });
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
          <MoveRow key={it.id || i} it={it} i={i} count={items.length} listId={`mv-${block.id}`} placeholder="動作名稱（如：擺腿）" onSet={(p) => rows.set(i, p)} onRename={(name) => rename(i, name)} onMove={(d) => rows.move(i, d)} onRemove={() => rows.remove(i)}>
            {['m', 'seconds', 'min'].includes(it.unit) && (
              <label className="inline-flex min-h-10 items-center gap-1.5 font-bold text-ink"><input type="checkbox" checked={Boolean(it.run)} onChange={(e) => rows.set(i, { run: e.target.checked })} className="accent-[#C83E2B]" />算跑量</label>
            )}
          </MoveRow>
        ))}
        {!items.length && <li className="p-3 text-muted">還沒有動作。</li>}
      </ul>
      <button type="button" onClick={() => setItems([...items, newMove()])} className="inline-flex h-10 items-center gap-1 rounded-xs border border-dashed border-line bg-surface px-3 font-bold text-ink hover:border-track"><Plus className="h-3.5 w-3.5 text-track" />加一個動作</button>
    </div>
  );
}
