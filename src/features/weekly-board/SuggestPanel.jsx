import { useDeferredValue, useMemo, useState } from 'react';
import { AlertTriangle, Plus, Wrench } from 'lucide-react';
import { QUALITIES, QUALITY_IDS } from '../../engine/core/periodization/periodRules';
import { nameOfAll, titleOfItems, whenOf } from '../../engine/core/periodization/suggestions';
import { round } from '../periodization/usePeriodPlanner';

const MAX_NOTES = 3;

function Progress({ target, got }) {
  const rows = QUALITY_IDS.filter((q) => (target[q] || 0) >= 0.1 || (got[q] || 0) >= 0.1);
  const scale = Math.max(1, ...rows.map((q) => Math.max(target[q] || 0, got[q] || 0)));
  return (
    <ul className="space-y-1.5">
      {rows.map((q) => (
        <li key={q} className="grid grid-cols-[4rem_1fr_3.5rem] items-center gap-2">
          <span className="text-ink">{QUALITIES[q].label}</span>
          <span className="relative h-2.5 rounded-xs bg-subtle">
            <span className="absolute inset-y-0 left-0 rounded-xs bg-turf" style={{ width: `${((got[q] || 0) / scale) * 100}%` }} />
            {(target[q] || 0) >= 0.1 && <span className="absolute -inset-y-0.5 w-0.5 bg-mark" style={{ left: `calc(${((target[q] || 0) / scale) * 100}% - 1px)` }} />}
          </span>
          <span className="text-right font-mono text-ink">{round(got[q] || 0)}{(target[q] || 0) >= 0.1 && <span className="text-muted">/{round(target[q])}</span>}</span>
        </li>
      ))}
    </ul>
  );
}

/** 一條提醒；有解法的直接給按鈕 */
function Note({ note, fix, onApply }) {
  return (
    <li className={`rounded-xs border p-2.5 ${note.level === 3 ? 'border-track/40 bg-track-tint' : 'border-line bg-surface'}`}>
      <p className={`flex gap-1.5 leading-relaxed ${note.level === 3 ? 'font-bold text-track' : 'text-ink'}`}>
        {note.level === 3 && <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />}{note.text}
      </p>
      {fix && (
        <>
          <p className="mt-1 leading-relaxed text-ink">{fix.text}</p>
          <button type="button" onClick={() => onApply(fix.changes)} className="mt-2 inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-xs border border-track/40 bg-surface font-bold text-track"><Wrench className="h-3.5 w-3.5" />照這樣改</button>
        </>
      )}
      {note.problem && note.level === 3 && !fix && <p className="mt-1 text-muted">只改一堂解決不了，可以減少時段，或按「重排」。</p>}
    </li>
  );
}

/** 排課建議：要處理的、接下來排什麼、本週進度 */
export default function SuggestPanel({ planner, onOpenAthlete }) {
  const { review, env, missingPb, hasContent, phase, weeksToMeet } = planner;
  const [all, setAll] = useState(false);
  const ready = useDeferredValue(planner);
  const steps = useMemo(() => ready.next(3),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ready.board, ready.env]);
  // 還差的量，「接下來可以排」已經給了做法，就不在這裡重複
  const notes = planner.notes.filter((n) => !n.short || !steps.length);
  const shownNotes = all ? notes : notes.slice(0, MAX_NOTES);
  const count = shownNotes.length;
  const fixes = useMemo(() => new Map(shownNotes.map((n) => [n.text, n.problem ? ready.fix(n.problem) : null])),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ready.board, ready.env, count, steps]);

  return (
    <div className="space-y-5 text-xs">
      {hasContent && (
        <section>
          <h3 className="mb-1.5 font-bold text-ink">要注意</h3>
          {count ? <ul className="space-y-1.5">{shownNotes.map((n) => <Note key={n.text} note={n} fix={fixes.get(n.text)} onApply={planner.apply} />)}</ul>
            : <p className="text-turf">間隔、高強度課數和比重都在範圍內。</p>}
          {notes.length > MAX_NOTES && <button type="button" onClick={() => setAll((v) => !v)} className="min-h-10 font-bold text-muted">{all ? '收合' : `還有 ${notes.length - MAX_NOTES} 項`}</button>}
          {missingPb.length > 0 && (
            <div className="mt-1.5 rounded-xs border border-sand/40 bg-sand-tint p-2.5 text-ink">
              <p>{missingPb.length} 人缺成績，看不到自己的目標秒數。點名字補上：</p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {missingPb.map(({ athlete, events }) => <button key={athlete.id} type="button" onClick={() => onOpenAthlete?.(athlete)} className="min-h-9 rounded-xs border border-sand/40 bg-surface px-2 font-bold text-ink">{athlete.name} <span className="font-normal text-muted">{events.join('、')}</span></button>)}
              </div>
            </div>
          )}
          {phase === 'COMP' && weeksToMeet === 3 && <p className="mt-1.5 leading-relaxed text-sand">剛進比賽期。短跑的腿後傷多發生在準備期轉比賽期，速度請分幾週加上去。</p>}
        </section>
      )}

      <section>
        <h3 className="mb-1.5 font-bold text-ink">{hasContent ? '接下來可以排' : '想自己排，可以從這幾堂開始'}</h3>
        {steps.length ? (
          <ul className="space-y-1.5">
            {steps.map((o) => (
              <li key={`${o.i}-${nameOfAll(o.items)}`} className="flex items-stretch rounded-xs border border-line bg-surface">
                <div className="min-w-0 flex-1 p-2.5">
                  <div className="font-mono font-bold text-track">{whenOf(o.slot)}</div>
                  <div className="font-bold text-ink">{titleOfItems(o.items)}</div>
                  <div className="leading-relaxed text-ink">{nameOfAll(o.items)}</div>
                  <div className="text-muted">{o.workoutId ? '課表庫 · ' : ''}{o.why}</div>
                </div>
                <button type="button" aria-label={`把${titleOfItems(o.items)}排到${whenOf(o.slot)}`} onClick={() => planner.apply(o.changes)} className="flex w-14 shrink-0 flex-col items-center justify-center gap-0.5 border-l border-line font-bold text-track"><Plus className="h-4 w-4" />排入</button>
              </li>
            ))}
          </ul>
        ) : <p className="leading-relaxed text-muted">{!planner.ready ? '先勾選手，才知道要照哪個項目和年級建議。' : hasContent ? '這週的量已經夠了，空著的時段留給恢復。' : '先在「週期」選好時段，這裡會列出建議。'}</p>}
      </section>

      <section>
        <div className="mb-2 flex items-baseline justify-between">
          <h3 className="font-bold text-ink">本週進度</h3>
          <span className="text-muted">高強度課 <strong className="font-mono text-ink">{review.key}</strong>/{env.keyCap} 堂</span>
        </div>
        <Progress target={env.target} got={review.got} />
        <p className="mt-1.5 text-[0.6875rem] text-muted">單位是堂，黑線是目標。輕鬆跑 30 分鐘算 1 堂。</p>
      </section>
    </div>
  );
}
