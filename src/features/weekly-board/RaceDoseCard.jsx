import { Minus, Plus } from 'lucide-react';
import { QUALITIES } from '../../engine/core/periodization/periodRules';

const STEP = 0.25;
const btn = 'flex h-11 w-11 items-center justify-center rounded-xs border border-line bg-surface text-ink disabled:opacity-30';

/** 比賽算進這週的量：抵掉幾堂，可以改，也可以不算 */
export default function RaceDoseCard({ planner }) {
  const { canCountRace, countRace, raceDose, raceWeek, weights, setPeriod } = planner;
  if (!raceWeek.racers) return null;
  if (!canCountRace) {
    return raceWeek.enough ? null : <p className="rounded-xs border border-line bg-paper px-3 py-2 leading-relaxed text-ink">勾選的 {raceWeek.total} 人裡只有 {raceWeek.racers} 人這週有比賽，這份課表不扣比賽的量。要扣就把他們另外排一份。</p>;
  }
  const rows = Object.keys({ ...raceWeek.dose, ...raceDose }).filter((q) => weights[q] > 0);
  if (!rows.length) return null;
  const set = (q, v) => setPeriod({ raceDose: { ...raceDose, [q]: Math.max(0, Math.round(v * 4) / 4) } });
  return (
    <div className="space-y-2 rounded-xs border border-line bg-paper p-3">
      <div className="flex items-center justify-between gap-2">
        <span><strong className="block text-ink">這週比賽抵掉的課</strong><span className="text-muted">{countRace ? '平均每人，已經從這週的量扣掉' : '沒有扣，照平常的量排'}</span></span>
        <button type="button" aria-pressed={countRace} onClick={() => setPeriod({ countRace: !countRace })} className={`h-11 shrink-0 rounded-xs border px-3 font-bold ${countRace ? 'border-ink bg-ink text-white' : 'border-line bg-surface text-ink'}`}>{countRace ? '有算' : '不算'}</button>
      </div>
      {countRace && rows.map((q) => (
        <div key={q} className="flex items-center justify-between gap-2">
          <span className="font-bold text-ink">{QUALITIES[q].label}</span>
          <span className="flex items-center gap-1">
            <button type="button" aria-label={`${QUALITIES[q].label}少一點`} disabled={!raceDose[q]} onClick={() => set(q, (raceDose[q] || 0) - STEP)} className={btn}><Minus className="h-4 w-4" /></button>
            <span className="w-16 text-center font-bold tabular-nums text-ink">{raceDose[q] || 0} 堂</span>
            <button type="button" aria-label={`${QUALITIES[q].label}多一點`} onClick={() => set(q, (raceDose[q] || 0) + STEP)} className={btn}><Plus className="h-4 w-4" /></button>
          </span>
        </div>
      ))}
    </div>
  );
}
