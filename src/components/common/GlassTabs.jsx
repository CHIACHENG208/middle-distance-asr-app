import useGlassLens from './useGlassLens';

/** 頁面裡的小分頁（樣子由外觀選項「按鈕用液態玻璃」「頁面裡的分頁用底線」決定）。items：[{ id, label, sub }]。選項太多時手機換行、電腦左右滑 */
export default function GlassTabs({ items, value, onChange, label, className = '', guide = undefined }) {
  const { containerRef, lens } = useGlassLens(items.findIndex((x) => x.id === value));
  return (
    <div ref={containerRef} data-guide={guide} data-guide-tabs={guide ? '' : undefined} role="tablist" aria-label={label} className={`page-tabs liquid-glass glass-bar no-print relative no-scrollbar inline-flex max-w-full flex-wrap gap-0.5 rounded-[1.5rem] p-1 sm:flex-nowrap sm:overflow-x-auto sm:rounded-full ${className}`}>
      {lens}
      {items.map((x) => (
        <button
          key={x.id}
          type="button"
          role="tab"
          data-tab={x.id}
          aria-selected={x.id === value}
          data-lens-item
          onClick={() => onChange(x.id)}
          className={`glass-item relative z-10 flex min-h-10 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-3 text-[0.8125rem] sm:px-4 ${x.id === value ? 'font-bold text-ink' : 'font-medium text-ink/70 hover:text-ink'}`}
        >
          {x.label}
          {x.sub && <span className="text-xs font-medium text-muted">{x.sub}</span>}
        </button>
      ))}
    </div>
  );
}
