import { useMemo, useState } from 'react';
import { Search, Trash2 } from 'lucide-react';
import { WindGaugeBadge } from '../../components/ui/TrackPrimitives';
import { isRelayEvent, resolveRelayMembers } from './relayUtils';

const PAGE = 50;

/** 登錄過的成績，新的在上面 */
export default function ResultHistory({ records, onDelete }) {
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(PAGE);
  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? records.filter((r) => `${r.athleteName} ${r.event} ${r.meetName} ${r.notes || ''}`.toLowerCase().includes(q)) : records;
  }, [records, query]);
  const nameOf = (r) => (isRelayEvent(r.event) ? resolveRelayMembers({ relayMembers: r.relayMembers, notes: r.notes, fallbackName: r.athleteName }).join('、') : r.athleteName);
  return (
    <section data-guide="history" className="field-sheet overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-2.5">
        <h2 className="text-base font-bold text-ink">登錄過的成績<span className="ml-2 text-sm font-normal text-muted">{list.length} 筆</span></h2>
        <label className="relative"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" /><input aria-label="找成績" value={query} onChange={(e) => { setQuery(e.target.value); setLimit(PAGE); }} placeholder="姓名、項目或比賽" className="h-10 w-56 rounded-xs border border-line bg-surface pl-9 pr-3 text-sm text-ink outline-none focus:border-track" /></label>
      </div>
      {list.length === 0 ? <p className="p-6 text-center text-sm text-muted">{records.length ? '找不到符合的成績' : '還沒有登錄成績'}</p> : (
        <ul className="divide-y divide-line">
          {list.slice(0, limit).map((r) => (
            <li key={r.id} className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-3 px-4 py-2 text-sm lg:grid-cols-[6.5rem_minmax(8rem,1fr)_7rem_7rem_minmax(8rem,1.4fr)_auto]">
              <span className="order-4 col-span-2 text-xs tabular-nums text-muted lg:order-none lg:col-span-1 lg:text-sm">{r.meetDate}</span>
              <strong className="truncate text-ink">{nameOf(r)}{r.notes === '選手自己填' && <span className="ml-2 text-xs font-normal text-muted">選手自己填</span>}</strong>
              <span className="text-ink">{r.event}</span>
              <span className="font-bold tabular-nums text-ink">{r.formattedMark}{r.isPb && <span className="ml-1.5 text-xs text-turf">最佳</span>}</span>
              <span className="order-5 col-span-2 flex flex-wrap items-center gap-2 text-xs text-muted lg:order-none lg:col-span-1 lg:text-sm">{[r.meetName, r.round, r.place].filter(Boolean).join('　')}{r.wind !== null && <WindGaugeBadge wind={r.wind} />}</span>
              <button type="button" aria-label={`刪除${nameOf(r)} ${r.event}`} onClick={() => onDelete(r.id, r.athleteId)} className="order-6 flex h-10 w-10 items-center justify-center justify-self-end rounded-full text-muted hover:bg-subtle hover:text-track lg:order-none"><Trash2 className="h-4 w-4" /></button>
            </li>
          ))}
        </ul>
      )}
      {list.length > limit && <button type="button" onClick={() => setLimit((n) => n + PAGE)} className="h-12 w-full border-t border-line text-sm font-bold text-ink hover:bg-subtle">再看 {Math.min(PAGE, list.length - limit)} 筆</button>}
    </section>
  );
}
