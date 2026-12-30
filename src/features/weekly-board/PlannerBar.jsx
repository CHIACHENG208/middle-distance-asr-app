/** 手機：這一頁不放教練主要分頁，底部只留排課工具列（BottomTabBar 的 HIDDEN_ON）。要去別頁按左上角選單 */
export default function PlannerBar({ badge, view, onOpen, onTogglePeople, publishLabel, publishOff, onPublish }) {
  return (
    <nav data-guide-bar="bottom" aria-label="排課工具列" className="liquid-glass no-print fixed inset-x-3 bottom-bar z-40 rounded-full p-1 lg:hidden">
      <div className="grid grid-cols-[1fr_1fr_1fr_1fr_5.5rem] gap-0.5">
        {[['athletes', '選手'], ['period', '週期'], ['suggest', '建議'], ['people', '配速']].map(([id, label]) => {
          const on = id === 'people' ? view === 'people' : false;
          return (
            <button key={id} type="button" data-guide={id} aria-pressed={on} onClick={() => (id === 'people' ? onTogglePeople() : onOpen(id))} className={`relative flex min-h-12 items-center justify-center gap-1 rounded-full text-sm font-bold ${on ? 'bg-ink text-white' : 'text-ink'}`}>
              {on ? '回課表' : label}
              {badge[id] ? <span className={`rounded-xs px-1 font-mono text-[0.625rem] leading-4 ${id === 'suggest' ? 'bg-track text-white' : 'bg-subtle text-ink'}`}>{badge[id]}</span> : null}
            </button>
          );
        })}
        <button type="button" data-guide="publish" disabled={publishOff} onClick={onPublish} className={`flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-full text-sm font-bold ${publishOff ? 'bg-subtle text-muted' : 'bg-track text-white'}`}>{publishLabel}</button>
      </div>
    </nav>
  );
}
