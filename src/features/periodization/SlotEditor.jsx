import { Plus, X } from 'lucide-react';
import { DAY } from './usePeriodPlanner';

const LENGTHS = [30, 45, 60, 75, 90, 120, 150];

/** 一週哪幾天練、一天幾練、幾點開始、練多久 */
export default function SlotEditor({ slots, onChange }) {
  const update = (target, patch) => onChange(slots.map((s) => (s === target ? { ...s, ...patch } : s)));
  const add = (day) => {
    const has = slots.filter((s) => s.day === day);
    const start = !has.length ? (day >= 5 ? '14:00' : '07:00') : has.some((s) => s.start >= '12:00') ? '07:00' : '16:00';
    onChange([...slots, { day, start, lenMin: 60 }].sort((a, b) => a.day - b.day || a.start.localeCompare(b.start)));
  };
  return (
    <ul className="divide-y divide-line rounded-xs border border-line bg-surface">
      {DAY.map((label, day) => {
        const own = slots.filter((s) => s.day === day);
        return (
          <li key={label} className="flex items-start gap-2 p-2">
            <span className="w-9 shrink-0 pt-2.5 font-bold text-ink">{label}</span>
            <div className="flex flex-1 flex-wrap items-center gap-1.5">
              {own.map((s, i) => (
                <span key={i} className="inline-flex items-center rounded-xs border border-line bg-paper">
                  <input type="time" aria-label={`${label}第 ${i + 1} 練開始時間`} value={s.start} onChange={(e) => e.target.value && update(s, { start: e.target.value })} className="h-10 w-[6.25rem] bg-transparent px-1.5 font-mono font-bold text-ink" />
                  <select aria-label={`${label}第 ${i + 1} 練長度`} value={s.lenMin} onChange={(e) => update(s, { lenMin: Number(e.target.value) })} className="h-10 border-l border-line bg-transparent px-1 text-ink">
                    {[...new Set([...LENGTHS, s.lenMin])].sort((a, b) => a - b).map((m) => <option key={m} value={m}>{m} 分</option>)}
                  </select>
                  <button type="button" aria-label={`移除${label}第 ${i + 1} 練`} onClick={() => onChange(slots.filter((x) => x !== s))} className="flex h-10 w-9 items-center justify-center text-muted hover:text-track"><X className="h-3.5 w-3.5" /></button>
                </span>
              ))}
              {!own.length && <span className="pt-0.5 text-muted">休息</span>}
              {own.length < 3 && (
                <button type="button" aria-label={`${label}增加一練`} onClick={() => add(day)} className="flex h-10 w-10 items-center justify-center rounded-xs border border-dashed border-line text-muted hover:border-track hover:text-track"><Plus className="h-4 w-4" /></button>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
