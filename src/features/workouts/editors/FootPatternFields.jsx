import { useState } from 'react';
import { Footprints, Minus, Plus } from 'lucide-react';
import {
  FOOT_PRESETS, MAX_PATTERN_STEPS, footLabel, footPatternText, normalizeFootPattern, parseFootText, roundsOf,
} from '../../../engine/core/footPattern';
import FootPatternDiagram from '../components/FootPatternDiagram';

const btn = 'inline-flex min-h-10 items-center justify-center rounded-xs border px-3 font-bold disabled:opacity-40';
const plain = 'border-line bg-surface text-ink hover:border-track';
const chip = (on) => `${btn} ${on ? 'border-ink bg-ink text-white' : plain}`;

/** 排跳步的左右腳。單位是「次」時，每組次數跟著「幾步 × 幾輪」走 */
export default function FootPatternFields({ item, onChange }) {
  const pattern = normalizeFootPattern(item.footPattern);
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState('');
  const [typeError, setTypeError] = useState(false);
  const byMeters = item.unit === 'm' || Boolean(item.once); // 公尺或只做一輪時，不動次數
  const rounds = pattern ? roundsOf(pattern, item.value) : 1;

  const apply = (next, times) => {
    const p = normalizeFootPattern(next);
    if (!p) {
      onChange({ footPattern: undefined });
      return;
    }
    const n = times ?? (pattern ? rounds : roundsOf(p, item.value));
    onChange({ footPattern: p, ...(byMeters ? {} : { value: p.steps.length * n }) });
  };

  if (!pattern && !open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className={`${btn} gap-1.5 border-dashed ${plain}`}>
        <Footprints className="h-3.5 w-3.5 text-track" />排左右腳
      </button>
    );
  }

  const base = pattern || { steps: [] };
  const steps = base.steps;
  const last = steps[steps.length - 1];
  const full = steps.length >= MAX_PATTERN_STEPS;
  const add = (f) => apply({ ...base, steps: [...steps, { f }] });
  const submitText = () => {
    const res = parseFootText(typed);
    setTypeError(!res);
    if (!res) return;
    apply(res.pattern, res.times);
    setTyped('');
  };

  return (
    <div className="space-y-2.5 rounded-xs border border-line bg-paper p-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="font-bold text-ink">左右腳怎麼踩</span>
        <button type="button" onClick={() => { onChange({ footPattern: undefined }); setOpen(false); }} className="min-h-10 px-2 font-bold text-muted hover:text-track">
          {pattern ? '不排左右腳' : '取消'}
        </button>
      </div>

      {pattern && <FootPatternDiagram pattern={pattern} contacts={item.once ? pattern.steps.length : item.value} unit={item.unit === 'm' ? 'm' : 'reps'} />}

      <div className="flex flex-wrap gap-1.5">
        {FOOT_PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            aria-pressed={footPatternText(p.pattern) === footPatternText(pattern)}
            onClick={() => apply(p.pattern, p.pattern.stand ? 1 : undefined)}
            className={chip(footPatternText(p.pattern) === footPatternText(pattern))}
          >
            {p.label}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap gap-1.5">
        {['L', 'R', 'B'].map((f) => (
          <button key={f} type="button" disabled={full} onClick={() => add(f)} className={`${btn} ${plain}`}>＋{footLabel(f, base.rel)}腳</button>
        ))}
        <button
          type="button"
          disabled={!last}
          onClick={() => apply({ ...base, steps: [...steps.slice(0, -1), { f: last.f, small: !last.small }] })}
          className={`${btn} ${plain}`}
        >
          最後一步改{last?.small ? '大跳' : '小跳'}
        </button>
        <button type="button" disabled={steps.length < 2} onClick={() => apply({ ...base, steps: steps.slice(0, -1) })} className={`${btn} ${plain}`}>刪一步</button>
      </div>

      <form onSubmit={(e) => { e.preventDefault(); submitText(); }} className="flex flex-wrap items-center gap-1.5">
        <input
          type="text"
          value={typed}
          onChange={(e) => { setTyped(e.target.value); setTypeError(false); }}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); submitText(); } }}
          aria-label="用打字排左右腳"
          placeholder="也可以打字：左墊左右墊右×2"
          className="h-10 min-w-[10rem] flex-1 rounded-xs border border-line bg-surface px-2 text-ink"
        />
        <button type="button" onClick={submitText} disabled={!typed.trim()} className={`${btn} ${plain}`}>套用</button>
        {typeError && <span role="alert" className="w-full text-track">看不懂。請用左、右、雙、墊，或正、反，最多 {MAX_PATTERN_STEPS} 步。左右和正反不要混用。</span>}
      </form>

      {pattern && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-ink">
          {!byMeters && (
            <span className="inline-flex items-center gap-1.5">
              一組重複
              <button type="button" aria-label="少一輪" disabled={rounds <= 1} onClick={() => apply(pattern, rounds - 1)} className={`${btn} ${plain} w-10 px-0`}><Minus className="h-3.5 w-3.5" /></button>
              <strong className="w-5 text-center font-mono">{rounds}</strong>
              <button type="button" aria-label="多一輪" disabled={rounds >= 20} onClick={() => apply(pattern, rounds + 1)} className={`${btn} ${plain} w-10 px-0`}><Plus className="h-3.5 w-3.5" /></button>
              輪
            </span>
          )}
          <label className="inline-flex min-h-10 items-center gap-1.5">
            <input type="checkbox" checked={Boolean(pattern.rel)} onChange={(e) => apply({ ...pattern, rel: e.target.checked })} className="h-4 w-4 accent-track" />
            用正反腳（依選手起跳腳換左右）
          </label>
          <label className="inline-flex min-h-10 items-center gap-1.5">
            <input type="checkbox" checked={Boolean(pattern.stand)} onChange={(e) => apply({ ...pattern, stand: e.target.checked })} className="h-4 w-4 accent-track" />
            從雙腳站立開始
          </label>
        </div>
      )}
    </div>
  );
}
