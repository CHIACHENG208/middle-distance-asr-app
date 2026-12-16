/** 週課表上的配速摘要：短跑看單趟與速度，中長跑看 200m／400m */
export default function PaceSummary({ seg, large = false }) {
  if (!seg) return null;
  const strong = large ? 'font-scoreboard text-base font-extrabold text-track' : 'font-bold text-track';
  if (seg.sprintView) {
    return (
      <div className="font-mono text-muted num-precision">
        <div>單趟 {seg.unitVal}m <strong className={strong}>{seg.repTarget}</strong></div>
        <div>{seg.speedMsText}</div>
      </div>
    );
  }
  return null;
}

/** 分段課或多區塊課：每一段的目標都要看得到 */
export function StepTargets({ items, large = false }) {
  return (
    <ol className={`space-y-0.5 font-mono num-precision ${large ? 'text-xs' : 'text-[0.6875rem]'}`}>
      {items.map((it, i) => (
        <li key={i} className="flex flex-wrap items-baseline justify-between gap-x-2 border-b border-line/50 pb-0.5 last:border-b-0">
          <span className="text-ink">{it.label} <span className="text-muted">{it.formula}</span></span>
          <strong className={it.pending ? 'text-sand' : 'text-track'}>{it.target}</strong>
        </li>
      ))}
    </ol>
  );
}
