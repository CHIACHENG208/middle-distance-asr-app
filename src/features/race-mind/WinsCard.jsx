import { useState } from 'react';
import { X } from 'lucide-react';
import { winDate } from './mindModel';

/** 做到過的事：系統查得到的紀錄，加上自己寫的。只列真的做到的 */
export default function WinsCard({ facts, wins, onAdd, onRemove }) {
  const [value, setValue] = useState('');
  const [all, setAll] = useState(false);
  const shown = all ? wins : wins.slice(0, 3);
  const add = (e) => {
    e.preventDefault();
    if (!value.trim()) return;
    onAdd(value);
    setValue('');
  };
  return (
    <section data-guide="wins" className="field-sheet px-4 pb-3 pt-4">
      <h2 className="band-top mb-1 text-base font-black text-ink">做到過的</h2>
      <ul className="divide-y divide-line text-base text-ink">
        {facts.map((f) => <li key={f.id} className="flex min-h-11 items-center justify-between gap-3"><strong className="tabular-nums">{f.text}</strong><span className="shrink-0 text-sm tabular-nums text-muted">{winDate(f.date)}</span></li>)}
        {shown.map((w) => <li key={w.id} className="flex min-h-11 items-center gap-3"><span className="min-w-0 flex-1 break-words">{w.text}</span><span className="shrink-0 text-sm tabular-nums text-muted">{winDate(w.date)}</span><button type="button" aria-label={`刪除${w.text}`} onClick={() => onRemove(w.id)} className="-mr-3 flex h-11 w-11 shrink-0 items-center justify-center text-muted"><X className="h-4 w-4" /></button></li>)}
      </ul>
      {wins.length > 3 && <button type="button" onClick={() => setAll((v) => !v)} className="link-text h-11 text-sm font-bold text-ink">{all ? '收起來' : `看全部 ${wins.length} 件`}</button>}
      <form onSubmit={add} className="flex gap-2 pt-2">
        <input aria-label="加一件做到的事" value={value} maxLength={40} onChange={(e) => setValue(e.target.value)} placeholder="加一件" className="h-11 min-w-0 flex-1 rounded-xs border border-line bg-surface px-3 text-base text-ink outline-none focus:border-track placeholder:text-muted" />
        <button type="submit" disabled={!value.trim()} className="h-11 shrink-0 rounded-xs border border-line px-4 text-sm font-bold text-ink disabled:opacity-40">加</button>
      </form>
    </section>
  );
}
