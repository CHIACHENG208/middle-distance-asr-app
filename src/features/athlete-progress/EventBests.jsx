import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import Spark from './Spark';
import { linkCls } from '../coach-home/HomeCard';
import { COMPARES, DEFAULT_COMPARES, comparisons, eventChoices, normalizeView, raceDays, shownEvents, toggleCompare, toggleEvent } from './eventCompare';

const COLS = ['', 'grid-cols-1', 'grid-cols-2'];

/** 個人頁的成績：最多兩個項目並排，下面是選好的比較。教練端、選手端共用；沒給 onChange 就不能改 */
export default function EventBests({ athlete, results, standards, view: rawView, onChange, allHref = '', className = 'field-sheet' }) {
  const [editing, setEditing] = useState(false);
  const view = useMemo(() => normalizeView(rawView), [rawView]);
  const choices = useMemo(() => eventChoices(athlete, results), [athlete, results]);
  const shown = useMemo(() => shownEvents(choices, view, results), [choices, view, results]);
  const compares = view.compares.length ? view.compares : DEFAULT_COMPARES;
  const cards = useMemo(
    () => shown.map((best) => ({ best, series: raceDays(results, best.event), lines: comparisons({ athlete, results, best, compares, standards }) })),
    [shown, athlete, results, compares, standards]
  );
  if (!cards.length) return null;
  const events = shown.map((b) => b.event);
  const save = (patch) => onChange({ events, compares, ...patch });

  return (
    <section data-guide="best" aria-label="成績" className={`${className} num-precision`}>
      <div className="card-band flex min-h-[3rem] items-center justify-between gap-2 py-0.5 pl-4 pr-2">
        <h2 className="text-base font-black text-ink">最佳成績</h2>
        <span className="flex shrink-0 items-center">
          {allHref && <Link to={allHref} className={linkCls}>每一場</Link>}
          {onChange && <button type="button" aria-expanded={editing} onClick={() => setEditing((v) => !v)} className={linkCls}>{editing ? '選好了' : '換項目'}</button>}
        </span>
      </div>
      {editing && (
        <div className="space-y-3 border-b border-line px-4 py-3">
          <Picker title="項目，最多兩個" items={choices.map((c) => ({ id: c.event, label: c.event }))} on={events} onPick={(id) => save({ events: toggleEvent(events, id) })} />
          <Picker title="要看的比較" items={COMPARES} on={compares} onPick={(id) => save({ compares: toggleCompare(compares, id) })} />
        </div>
      )}
      <div className={`grid divide-x divide-line pb-3 pt-3 ${COLS[cards.length]}`}>
        {cards.map(({ best, series, lines }) => (
          <div key={best.event} className="min-w-0 px-4">
            <div className="text-sm text-muted">{best.event}</div>
            <div className="flex flex-wrap items-center justify-between gap-x-2">
              <strong className="text-2xl font-black text-ink">{best.mark}</strong>
              <Spark event={best.event} series={series} />
            </div>
            {lines.length > 0 ? (
              <dl className="mt-2 space-y-2">
                {lines.map((x) => (
                  <div key={x.id}>
                    <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                      <dt className="text-sm text-muted">{x.label}</dt>
                      <dd className={`text-sm font-bold ${x.good ? 'text-turf' : 'text-ink'}`}>{x.text}</dd>
                    </div>
                    {x.note && <p className="text-xs text-muted">{x.note}</p>}
                  </div>
                ))}
              </dl>
            ) : <p className="mt-2 text-sm text-muted">再多比幾場就能比較</p>}
          </div>
        ))}
      </div>
    </section>
  );
}

function Picker({ title, items, on, onPick }) {
  return (
    <div role="group" aria-label={title}>
      <p className="mb-1.5 text-sm text-muted">{title}</p>
      <div className="pick-bar flex flex-wrap gap-2">
        {items.map((x) => {
          const active = on.includes(x.id);
          return <button key={x.id} type="button" aria-pressed={active} onClick={() => onPick(x.id)} className={`min-h-11 rounded-full border px-4 text-sm font-bold ${active ? 'border-ink bg-ink text-white' : 'border-line bg-surface text-ink hover:border-ink'}`}>{x.label}</button>;
        })}
      </div>
    </div>
  );
}
