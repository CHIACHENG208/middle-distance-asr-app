import { useDeferredValue, useMemo, useState } from 'react';
import { AlertTriangle, ChevronUp, X } from 'lucide-react';
import { QUALITIES, QUALITY_IDS } from '../../engine/core/periodization/periodRules';
import { DAY, nameOf, round } from './usePeriodPlanner';
import { typeLabel } from '../../engine/core/periodization/planReader';

const MAX_NOTES = 3;

function Progress({ target, got }) {
  const rows = QUALITY_IDS.filter((q) => (target[q] || 0) >= 0.1 || (got[q] || 0) >= 0.1);
  const scale = Math.max(1, ...rows.map((q) => Math.max(target[q] || 0, got[q] || 0)));
  return (
    <ul className="space-y-1.5">
      {rows.map((q) => (
        <li key={q} className="grid grid-cols-[4rem_1fr_4rem] items-center gap-2">
          <span className="text-ink">{QUALITIES[q].label}</span>
          <span className="relative h-2.5 rounded-xs bg-subtle">
            <span className="absolute inset-y-0 left-0 rounded-xs bg-turf" style={{ width: `${((got[q] || 0) / scale) * 100}%` }} />
            <span className="absolute -inset-y-0.5 w-0.5 bg-ink" style={{ left: `calc(${((target[q] || 0) / scale) * 100}% - 1px)` }} />
          </span>
          <span className="text-right font-mono text-ink">{round(got[q] || 0)}<span className="text-muted">/{round(target[q] || 0)}</span></span>
        </li>
      ))}
    </ul>
  );
}

function Body({ planner, activeDay, onSelectDay }) {
  const { review, env, notes, read, weeksToMeet, phase } = planner;
  const [picked, setPicked] = useState(null);
  const [all, setAll] = useState(false);
  const daySlots = read.slots.map((s, i) => ({ ...s, i })).filter((s) => s.day === activeDay);
  const active = daySlots.find((s) => s.id === picked) || daySlots[0] || null;
  const index = useDeferredValue(active?.i ?? -1);
  const options = useMemo(
    () => (index >= 0 ? planner.suggest(index) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [index, read, env]
  );
  const shown = all ? notes : notes.slice(0, MAX_NOTES);

  return (
    <div className="space-y-4">
      <div>
        <div className="mb-2 flex items-baseline justify-between">
          <h3 className="font-bold text-ink">本週進度</h3>
          <span className="text-muted">高強度課 <strong className="font-mono text-ink">{review.key}</strong>/{env.keyCap}</span>
        </div>
        <Progress target={env.target} got={review.got} />
        <p className="mt-1.5 text-[0.6875rem] text-muted">黑線是目標。1 份約等於一堂標準量的課。</p>
      </div>

      <div>
        <h3 className="mb-1.5 font-bold text-ink">要注意</h3>
        {shown.length ? (
          <ul className="space-y-1.5">
            {shown.map((n) => (
              <li key={n.text} className={`flex gap-1.5 leading-relaxed ${n.level === 3 ? 'font-bold text-track' : 'text-ink'}`}>
                {n.level === 3 && <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />}{n.text}
              </li>
            ))}
          </ul>
        ) : <p className="text-turf">間隔、高強度課數與比重都在範圍內。</p>}
        {notes.length > MAX_NOTES && <button type="button" onClick={() => setAll((v) => !v)} className="min-h-9 font-bold text-muted">{all ? '收合' : `還有 ${notes.length - MAX_NOTES} 項`}</button>}
        {phase === 'COMP' && weeksToMeet === 3 && <p className="mt-1.5 leading-relaxed text-sand">剛進比賽期。短跑的腿後傷多發生在準備期轉比賽期，速度請分幾週加上去。</p>}
      </div>

      <div>
        <h3 className="mb-1.5 font-bold text-ink">可以換成</h3>
        <div className="mb-2 flex flex-wrap gap-1">
          {DAY.map((d, i) => (read.slots.some((s) => s.day === i) ? (
            <button key={d} type="button" aria-pressed={i === activeDay} onClick={() => onSelectDay(i)} className={`min-h-9 rounded-xs border px-2 font-bold ${i === activeDay ? 'border-ink bg-ink text-white' : 'border-line bg-surface text-ink'}`}>{d}</button>
          ) : null))}
        </div>
        {daySlots.length > 1 && (
          <div className="mb-2 flex gap-1">
            {daySlots.map((s) => <button key={s.id} type="button" aria-pressed={s.id === active?.id} onClick={() => setPicked(s.id)} className={`min-h-9 flex-1 rounded-xs border px-2 font-mono font-bold ${s.id === active?.id ? 'border-track bg-track-tint text-track' : 'border-line bg-surface text-muted'}`}>{s.start}</button>)}
          </div>
        )}
        {active ? (
          <>
            <p className="mb-1.5 text-muted">目前：{read.contents[active.i].map(typeLabel).join('＋') || '沒有主課'}</p>
            {options.length ? (
              <ul className="space-y-2">
                {options.map((o) => (
                  <li key={o.item.map((x) => x.key).join()} className="rounded-xs border border-line bg-surface p-2.5">
                    <div className="font-bold text-ink">{o.item.map(typeLabel).join('＋')}</div>
                    {o.item.map((x) => <div key={x.key} className="leading-relaxed text-ink">{nameOf(x)}</div>)}
                    <div className="mt-0.5 text-muted">{o.why}</div>
                    <button type="button" onClick={() => planner.applySuggestion(active.i, o.item)} className="mt-2 min-h-10 w-full rounded-xs border border-track/40 bg-track-tint font-bold text-track">換成這個</button>
                  </li>
                ))}
              </ul>
            ) : <p className="leading-relaxed text-muted">其他選擇都會讓間隔不夠或量過多，維持現在的安排就好。</p>}
          </>
        ) : <p className="text-muted">這天休息。</p>}
      </div>
    </div>
  );
}

/** 排課時的即時建議：電腦固定在左側，手機收在底部 */
export default function AdvisorPanel({ planner, activeDay, onSelectDay }) {
  const [open, setOpen] = useState(false);
  const urgent = planner.notes.filter((n) => n.level === 3).length;
  if (!planner.read.slots.length) return null;
  return (
    <>
      <aside aria-label="排課建議" className="no-print hidden text-xs lg:block">
        <div className="field-sheet sticky top-4 max-h-[calc(100vh-2rem)] overflow-y-auto p-4"><Body planner={planner} activeDay={activeDay} onSelectDay={onSelectDay} /></div>
      </aside>
      <div className="no-print sticky top-0 z-20 lg:hidden">
        <button type="button" onClick={() => setOpen(true)} className="flex min-h-12 w-full items-center justify-between rounded-xs border border-ink bg-ink px-4 text-xs font-bold text-white">
          <span>排課建議 · 高強度課 {planner.review.key}/{planner.env.keyCap}</span>
          <span className="flex items-center gap-1.5">{urgent ? <span className="rounded-xs bg-track px-1.5 py-0.5">{urgent} 項要處理</span> : '沒有衝突'}<ChevronUp className="h-4 w-4" /></span>
        </button>
        {open && (
          <div className="fixed inset-0 z-50 flex items-end bg-ink/60" role="dialog" aria-modal="true" aria-label="排課建議">
            <div className="flex max-h-[85vh] w-full flex-col field-sheet text-xs">
              <div className="flex items-center justify-between border-b border-line bg-paper px-4"><h2 className="text-sm font-bold text-ink">排課建議</h2><button type="button" aria-label="關閉" onClick={() => setOpen(false)} className="flex h-12 w-10 items-center justify-center text-muted"><X className="h-5 w-5" /></button></div>
              <div className="overflow-y-auto p-4"><Body planner={planner} activeDay={activeDay} onSelectDay={onSelectDay} /></div>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
