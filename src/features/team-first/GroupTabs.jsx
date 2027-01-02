/** 全隊與各組切換，附人數或份數 */
export default function GroupTabs({ groups, value, onChange, countOf, allLabel = '全隊' }) {
  return (
    <div role="tablist" data-guide="groups" aria-label="組別" className="tab-bar no-scrollbar flex flex-wrap sm:flex-nowrap sm:overflow-x-auto border-b border-line text-sm">
      {[{ id: 'all', name: allLabel }, ...groups].map((g) => (
        <button key={g.id} type="button" role="tab" aria-selected={value === g.id} onClick={() => onChange(g.id)} className={`flex min-h-12 shrink-0 items-center gap-1.5 border-b-2 px-3 sm:px-4 font-bold ${value === g.id ? 'border-track text-ink' : 'border-transparent text-muted hover:text-ink'}`}>
          {g.name}<span className="font-mono text-xs font-normal text-muted">{countOf(g.id)}</span>
        </button>
      ))}
    </div>
  );
}
