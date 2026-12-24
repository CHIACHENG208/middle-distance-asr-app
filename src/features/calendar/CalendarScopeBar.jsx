import { useMemo, useState } from 'react';
import { Check, Download, Layers, Search, X } from 'lucide-react';
import GlassTabs from '../../components/common/GlassTabs';
import MoreMenu from '../../components/common/MoreMenu';

const btn = 'inline-flex h-11 items-center gap-1.5 rounded-xs border border-line bg-surface px-3.5 text-sm font-bold text-ink hover:border-ink';

/** 行事曆的工具列：看哪種畫面、看誰的。選了人，下面新增的東西就只給那些人 */
export default function CalendarScopeBar({ view, onView, groups, groupId, onGroup, athletes, picked, onPick, onOpenBlocks, onExport }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const chosen = useMemo(() => new Set(picked), [picked]);
  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return athletes.filter((a) => (groupId === 'all' || (a.groupId || 'distance') === groupId) && (!q || `${a.name} ${a.grade || ''} ${a.mainEvent || ''}`.toLowerCase().includes(q)));
  }, [athletes, groupId, query]);
  const toggle = (id) => onPick(chosen.has(id) ? picked.filter((x) => x !== id) : [...picked, id]);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <GlassTabs guide="calview" label="行事曆畫面" items={[{ id: 'month', label: '月曆' }, { id: 'gantt', label: '整個賽季' }]} value={view} onChange={onView} />
        <span data-guide="scope" className="flex flex-wrap items-center gap-2">
        <select aria-label="看哪一組" value={groupId} onChange={(e) => onGroup(e.target.value)} className={btn}>{groups.map((g) => <option key={g.id} value={g.id}>{g.label}</option>)}</select>
        <button type="button" aria-expanded={open} onClick={() => setOpen((v) => !v)} className={picked.length ? `${btn} border-ink` : btn}>{picked.length ? `只看 ${picked.length} 位選手` : '指定選手'}</button>
        {picked.length > 0 && <button type="button" aria-label="改回看全部" onClick={() => onPick([])} className="flex h-11 w-11 items-center justify-center rounded-full text-muted hover:bg-ink/5 hover:text-ink"><X className="h-4 w-4" /></button>}
        </span>
        <div className="ml-auto flex items-center gap-2">
          <button data-guide="blocks" type="button" onClick={onOpenBlocks} className={btn}><Layers className="h-4 w-4" />設定週期</button>
          <MoreMenu items={[{ label: '匯出到手機行事曆', icon: Download, hint: '.ics 檔，iPhone 和 Google 行事曆都能用', onClick: onExport }]} />
        </div>
      </div>
      {open && (
        <section className="field-sheet space-y-3 p-4">
          <div className="flex flex-wrap items-center gap-2">
            <label className="relative min-w-[12rem] flex-1"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" /><input aria-label="找選手" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="姓名、年級或項目" className="h-11 w-full rounded-xs border border-line bg-surface pl-9 pr-3 text-sm text-ink outline-none focus:border-track" /></label>
            <button type="button" onClick={() => onPick([...new Set([...picked, ...list.map((a) => String(a.id))])])} className={btn}>全選這 {list.length} 人</button>
            <button type="button" onClick={() => setOpen(false)} className={btn}><Check className="h-4 w-4" />選好了</button>
          </div>
          <div className="flex max-h-48 flex-wrap gap-1.5 overflow-y-auto">
            {list.map((a) => {
              const on = chosen.has(String(a.id));
              return <button key={a.id} type="button" aria-pressed={on} onClick={() => toggle(String(a.id))} className={`h-10 rounded-xs border px-3 text-sm font-bold ${on ? 'border-ink bg-ink text-white' : 'border-line bg-surface text-ink hover:border-ink'}`}>{a.name}<span className={`ml-1.5 text-xs font-normal ${on ? 'text-white/75' : 'text-muted'}`}>{a.mainEvent}</span></button>;
            })}
          </div>
        </section>
      )}
    </div>
  );
}
