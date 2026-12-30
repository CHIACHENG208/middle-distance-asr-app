/** 首頁的一塊：標題、右邊一個連結、內容。block 決定寬窄，見 styles/home.css 的 .home-flow */
export default function HomeCard({ block, title, count, hint, action, guide, children }) {
  return (
    <section data-block={block} data-guide={guide} className="field-sheet flex flex-col overflow-hidden">
      <div className="card-band flex min-h-[3rem] shrink-0 flex-wrap items-center justify-between gap-x-3 py-0.5 pl-4 pr-2">
        <h2 className="text-base font-black text-ink">{title}{count !== undefined && count !== null && count !== '' && <span className="ml-1.5 font-normal text-muted tabular-nums">{count}</span>}{hint && <span className="ml-3 text-sm font-normal text-muted">{hint}</span>}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export const linkCls = 'link-text inline-flex min-h-11 items-center whitespace-nowrap px-2 text-sm font-bold text-ink underline decoration-1 underline-offset-4 hover:text-track';
export const smallBtn = 'tint-btn h-11 shrink-0 whitespace-nowrap rounded-xs px-3.5 text-sm font-bold text-ink disabled:opacity-40';
