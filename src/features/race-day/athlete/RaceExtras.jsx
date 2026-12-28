import { Check, X } from 'lucide-react';
import ModalPortal from '../../../components/common/ModalPortal';
import { weekdayOf } from '../raceCountdown';

/** 要帶的東西，打勾就好 */
export function GearList({ items, done, onToggle }) {
  const count = items.filter((x) => done[x]).length;
  return (
    <details data-guide="gear" className="field-sheet" open={count < items.length}>
      <summary className="card-band flex min-h-12 cursor-pointer items-center justify-between px-4"><h2 className="text-base font-black text-ink">要帶的東西</h2><span className="text-sm tabular-nums text-muted">{count}/{items.length}</span></summary>
      <ul className="grid gap-x-4 px-4 py-2 sm:grid-cols-2">
        {items.map((x) => (
          <li key={x}><button type="button" aria-pressed={Boolean(done[x])} onClick={() => onToggle(x)} className={`flex min-h-11 w-full items-center gap-3 text-left text-base ${done[x] ? 'text-muted' : 'text-ink'}`}><span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-xs border ${done[x] ? 'border-turf bg-turf text-white' : 'border-muted'}`}>{done[x] && <Check className="h-4 w-4" />}</span>{x}</button></li>
        ))}
      </ul>
    </details>
  );
}

export function BibRow({ number, onChange, onOpen, canOpen }) {
  return (
    <section data-guide="bib" className="field-sheet flex items-center gap-3 px-4 py-3">
      <label className="flex min-w-0 flex-1 items-center gap-3 text-base font-bold text-ink"><span className="shrink-0">號碼布</span><input value={number} onChange={(e) => onChange(e.target.value)} placeholder="填號碼" className="h-11 w-full min-w-0 max-w-[8rem] rounded-xs border border-line bg-surface px-3 text-lg font-extrabold tabular-nums text-ink outline-none focus:border-track placeholder:text-sm placeholder:font-normal" /></label>
      {canOpen && <button type="button" onClick={onOpen} className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-xs border border-line px-3 text-sm font-bold text-ink">檢錄時給人看</button>}
    </section>
  );
}

/** 整頁大字，檢錄時直接拿給裁判看 */
export function BibScreen({ athlete, number, entries, onClose }) {
  return (
    <ModalPortal>
      <div role="dialog" aria-modal="true" aria-label="檢錄資料" className="fixed inset-0 z-[70] flex flex-col bg-ink px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(1.5rem,calc(env(safe-area-inset-top)+0.75rem))] text-white">
        <div className="flex items-start justify-between gap-3"><div className="min-w-0"><div className="text-4xl font-extrabold leading-tight">{athlete?.name}</div>{number && <div className="mt-1 font-scoreboard text-7xl font-extrabold tabular-nums leading-none">{number}</div>}</div><button type="button" aria-label="關閉" onClick={onClose} className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-white/40"><X className="h-6 w-6" /></button></div>
        <ul className="mt-6 min-h-0 flex-1 space-y-5 overflow-y-auto">
          {entries.map((e) => <li key={e.id} className="border-t border-white/25 pt-4"><div className="text-2xl font-bold">{e.eventName} {e.round}</div><div className="mt-1 text-lg tabular-nums opacity-85">{Number(e.date.slice(5, 7))}/{Number(e.date.slice(8, 10))} {weekdayOf(e.date)}　{e.checkinTime} 檢錄　{e.raceTime} 比賽</div>{e.laneOrHeat && <div className="text-lg opacity-85">{e.laneOrHeat}</div>}</li>)}
        </ul>
      </div>
    </ModalPortal>
  );
}

/** 本季其他比賽 */
export function SeasonList({ schedule }) {
  const rest = schedule.filter((c) => c.daysLeft >= 0);
  if (!rest.length) return null;
  return (
    <details className="field-sheet">
      <summary className="card-band card-second flex min-h-12 cursor-pointer items-center justify-between px-4"><h2 className="text-base font-black text-ink">之後的比賽</h2><span className="text-sm text-muted">{rest.length} 場</span></summary>
      <ul className="divide-y divide-line px-4 pb-2">{rest.map((c) => <li key={c.id || c.name} className="flex items-baseline justify-between gap-3 py-2.5"><span className="min-w-0"><strong className="block truncate text-base text-ink">{c.name}</strong><span className="text-sm text-muted">{Number(c.dateIso.slice(5, 7))}/{Number(c.dateIso.slice(8, 10))}（{weekdayOf(c.dateIso).replace('週', '')}）{c.location ? `　${c.location}` : ''}</span></span><span className="shrink-0 text-sm tabular-nums text-muted">{c.daysLeft === 0 ? '今天' : `${c.daysLeft} 天後`}</span></li>)}</ul>
    </details>
  );
}
