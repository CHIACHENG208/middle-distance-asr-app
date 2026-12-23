import { Copy, Undo2 } from 'lucide-react';

/** 幾點在哪集合。時間可以直接改，改過可以還原 */
export default function TripList({ trips, canEdit, onGather, onCopy }) {
  return (
    <ul className="divide-y divide-line">
      {trips.map((t) => (
        <li key={t.key + t.label} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3">
          <span className="text-sm font-bold text-ink">{t.label}</span>
          {canEdit && !t.fromSheet ? (
            <input type="time" aria-label={`${t.label}集合時間`} value={t.gather} onChange={(e) => e.target.value && onGather(t.key, e.target.value)}
              className="h-11 rounded-xs border border-line bg-surface px-2 font-scoreboard text-xl font-extrabold tabular-nums text-ink focus:border-track" />
          ) : <strong className="font-scoreboard text-2xl font-extrabold tabular-nums text-ink">{t.gather}</strong>}
          <span className="text-sm text-muted">集合{t.place && `，${t.place}`}{t.arrive && `；約 ${t.arrive} 到場`}</span>
          <span className="order-last w-full min-w-0 text-sm text-ink sm:order-none sm:w-auto sm:flex-1"><strong>{t.people.length} 人</strong><span className="ml-2 text-muted">{t.people.map((a) => a.name).join('、')}</span></span>
          {t.edited && canEdit && <button type="button" onClick={() => onGather(t.key, '')} className="flex h-11 items-center gap-1 px-2 text-xs font-bold text-muted hover:text-ink"><Undo2 className="h-4 w-4" />改回 {t.key}</button>}
          {t.fromSheet && <span className="text-xs text-muted">照通知單</span>}
          <button type="button" aria-label={`複製${t.label}通知`} onClick={() => onCopy(t)} className="ml-auto flex h-11 w-11 items-center justify-center rounded-xs text-muted hover:bg-subtle hover:text-ink sm:ml-0"><Copy className="h-4 w-4" /></button>
        </li>
      ))}
    </ul>
  );
}
