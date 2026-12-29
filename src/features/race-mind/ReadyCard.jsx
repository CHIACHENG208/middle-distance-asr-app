import { useState } from 'react';
import { X } from 'lucide-react';
import { MAX_PLANS, MAX_STEPS, planChoicesFor, readyPlans, SAY_CUE, STEP_CHOICES, toggleStep } from './mindModel';

const EXAMPLE = { jumps: ['最後兩步加快', '蹬地'], sprint: ['前 30m 壓低', '推地'], distance: ['第一圈不要衝', '放鬆'] };
const field = 'h-11 w-full border-b border-line bg-transparent text-base font-bold text-ink outline-none focus:border-track placeholder:font-normal placeholder:text-muted disabled:opacity-60';

/** 上場前：自己寫一個動作、一句話、固定的順序。平常先練，比賽照做 */
export default function ReadyCard({ mind, onChange, groupId, mainEvent, onStart, preview = false }) {
  const filled = Boolean(mind.focus || mind.cue || mind.steps.length || readyPlans(mind).length);
  const [editing, setEditing] = useState(!filled);
  const [own, setOwn] = useState('');
  const [exFocus, exCue] = EXAMPLE[groupId] || EXAMPLE.distance;
  const full = mind.steps.length >= MAX_STEPS;
  const plans = mind.plans || [];
  const setPlan = (i, patch) => onChange({ plans: plans.map((p, k) => (k === i ? { ...p, ...patch } : p)) });
  const addOwn = () => {
    const t = own.trim();
    if (!t || full) return;
    if (!mind.steps.includes(t)) onChange({ steps: [...mind.steps, t] });
    setOwn('');
  };

  return (
    <section data-guide="ready" className="field-sheet p-4">
      <div className="band-top mb-3 flex min-h-12 items-center justify-between gap-3 py-0">
        <h2 className="text-base font-black text-ink">上場前</h2>
        {!preview && filled && <button type="button" onClick={() => setEditing((v) => !v)} className="link-text -mr-2 h-11 px-2 text-sm font-bold text-ink">{editing ? '好了' : '改'}</button>}
      </div>

      {preview && <p className="pb-2 text-sm text-muted">選手自己填，只存在他的手機，教練看不到。</p>}

      {!editing && !preview ? (
        <div className="space-y-3">
          {mind.focus && <p><span className="block text-sm text-muted">這場做到</span><strong className="text-lg text-ink">{mind.focus}</strong></p>}
          {mind.cue && <p><span className="block text-sm text-muted">對自己說</span><strong className="text-lg text-ink">{mind.cue}</strong></p>}
          {mind.steps.length > 0 && <ol className="flex flex-wrap gap-x-4 gap-y-1 text-base text-ink">{mind.steps.map((s, i) => <li key={s}><span className="mr-1 tabular-nums text-muted">{i + 1}</span>{s}</li>)}</ol>}
          {readyPlans(mind).map((p) => <p key={p.when} className="text-base text-ink"><span className="text-muted">如果</span>{p.when}，<span className="text-muted">我就</span><strong>{p.then}</strong></p>)}
        </div>
      ) : (
        <fieldset disabled={preview} className="min-w-0 space-y-4">
          <label className="block"><span className="text-sm text-muted">這場做到一個動作</span><input value={mind.focus} maxLength={30} onChange={(e) => onChange({ focus: e.target.value })} placeholder={`例：${exFocus}`} className={field} /></label>
          <label className="block"><span className="text-sm text-muted">對自己說，越短越好</span><input value={mind.cue} maxLength={40} onChange={(e) => onChange({ cue: e.target.value })} placeholder={`例：${exCue}`} className={field} /></label>
          <div>
            <div className="text-sm text-muted">每次都照這個順序，最多 {MAX_STEPS} 個</div>
            {mind.steps.length > 0 && (
              <ol className="mt-1 divide-y divide-line">
                {mind.steps.map((s, i) => <li key={s} className="flex items-center gap-3 text-base font-bold text-ink"><span className="w-4 tabular-nums text-muted">{i + 1}</span><span className="min-w-0 flex-1">{s}</span><button type="button" aria-label={`拿掉${s}`} onClick={() => onChange({ steps: mind.steps.filter((x) => x !== s) })} className="flex h-11 w-11 items-center justify-center text-muted"><X className="h-4 w-4" /></button></li>)}
              </ol>
            )}
            {!full && (
              <div className="mt-2 flex flex-wrap gap-2">
                {STEP_CHOICES.filter((s) => !mind.steps.includes(s)).map((s) => <button key={s} type="button" onClick={() => onChange({ steps: toggleStep(mind.steps, s) })} className="link-pick h-11 rounded-xs border border-line px-3 text-sm font-bold text-ink disabled:opacity-60">{s}</button>)}
                <span className="flex min-w-0 flex-1 basis-40 gap-2"><input aria-label="自己加一個動作" value={own} maxLength={14} onChange={(e) => setOwn(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); addOwn(); } }} placeholder="自己打" className="h-11 min-w-0 flex-1 rounded-xs border border-line bg-surface px-3 text-base text-ink outline-none focus:border-track placeholder:text-muted" />{own.trim() && <button type="button" onClick={addOwn} className="h-11 shrink-0 rounded-xs border border-line px-3 text-sm font-bold text-ink">加</button>}</span>
              </div>
            )}
            {mind.steps.includes(SAY_CUE) && !mind.cue && <p className="mt-2 text-sm text-muted">上面「對自己說」還沒寫。</p>}
          </div>
          <div className="space-y-2">
            <div className="text-sm text-muted">遇到狀況怎麼辦，最多 {MAX_PLANS} 個</div>
            {plans.map((p, i) => (
              <div key={i} className="flex items-end gap-2 rounded-xs border border-line px-3 pb-3 pt-1">
                <div className="min-w-0 flex-1">
                  <label className="flex items-center gap-2"><span className="shrink-0 text-sm text-muted">如果</span><input value={p.when} maxLength={24} onChange={(e) => setPlan(i, { when: e.target.value })} className={field} /></label>
                  <label className="flex items-center gap-2"><span className="shrink-0 text-sm text-muted">我就</span><input value={p.then} maxLength={30} onChange={(e) => setPlan(i, { then: e.target.value })} className={field} /></label>
                </div>
                <button type="button" aria-label={`拿掉第 ${i + 1} 個狀況`} onClick={() => onChange({ plans: plans.filter((_, k) => k !== i) })} className="flex h-11 w-9 shrink-0 items-center justify-center text-muted"><X className="h-4 w-4" /></button>
              </div>
            ))}
            {plans.length < MAX_PLANS && (
              <div className="flex flex-wrap gap-2">
                {planChoicesFor(groupId, mainEvent).filter((c) => !plans.some((p) => p.when === c.when)).map((c) => <button key={c.when} type="button" onClick={() => onChange({ plans: [...plans, c] })} className="min-h-11 rounded-xs border border-line px-3 text-left text-sm font-bold text-ink disabled:opacity-60">{c.when}</button>)}
                <button type="button" onClick={() => onChange({ plans: [...plans, { when: '', then: '' }] })} className="h-11 rounded-xs border border-line px-3 text-sm font-bold text-ink disabled:opacity-60">自己寫</button>
              </div>
            )}
          </div>
        </fieldset>
      )}

      {!preview && <button type="button" onClick={onStart} className="mt-4 h-12 w-full rounded-xs border border-line text-base font-bold text-ink">照著做一次</button>}
    </section>
  );
}
