import NumberInput from '../../components/common/NumberInput';
import { useMemo, useState } from 'react';
import ModalPortal from '../../components/common/ModalPortal';
import { Check, Plus, Search, Trash2, X } from 'lucide-react';
import { allExercises, EXERCISE_PATTERNS } from '../../data/exerciseLibrary';
import { fixedLoadText } from '../workouts/strengthLoad';
import { useOptionalConfig } from '../../contexts/ConfigContext';
import { normalizePeriodSettings } from '../../engine/core/periodization/periodSettings';

const UNIT = { reps: '下', per_side: '下/邊', seconds: '秒', m: 'm', meters: '公尺', min: '分' };
const doseText = (x) => {
  if (x.type === 'circuit') return `${x.sets}×${x.reps}`;
  const unit = x.type === 'strength' ? UNIT[x.measure] : UNIT[x.unit] || x.unit;
  return `${x.sets}×${x.reps}${unit}${x.pct ? ` @${x.pct}%` : ''}${fixedLoadText(x)}`;
};
const EMPTY = { name: '', pattern: 'squat', sets: 3, reps: 8 };

function CustomForm({ onSave, onCancel }) {
  const [form, setForm] = useState(EMPTY);
  const set = (k, v) => setForm((p) => ({ ...p, [k]: v }));
  return (
    <div className="space-y-2 rounded-xs border border-line bg-paper p-3">
      <input type="text" aria-label="動作名稱" autoFocus value={form.name} onChange={(e) => set('name', e.target.value)} placeholder="動作名稱" className="h-11 w-full rounded-xs border border-line bg-surface px-3 text-sm text-ink" />
      <div className="grid grid-cols-3 gap-2">
        <label className="text-muted">分類
          <select value={form.pattern} onChange={(e) => set('pattern', e.target.value)} className="mt-1 h-10 w-full rounded-xs border border-line bg-surface px-1 text-ink">{EXERCISE_PATTERNS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}</select>
        </label>
        <label className="text-muted">組數<NumberInput min="1" max="20" value={form.sets} onChange={(e) => set('sets', Number(e.target.value))} className="mt-1 h-10 w-full rounded-xs border border-line bg-surface px-2 text-ink" /></label>
        <label className="text-muted">每組次數<NumberInput min="1" max="200" value={form.reps} onChange={(e) => set('reps', Number(e.target.value))} className="mt-1 h-10 w-full rounded-xs border border-line bg-surface px-2 text-ink" /></label>
      </div>
      <div className="flex gap-2">
        <button type="button" onClick={onCancel} className="h-10 px-3 font-bold text-muted">取消</button>
        <button type="button" disabled={!form.name.trim()} onClick={() => onSave({ ...form, name: form.name.trim(), sets: Math.max(1, form.sets || 1), reps: Math.max(1, form.reps || 1) })} className="h-10 flex-1 rounded-xs bg-ink font-bold text-white disabled:opacity-40">存到動作庫</button>
      </div>
    </div>
  );
}

/** 動作庫：勾選單一動作，自由組合成一堂課 */
export default function ExercisePicker({ onAdd, onClose, startPattern = 'all' }) {
  const cfg = useOptionalConfig();
  const settings = normalizePeriodSettings(cfg?.appConfig?.period_settings);
  const custom = settings.exercises;
  const [query, setQuery] = useState('');
  const [pattern, setPattern] = useState(startPattern);
  const [picked, setPicked] = useState([]);
  const [adding, setAdding] = useState(false);
  const list = useMemo(() => allExercises(custom), [custom]);
  const q = query.trim().toLowerCase();
  const shown = list.filter((x) => (pattern === 'all' || x.pattern === pattern) && (!q || x.name.toLowerCase().includes(q)));
  const saveCustom = (exercises) => cfg?.updateAppConfig?.({ period_settings: { ...settings, exercises } }, { silent: true });
  const toggle = (id) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  return (
    <ModalPortal>
      <div className="fixed inset-0 z-[90] flex items-end justify-center bg-ink/60 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label="動作庫">
        <div className="flex h-[90dvh] w-full max-w-2xl flex-col overflow-hidden field-sheet text-xs">
        <div className="flex items-center justify-between bg-ink px-4 py-2 text-white">
          <h2 className="font-editorial-title text-base font-bold">動作庫</h2>
          <button type="button" aria-label="關閉動作庫" onClick={onClose} className="flex h-11 w-10 items-center justify-center"><X className="h-5 w-5" /></button>
        </div>
        <div className="space-y-2 border-b border-line bg-paper p-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input type="search" aria-label="搜尋動作" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="搜尋動作" className="h-11 w-full rounded-xs border border-line bg-surface pl-9 pr-3 text-sm text-ink" />
          </div>
          <div className="flex gap-1.5 overflow-x-auto pb-1">
            {[{ id: 'all', label: '全部' }, ...EXERCISE_PATTERNS].map((p) => (
              <button key={p.id} type="button" aria-pressed={pattern === p.id} onClick={() => setPattern(p.id)} className={`min-h-9 shrink-0 rounded-xs border px-2.5 font-bold ${pattern === p.id ? 'border-ink bg-ink text-white' : 'border-line bg-surface text-ink'}`}>{p.label}</button>
            ))}
          </div>
        </div>
        <div className="flex-1 space-y-1.5 overflow-y-auto bg-surface p-3">
          {shown.map((x) => {
            const on = picked.includes(x.id);
            return (
              <div key={x.id} className="flex gap-1.5">
                <button type="button" aria-pressed={on} onClick={() => toggle(x.id)} className={`flex min-h-12 flex-1 items-center gap-2.5 rounded-xs border px-3 py-1.5 text-left ${on ? 'border-track bg-track-tint' : 'border-line bg-surface'}`}>
                  <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-xs border ${on ? 'border-track bg-track text-white' : 'border-line'}`}>{on && <Check className="h-3.5 w-3.5" />}</span>
                  <span className="min-w-0 flex-1"><span className="block text-sm font-bold text-ink">{x.name}{x.level >= 2 && <span className="ml-1.5 rounded-xs bg-sand-tint px-1 py-0.5 text-[0.625rem] text-sand">{x.level === 3 ? '進階' : '需技術基礎'}</span>}</span>{x.cue && <span className="text-muted">{x.cue}</span>}</span>
                  <span className="shrink-0 font-mono text-ink">{doseText(x)}</span>
                </button>
                {x.custom && <button type="button" aria-label={`刪除${x.name}`} onClick={() => { saveCustom(custom.filter((c) => c.id !== x.id)); setPicked((p) => p.filter((id) => id !== x.id)); }} className="flex w-10 items-center justify-center rounded-xs border border-line text-muted hover:text-track"><Trash2 className="h-4 w-4" /></button>}
              </div>
            );
          })}
          {!shown.length && <p className="py-6 text-center text-muted">找不到這個動作，可以在下面自己加。</p>}
          {cfg?.updateAppConfig && (adding ? (
            <CustomForm onCancel={() => setAdding(false)} onSave={(ex) => { const id = `my-${Date.now().toString(36)}`; saveCustom([...custom, { ...ex, id }]); setPicked((p) => [...p, id]); setAdding(false); setQuery(''); setPattern('all'); }} />
          ) : (
            <button type="button" onClick={() => setAdding(true)} className="flex min-h-11 w-full items-center justify-center gap-1 rounded-xs border border-dashed border-line font-bold text-ink"><Plus className="h-4 w-4 text-track" />新增自己的動作</button>
          ))}
        </div>
        <div className="border-t border-line bg-paper p-3">
          <button type="button" disabled={!picked.length} onClick={() => onAdd(picked.map((id) => list.find((x) => x.id === id)).filter(Boolean))} className="h-12 w-full rounded-xs bg-track text-sm font-bold text-white disabled:opacity-40">{picked.length ? `加入 ${picked.length} 個動作` : '勾選要加入的動作'}</button>
        </div>
      </div>
      </div>
    </ModalPortal>
  );
}
