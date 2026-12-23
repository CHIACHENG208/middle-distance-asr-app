import { lapPlan } from '../../../engine/core/trackLaps';

/** 每圈幾秒＋過線時間。沒有目標速度或不到一圈就不顯示 */
export default function LapStrip({ rx, step, trackM = 200, small = false }) {
  if (!rx || rx.loaded || rx.isPendingBaseline || rx.effortOnly || step?.hill) return null;
  const plan = lapPlan({
    vLo: rx.vLo,
    vHi: rx.vHi,
    trackM,
    distanceM: step.unit === 'time' ? 0 : step.distanceM,
    durationSec: step.unit === 'time' ? step.durationSec : 0,
  });
  if (!plan) return null;
  const crossings = plan.crossings.map((c) => (
    <li key={c.atM} className="text-xs text-muted">{c.atM} <strong className="text-sm text-ink">{c.text}</strong></li>
  ));
  // 金字塔、分段課每一段都有，縮成一行才不會太長
  if (small) {
    return <ol className="flex flex-wrap items-baseline gap-x-3 tabular-nums" aria-label="過線時間">{crossings.length > 1 ? crossings : <li className="text-xs text-muted">每圈 <strong className="text-sm text-ink">{plan.lapText}</strong></li>}</ol>;
  }
  return (
    <div className="space-y-1 border-y border-line/60 py-1.5 tabular-nums">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-xs text-muted">
          每圈 {trackM}m{plan.about ? `，約 ${plan.laps} 圈` : ''}
        </span>
        <strong className="font-scoreboard text-2xl font-extrabold text-track">{plan.lapText}</strong>
      </div>
      {plan.crossings.length > 1 && (
        <ol className="flex flex-wrap gap-x-4 gap-y-1" aria-label="過線時間">
          {crossings}
          {plan.more && <li className="text-xs text-muted">…</li>}
        </ol>
      )}
    </div>
  );
}
