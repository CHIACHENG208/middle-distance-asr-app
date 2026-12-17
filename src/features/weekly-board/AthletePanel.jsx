import { useMemo, useState } from 'react';
import { CheckSquare, ChevronDown, MinusSquare, Search, Square } from 'lucide-react';
import { eventProfileOf } from '../../engine/core/eventIndicators';
import { PROFILE_IDS, PROFILE_LABELS } from '../../engine/core/periodization/periodRules';

const groupOf = (a) => a.groupId || 'distance';

/** 下拉多選：勾一項就把那些人全部加進來 */
function MultiPick({ label, options, selected, open, onOpen, onToggle }) {
  const stateOf = (ids) => (ids.every((id) => selected.has(id)) ? 'all' : ids.some((id) => selected.has(id)) ? 'some' : 'none');
  const on = options.filter((o) => stateOf(o.ids) === 'all');
  return (
    <div>
      <span className="mb-1 block font-bold text-ink">{label}</span>
      <button type="button" aria-haspopup="listbox" aria-expanded={open} aria-label={label} onClick={onOpen} className={`flex h-11 w-full items-center justify-between gap-1 rounded-xs border bg-surface px-2.5 text-left font-bold ${open ? 'border-ink' : 'border-line'}`}>
        <span className={`truncate ${on.length ? 'text-ink' : 'text-muted'}`}>{on.length ? on.map((o) => o.label).join('、') : '可多選'}</span>
        <ChevronDown className={`h-4 w-4 shrink-0 text-muted transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <ul role="listbox" aria-multiselectable="true" aria-label={label} className="absolute inset-x-0 top-full z-20 mt-1 max-h-80 overflow-y-auto border border-ink bg-surface">
          {options.map((o) => {
            const state = stateOf(o.ids);
            const Icon = state === 'all' ? CheckSquare : state === 'some' ? MinusSquare : Square;
            return (
              <li key={o.id} role="option" aria-selected={state === 'all'}>
                <button type="button" onClick={() => onToggle(o.ids)} className="flex min-h-11 w-full items-center gap-2 px-3 text-left font-bold text-ink hover:bg-paper">
                  <Icon className={`h-4 w-4 shrink-0 ${state === 'none' ? 'text-muted' : 'text-track'}`} /><span className="flex-1">{o.label}</span><span className="font-mono font-normal text-muted">{o.ids.length} 人</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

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
  const groupOptions = groups.map((g) => ({ id: g.id, label: g.name, ids: athletes.filter((a) => groupOf(a) === g.id).map((a) => a.id) })).filter((o) => o.ids.length);
  const [menu, setMenu] = useState(null);

  const q = query.trim().toLowerCase();
  const list = athletes
    .filter((a) => (show === 'picked' ? selected.has(a.id) : show === 'free' ? !assignedTo.has(a.id) : true))
    .filter((a) => !q || [a.name, a.grade, a.classSeat, a.mainEvent].some((v) => String(v || '').toLowerCase().includes(q)))
    .sort((a, b) => String(a.grade || '').localeCompare(String(b.grade || ''), 'zh-Hant') || String(a.classSeat || a.name).localeCompare(String(b.classSeat || b.name)));

  return (
    <div className="space-y-2.5 text-xs">
      {menu && <button type="button" aria-label="關閉選單" onClick={() => setMenu(null)} className="fixed inset-0 z-10 cursor-default" />}
      <div className={`relative grid grid-cols-2 gap-2 ${menu ? 'z-20' : ''}`}>
        <MultiPick label="組別" options={groupOptions} selected={selected} open={menu === 'group'} onOpen={() => setMenu(menu === 'group' ? null : 'group')} onToggle={toggleMany} />
        <MultiPick label="項目" options={events} selected={selected} open={menu === 'event'} onOpen={() => setMenu(menu === 'event' ? null : 'event')} onToggle={toggleMany} />
      </div>
      <div>
        <div className="flex items-center gap-2">
          <div className="relative min-w-0 flex-1">
            <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
            <input type="text" aria-label="搜尋選手" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="姓名、年級、項目" className="h-10 w-full rounded-xs border border-line bg-surface pl-8 pr-2 text-ink" />
          </div>
          <select aria-label="顯示哪些人" value={show} onChange={(e) => setShow(e.target.value)} className="h-10 w-24 rounded-xs border border-line bg-surface px-1.5 font-bold text-ink">
            <option value="all">全部</option><option value="picked">已勾選</option><option value="free">還沒排</option>
          </select>
        </div>
        <div className="flex min-h-10 items-center justify-between gap-2">
          <span className="text-ink">已勾 <strong className="font-mono text-track">{selectedIds.length}</strong> 人</span>
          <span className="flex">
            {unassigned.length > 0 && <button type="button" onClick={() => onChange(unassigned.map((a) => a.id))} className="min-h-10 px-1.5 font-bold text-sand">只勾還沒排的 {unassigned.length}</button>}
            {selectedIds.length > 0 && <button type="button" onClick={() => onChange([])} className="min-h-10 px-1.5 font-bold text-muted">全部取消</button>}
          </span>
        </div>
        <ul className="divide-y divide-line border-y border-line">
          {list.map((a) => {
            const on = selected.has(a.id);
            const sheetId = assignedTo.get(a.id);
            const other = sheetId && sheetId !== activeSheetId;
            return (
              <li key={a.id} className="flex items-center">
                <button type="button" role="checkbox" aria-checked={on} onClick={() => toggleMany([a.id])} className="flex min-h-11 min-w-0 flex-1 items-center gap-2 text-left lg:min-h-9">
                  {on ? <CheckSquare className="h-4 w-4 shrink-0 text-track" /> : <Square className="h-4 w-4 shrink-0 text-muted" />}
                  <span className="min-w-0 flex-1">
                    <span className="font-bold text-ink">{a.name}</span> <span className="text-muted">{[a.grade, a.mainEvent].filter(Boolean).join(' · ')}</span>
                    {other && <span className={`block truncate ${on ? 'font-bold text-sand' : 'text-muted'}`}>{on ? '會從這份移過來：' : '已在：'}{sheetTitles.get(sheetId) || '其他課表'}</span>}
                  </span>
                  {!sheetId && <span className="shrink-0 text-sand">未排</span>}
                </button>
                {sheetId && sheetId === activeSheetId && selectedIds.length > 1 && <button type="button" onClick={() => onSplit(a.id)} className="min-h-11 shrink-0 px-2 font-bold text-sand lg:min-h-9">單獨排</button>}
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
