/** 這週練完幾堂。做完一堂就多亮一格；沒做的只是空格，不標紅 */
export default function WeekBar({ week }) {
  if (!week?.total) return null;
  const all = week.done === week.total;
  return (
    <div className="flex items-center gap-3" role="img" aria-label={`這週 ${week.total} 堂，練完 ${week.done} 堂`}>
      <div className="flex min-w-0 flex-1 gap-1">
        {week.list.map((s, i) => <span key={s.id} className={`h-2 min-w-0 flex-1 rounded-full motion-safe:transition-colors motion-safe:duration-500 ${i < week.done ? 'bg-turf' : 'bg-line'}`} />)}
      </div>
      <span className="shrink-0 text-sm font-bold tabular-nums text-ink">{all ? `這週 ${week.total} 堂都練完了` : week.done ? `這週練完 ${week.done} 堂` : `這週 ${week.total} 堂`}</span>
    </div>
  );
}
