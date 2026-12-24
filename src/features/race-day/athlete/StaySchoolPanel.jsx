import { HALF_LABEL, HALVES } from '../meetDayModel';

/** 比賽期間、今天留在學校的人 */
export default function StaySchoolPanel({ title, day, nextText, onOpenPlan }) {
  const plain = HALVES.every((h) => day[h].kind === 'class' && !day[h].note);
  return (
    <section data-guide="race-school" className="field-sheet space-y-4 p-5">
      <div><p className="text-sm text-muted">{title}</p><h1 className="mt-1 text-2xl font-black text-ink">今天在學校</h1></div>
      {plain ? <p className="text-base text-ink">照常上課，課表照練</p> : (
        <dl className="space-y-2 text-base">{HALVES.map((h) => <div key={h} className="flex gap-4"><dt className="w-12 shrink-0 text-muted">{HALF_LABEL[h]}</dt><dd className="text-ink">{day[h].text}{day[h].chaperone && <span className="ml-2 text-sm text-muted">{day[h].chaperone}</span>}</dd></div>)}</dl>
      )}
      <button type="button" onClick={onOpenPlan} className="h-12 w-full rounded-xs bg-track text-base font-bold text-white">看今天的課表</button>
      {nextText && <p className="border-t border-line pt-3 text-sm text-muted">{nextText}</p>}
    </section>
  );
}
