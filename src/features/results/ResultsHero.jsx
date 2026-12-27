/** 這個年度達標幾人次、哪一類有成績。成績頁唯一的深色大塊 */
export default function ResultsHero({ info, title, onLog, onStandards }) {
  const act = 'h-12 flex-1 whitespace-nowrap rounded-xs px-2 text-base font-bold';
  return (
    <section data-block="records" data-guide="summary" className="hero-block flex flex-col justify-between gap-4 p-4 sm:p-5">
      <div className="flex items-center gap-4 sm:gap-5">
        <p className="flex min-w-[4.5rem] shrink-0 flex-col items-center text-center text-sm text-muted">達標<strong className="font-scoreboard text-[3.25rem] font-extrabold leading-none tabular-nums text-[rgb(var(--hero-accent))]">{info.qualified}</strong>人次</p>
        <div className="min-w-0 flex-1">
          <h2 className="text-[1.375rem] font-black leading-tight text-ink">{title}</h2>
          <p className="mt-1 text-base text-ink tabular-nums">{info.recorded ? `${info.recorded} 項有成績，還有 ${info.total - info.recorded} 項沒有` : '還沒有登錄成績'}</p>
        </div>
      </div>
      {info.recorded > 0 && (
        <ul aria-label="各類有成績的項目" className="grid gap-1.5 text-sm">
          {info.kinds.map((k) => (
            <li key={k.name} className="grid grid-cols-[3rem_minmax(0,1fr)_4rem] items-center gap-2 text-ink">
              <span>{k.name}</span>
              <span aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-[rgb(var(--hero-off))]"><span className="block h-full rounded-full bg-[rgb(var(--hero-accent))]" style={{ width: `${(k.done / k.total) * 100}%` }} /></span>
              <span className="text-right text-muted tabular-nums">{k.done}/{k.total} 項</span>
            </li>
          ))}
        </ul>
      )}
      <div className="flex gap-2">
        <button type="button" onClick={onLog} className={`${act} bg-track text-white`}>登錄成績</button>
        <button type="button" onClick={onStandards} className={`${act} tint-strong`}>參賽標準</button>
      </div>
    </section>
  );
}
