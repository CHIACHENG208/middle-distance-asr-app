import NumberInput from '../../components/common/NumberInput';
import { useState } from 'react';
import { Lock, Unlock } from 'lucide-react';
import { QUALITIES, QUALITY_IDS } from '../../engine/core/periodization/periodRules';
import { rebalance } from '../../engine/core/periodization/periodSettings';

/** 一列一種能力；調一項，其他沒鎖的依比例補到 100% */
export default function WeightEditor({ weights, onChange }) {
  const [locked, setLocked] = useState([]);
  const set = (q, v) => onChange(rebalance(weights, q, v, locked));
  const used = QUALITY_IDS.filter((q) => (weights[q] || 0) > 0);
  const unused = QUALITY_IDS.filter((q) => !(weights[q] > 0));
  return (
    <div className="space-y-1.5">
      {used.map((q) => {
        const isLocked = locked.includes(q);
        return (
          <div key={q} className="grid grid-cols-[4.5rem_1fr_3.75rem_2.25rem] items-center gap-2">
            <label htmlFor={`w-${q}`} className="font-bold text-ink">{QUALITIES[q].label}</label>
            <input id={`w-${q}`} type="range" min="0" max="80" value={weights[q]} disabled={isLocked} onChange={(e) => set(q, e.target.value)} className="h-9 w-full accent-track disabled:opacity-40" />
            <div className="flex items-center gap-0.5">
              <NumberInput min="0" max="100" inputMode="numeric" aria-label={`${QUALITIES[q].label}百分比`} value={weights[q]} disabled={isLocked} onChange={(e) => set(q, e.target.value)} className="h-9 w-11 rounded-xs border border-line bg-surface px-1 text-right font-mono font-bold text-ink disabled:opacity-50" />
              <span className="text-muted">%</span>
            </div>
            <button type="button" aria-label={isLocked ? `解除固定${QUALITIES[q].label}` : `固定${QUALITIES[q].label}`} aria-pressed={isLocked} onClick={() => setLocked((p) => (isLocked ? p.filter((x) => x !== q) : [...p, q]))} className={`flex h-9 w-9 items-center justify-center rounded-xs border ${isLocked ? 'border-ink bg-ink text-white' : 'border-line bg-surface text-muted'}`}>
              {isLocked ? <Lock className="h-3.5 w-3.5" /> : <Unlock className="h-3.5 w-3.5" />}
            </button>
          </div>
        );
      })}
      {unused.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          <span className="text-muted">加入：</span>
          {unused.map((q) => (
            <button key={q} type="button" onClick={() => set(q, 5)} className="min-h-9 rounded-xs border border-line bg-surface px-2.5 font-bold text-ink hover:border-track">＋{QUALITIES[q].label}</button>
          ))}
        </div>
      )}
    </div>
  );
}
