import { lapPlan } from '../../../engine/core/trackLaps';

/** 每圈幾秒＋過線時間。沒有目標速度或不到一圈就不顯示 */
export default function LapStrip({ rx, step, trackM = 200 }) {
  if (!rx || rx.loaded || rx.isPendingBaseline || rx.effortOnly || step?.hill) return null;
  const plan = lapPlan({
    vLo: rx.vLo,
    vHi: rx.vHi,
    trackM,
    distanceM: step.unit === 'time' ? 0 : step.distanceM,
    durationSec: step.unit === 'time' ? step.durationSec : 0,
  });
  if (!plan) return null;
  return (
    <div className="space-y-1 rounded-xs bg-surface px-2.5 py-1.5 tabular-nums border border-line/70">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-xs text-muted">
          每圈 {trackM}m{plan.about ? `，約 ${plan.laps} 圈` : ''}
        </span>
        <strong className="font-scoreboard text-2xl font-extrabold text-track">{plan.lapText}</strong>
      </div>
      {plan.crossings.length > 1 && (
        <ol className="flex flex-wrap gap-x-4 gap-y-1 border-t border-line/60 pt-1" aria-label="過線時間">
          {plan.crossings.map((c) => (
            <li key={c.atM} className="text-xs text-muted">
              {c.atM} <strong className="text-sm text-ink">{c.text}</strong>
            </li>
          ))}
          {plan.more && <li className="text-xs text-muted">…</li>}
        </ol>
      )}
    </div>
  );
}
