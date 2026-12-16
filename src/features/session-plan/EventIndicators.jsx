import { indicatorsFor } from '../../engine/core/eventIndicators';

/** 選手主項該看的指標與目前的值 */
export default function EventIndicators({ athlete }) {
  const info = indicatorsFor(athlete);
  if (!info) return null;
  return (
    <div className="space-y-1.5 rounded-xs border border-line bg-surface p-2 text-[0.6875rem] text-ink">
      <div className="font-bold">
        {info.profile.label}的參考指標{info.profile.aerobic ? <span className="font-normal text-muted">　有氧供能約 {info.profile.aerobic}</span> : null}
      </div>
      <ul className="space-y-1">
        {info.items.map((it) => (
          <li key={it.id}>
            <div className="flex flex-wrap justify-between gap-1">
              <span>{it.label}</span>
              <strong className={it.value ? 'text-track' : 'font-normal text-muted'}>{it.value || it.missing}</strong>
            </div>
            <div className="text-muted">{it.hint}</div>
          </li>
        ))}
      </ul>
    </div>
  );
}
