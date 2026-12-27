import { Copy, Undo2 } from 'lucide-react';

/** 幾點在哪集合。時間可以直接改，改過可以還原 */
export default function TripList({ trips, canEdit, onGather, onCopy }) {
  return (
    <ul className="divide-y divide-line border-t border-line">
      {trips.map((t) => (
        <li key={t.key + t.label} className="py-2.5 pl-4 pr-2">
          <div className="flex items-center gap-x-3">
            {canEdit && !t.fromSheet ? (
              <input type="time" aria-label={`${t.label}集合時間`} value={t.gather} onChange={(e) => e.target.value && onGather(t.key, e.target.value)}
                className="h-11 shrink-0 rounded-xs border border-line bg-surface px-2 font-scoreboard text-xl font-extrabold tabular-nums text-ink focus:border-track" />
            ) : <strong className="shrink-0 font-scoreboard text-2xl font-extrabold tabular-nums text-ink">{t.gather}</strong>}
            <p className="min-w-0 flex-1 text-sm leading-snug text-muted"><strong className="mr-2 whitespace-nowrap text-base text-ink">{t.label}　{t.people.length} 人</strong><span className="block">{[t.place, t.arrive && `約 ${t.arrive} 到場`, t.fromSheet && '照通知單'].filter(Boolean).join('，')}</span></p>
            <button type="button" aria-label={`複製${t.label}通知`} onClick={() => onCopy(t)} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xs text-muted hover:bg-subtle hover:text-ink"><Copy className="h-4 w-4" /></button>
          </div>
          <p className="mt-1.5 pr-2 text-sm leading-relaxed text-ink">{t.people.map((a) => a.name).join('、')}</p>
          {t.edited && canEdit && <button type="button" onClick={() => onGather(t.key, '')} className="flex h-11 items-center gap-1 text-sm font-bold text-ink underline underline-offset-4"><Undo2 className="h-4 w-4" />改回 {t.key}</button>}
        </li>
      ))}
    </ul>
  );
}
