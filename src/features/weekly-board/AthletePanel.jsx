import { useMemo, useState } from 'react';
import { CheckSquare, Search, Square } from 'lucide-react';
import { eventProfileOf } from '../../engine/core/eventIndicators';
import { PROFILE_IDS, PROFILE_LABELS } from '../../engine/core/periodization/periodRules';

const chip = (on) => `min-h-10 rounded-xs border px-2.5 font-bold ${on ? 'border-track bg-track text-white' : 'border-line bg-surface text-ink'}`;
const groupOf = (a) => a.groupId || 'distance';

/** 這份課表給誰：先用組別或項目一次勾好，再個別調整 */
export default function AthletePanel({ groups, athletes, selectedIds, onChange, assignedTo, sheetTitles, activeSheetId, onSplit, onOpenNewAthlete }) {
  const [query, setQuery] = useState('');
  const [show, setShow] = useState('all');
  const selected = useMemo(() => new Set(selectedIds), [selectedIds]);
  const unassigned = athletes.filter((a) => !assignedTo.has(a.id));

  const events = useMemo(() => {
    const map = new Map();
    for (const a of athletes) {
      const id = eventProfileOf(a.mainEvent)?.id;
      if (PROFILE_IDS.includes(id)) map.set(id, [...(map.get(id) || []), a.id]);
    }
    return PROFILE_IDS.filter((id) => map.has(id)).map((id) => ({ id, label: PROFILE_LABELS[id], ids: map.get(id) }));
  }, [athletes]);

  const toggleMany = (ids) => {
    const all = ids.length > 0 && ids.every((id) => selected.has(id));
    onChange(all ? selectedIds.filter((id) => !ids.includes(id)) : [...new Set([...selectedIds, ...ids])]);
  };
  const isAll = (ids) => ids.length > 0 && ids.every((id) => selected.has(id));

  const q = query.trim().toLowerCase();
  const list = athletes
    .filter((a) => (show === 'picked' ? selected.has(a.id) : show === 'free' ? !assignedTo.has(a.id) : true))
    .filter((a) => !q || [a.name, a.grade, a.classSeat, a.mainEvent].some((v) => String(v || '').toLowerCase().includes(q)))
    .sort((a, b) => String(a.grade || '').localeCompare(String(b.grade || ''), 'zh-Hant') || String(a.classSeat || a.name).localeCompare(String(b.classSeat || b.name)));

  return (
    <div className="space-y-4 text-xs">
      <div className="space-y-2">
        <h3 className="font-bold text-ink">一次勾一組</h3>
        <div className="flex flex-wrap gap-1.5">
          {groups.map((g) => {
            const ids = athletes.filter((a) => groupOf(a) === g.id).map((a) => a.id);
            return ids.length ? <button key={g.id} type="button" aria-pressed={isAll(ids)} onClick={() => toggleMany(ids)} className={chip(isAll(ids))}>{g.name} {ids.length}</button> : null;
          })}
          {unassigned.length > 0 && <button type="button" onClick={() => onChange(unassigned.map((a) => a.id))} className="min-h-10 rounded-xs border border-sand/45 bg-sand-tint px-2.5 font-bold text-sand">只勾還沒排的 {unassigned.length}</button>}
        </div>
      </div>
      {events.length > 1 && (
        <div className="space-y-2">
          <h3 className="font-bold text-ink">依項目勾 <span className="font-normal text-muted">同項目排一份，建議比較準</span></h3>
          <div className="flex flex-wrap gap-1.5">
            {events.map((e) => <button key={e.id} type="button" aria-pressed={isAll(e.ids)} onClick={() => toggleMany(e.ids)} className={chip(isAll(e.ids))}>{e.label} {e.ids.length}</button>)}
          </div>
        </div>
      )}
      <div>
        <div className="mb-2 flex items-center gap-2">
          <div className="relative min-w-0 flex-1">
            <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
            <input type="text" aria-label="搜尋選手" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="姓名、年級、項目" className="h-10 w-full rounded-xs border border-line bg-surface pl-8 pr-2 text-ink" />
          </div>
          <select aria-label="顯示哪些人" value={show} onChange={(e) => setShow(e.target.value)} className="h-10 rounded-xs border border-line bg-surface px-1.5 font-bold text-ink">
            <option value="all">全部</option><option value="picked">已勾選</option><option value="free">還沒排</option>
          </select>
        </div>
        <div className="mb-1 flex items-center justify-between">
          <span className="text-ink">已勾 <strong className="font-mono text-track">{selectedIds.length}</strong> 人</span>
          {selectedIds.length > 0 && <button type="button" onClick={() => onChange([])} className="min-h-9 px-1 font-bold text-muted">全部取消</button>}
        </div>
        <ul className="divide-y divide-line border-y border-line">
          {list.map((a) => {
            const on = selected.has(a.id);
            const sheetId = assignedTo.get(a.id);
            const other = sheetId && sheetId !== activeSheetId;
            return (
              <li key={a.id} className="flex items-center">
                <button type="button" role="checkbox" aria-checked={on} onClick={() => toggleMany([a.id])} className="flex min-h-11 min-w-0 flex-1 items-center gap-2 text-left">
                  {on ? <CheckSquare className="h-4 w-4 shrink-0 text-track" /> : <Square className="h-4 w-4 shrink-0 text-muted" />}
                  <span className="min-w-0 flex-1">
                    <span className="font-bold text-ink">{a.name}</span> <span className="text-muted">{[a.grade, a.mainEvent].filter(Boolean).join(' · ')}</span>
                    {other && <span className={`block truncate ${on ? 'font-bold text-sand' : 'text-muted'}`}>{on ? '會從這份移過來：' : '已在：'}{sheetTitles.get(sheetId) || '其他課表'}</span>}
                  </span>
                  {!sheetId && <span className="shrink-0 text-sand">未排</span>}
                </button>
                {sheetId && sheetId === activeSheetId && selectedIds.length > 1 && <button type="button" onClick={() => onSplit(a.id)} className="min-h-11 shrink-0 px-2 font-bold text-sand">單獨排</button>}
              </li>
            );
          })}
        </ul>
        {!list.length && <p className="py-3 text-muted">沒有符合的選手。</p>}
        {onOpenNewAthlete && <button type="button" onClick={onOpenNewAthlete} className="mt-2 min-h-10 font-bold text-track">＋新增選手</button>}
      </div>
    </div>
  );
}
