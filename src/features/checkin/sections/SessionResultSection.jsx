import NumberInput from '../../../components/common/NumberInput';
import { INCOMPLETE_REASONS } from '../sessionResult';

const chip = (active) =>
  `min-h-11 min-w-11 rounded-xs border px-3 text-sm font-bold transition ${
    active ? 'border-track bg-track text-white' : 'border-line bg-paper text-ink hover:bg-subtle'
  }`;

/** 今天的主課做了幾趟。選填；不預先選好，避免照抄 */
export default function SessionResultSection({ plans, draft, patch }) {
  const withReps = plans.filter((p) => p.plannedReps);
  if (!withReps.length) return null;
  const plan = withReps.length === 1 ? withReps[0] : withReps.find((p) => p.key === draft.sessionPlanKey);
  const unit = plan?.plannedUnit || '趟';
  const done = draft.completedReps;
  const pick = (completedReps) =>
    patch({ completedReps, sessionPlanKey: plan.key, incompleteReason: completedReps < plan.plannedReps ? draft.incompleteReason : null });

  return (
    <section className="max-w-[540px] space-y-3 rounded-xs border border-line bg-surface p-3">
      <div>
        <h3 className="text-sm font-bold text-ink">主課完成幾{unit}？（選填）</h3>
        {plan && <p className="text-xs text-muted">{plan.label}，預定 {plan.plannedReps} {unit}</p>}
      </div>
      {withReps.length > 1 && (
        <div className="flex flex-wrap gap-1.5">
          {withReps.map((p) => (
            <button key={p.key} type="button" aria-pressed={plan?.key === p.key}
              onClick={() => patch({ sessionPlanKey: p.key, completedReps: null, incompleteReason: null })}
              className={chip(plan?.key === p.key)}>
              {p.label}
            </button>
          ))}
        </div>
      )}
      {plan && (
        <>
          {plan.plannedReps <= 12 ? (
            <div className="flex flex-wrap gap-1.5">
              {Array.from({ length: plan.plannedReps + 1 }, (_, n) => (
                <button key={n} type="button" aria-pressed={done === n} onClick={() => pick(n)} className={chip(done === n)}>
                  {n === plan.plannedReps ? `${n} 全部完成` : n}
                </button>
              ))}
            </div>
          ) : (
            <NumberInput inputMode="numeric" min="0" max={plan.plannedReps} aria-label={`完成${unit}數`}
              placeholder={`0–${plan.plannedReps}`} value={done ?? ''}
              onChange={(e) => (e.target.value === ''
                ? patch({ completedReps: null, incompleteReason: null })
                : pick(Math.min(plan.plannedReps, Math.max(0, Math.round(Number(e.target.value))))))}
              className="h-11 w-32 rounded-xs border border-line bg-paper px-3 font-mono text-base font-bold text-ink" />
          )}
          {done !== null && done < plan.plannedReps && (
            <div className="space-y-1.5">
              <p className="text-xs font-bold text-ink">沒有做完的主要原因</p>
              <div className="flex flex-wrap gap-1.5">
                {INCOMPLETE_REASONS.map((r) => (
                  <button key={r.id} type="button" aria-pressed={draft.incompleteReason === r.id}
                    onClick={() => patch({ incompleteReason: r.id })} className={chip(draft.incompleteReason === r.id)}>
                    {r.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}
