import { ArrowLeft, ChevronLeft, ChevronRight } from 'lucide-react';

/** 個人頁最上面：回全隊、換人 */
export default function FocusBar({ athlete, athletes, groups, backLabel = '回全隊', onBack, onSwitch }) {
  const order = groups.flatMap((g) => athletes.filter((a) => (a.groupId || 'distance') === g.id));
  const at = order.findIndex((a) => a.id === athlete.id);
  const step = (n) => order.length && onSwitch(order[(at + n + order.length) % order.length].id);
  return (
    <div className="no-print field-sheet flex flex-wrap items-center gap-2 p-2 text-xs">
      <button type="button" onClick={onBack} className="inline-flex min-h-10 items-center gap-1.5 rounded-xs border border-ink bg-surface px-3 font-bold text-ink hover:bg-paper"><ArrowLeft className="h-4 w-4" />{backLabel}</button>
      <div className="ml-auto flex items-center">
        <button type="button" aria-label="上一位選手" onClick={() => step(-1)} className="flex h-10 w-10 items-center justify-center text-ink"><ChevronLeft className="h-4 w-4" /></button>
        <select aria-label="換選手" value={athlete.id} onChange={(e) => onSwitch(e.target.value)} className="h-10 w-40 rounded-xs border border-line bg-surface px-2 font-bold text-ink">
          {groups.map((g) => {
            const own = athletes.filter((a) => (a.groupId || 'distance') === g.id);
            return own.length ? <optgroup key={g.id} label={g.name}>{own.map((a) => <option key={a.id} value={a.id}>{a.name} · {a.mainEvent}</option>)}</optgroup> : null;
          })}
        </select>
        <button type="button" aria-label="下一位選手" onClick={() => step(1)} className="flex h-10 w-10 items-center justify-center text-ink"><ChevronRight className="h-4 w-4" /></button>
      </div>
    </div>
  );
}
