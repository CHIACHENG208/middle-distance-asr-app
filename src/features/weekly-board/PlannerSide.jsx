/** 電腦：排課選單固定在左邊，下面是自動排課和發布 */
export default function PlannerSide({ panels, badge, tab, onTab, height, autoButton, publishLabel, publishOff, onPublish }) {
  return (
    <aside aria-label="排課選單" className="no-print sticky top-0 hidden lg:block">
      <div className="glass-sheet flex flex-col overflow-hidden" style={{ height: height ? `${height}px` : 'calc(100dvh - 12rem)' }}>
        <div role="tablist" className="tab-bar flex shrink-0 border-b border-line bg-paper">
          {Object.entries(panels).map(([id, p]) => (
            <button key={id} type="button" role="tab" data-guide={id} aria-selected={tab === id} onClick={() => onTab(id)} className={`min-h-11 flex-1 border-b-2 font-bold ${tab === id ? 'border-track bg-surface text-ink' : 'border-transparent text-muted'}`}>
              {p.title}{badge[id] ? <span className={`ml-1 rounded-xs px-1 font-mono ${id === 'suggest' ? 'bg-track text-white' : 'bg-subtle text-ink'}`}>{badge[id]}</span> : null}
            </button>
          ))}
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-3">{panels[tab].body}</div>
        <div className="grid shrink-0 gap-2 border-t border-line bg-paper p-3">
          <div data-guide="auto" className="grid">{autoButton}</div>
          <button type="button" data-guide="publish" disabled={publishOff} onClick={onPublish} className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xs bg-track px-3 text-sm font-bold text-white hover:bg-track-dark disabled:opacity-40">{publishLabel}</button>
        </div>
      </div>
    </aside>
  );
}
