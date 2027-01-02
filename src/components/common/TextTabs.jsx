/** 第二層分頁：文字加底線。玻璃膠囊只給第一層，兩層才分得出來 */
export default function TextTabs({ items, value, onChange, label, children = null }) {
  return (
    <div data-guide="tabs" data-guide-tabs className="no-print flex flex-wrap items-end gap-x-3 gap-y-2 border-b border-line">
      <div role="tablist" aria-label={label} className="tab-bar no-scrollbar -mb-px flex min-w-0 max-w-full flex-wrap sm:flex-nowrap sm:overflow-x-auto">
        {items.map((x) => (
          <button key={x.id} type="button" role="tab" data-tab={x.id} aria-selected={x.id === value} onClick={() => onChange(x.id)} className={`min-h-11 shrink-0 border-b-2 px-3 text-sm sm:px-4 font-bold ${x.id === value ? 'border-track text-ink' : 'border-transparent text-muted hover:text-ink'}`}>{x.label}</button>
        ))}
      </div>
      {children && <div className="ml-auto flex min-w-0 flex-wrap items-center gap-2 pb-2">{children}</div>}
    </div>
  );
}
