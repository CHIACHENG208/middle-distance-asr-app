import NumberInput from '../../../components/common/NumberInput';
import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { PB_MODE_OPTIONS } from '../../../engine/core/pbIntensity';
import { parseRunText } from '../runTextParser';
import LoadFields from './LoadFields';

export const FIELD = 'h-10 w-20 rounded-xs border border-line bg-surface px-2.5 font-mono font-bold text-ink';
const num = (e) => Math.max(0, Number(e.target.value) || 0);

/** 數字欄位：標籤在上，寬度固定 */
export function Num({ label, value, onChange, ...rest }) {
  return (
    <label className="space-y-1">
      <span className="block text-muted">{label}</span>
      <NumberInput value={value} onChange={(e) => onChange(num(e))} className={FIELD} {...rest} />
    </label>
  );
}
/** 強度範圍：下限到上限放在一起 */
export function PctRange({ low, high, onChange }) {
  return (
    <div className="space-y-1">
      <span className="block text-muted">強度範圍</span>
      <div className="flex items-center gap-1.5 text-muted">
        <NumberInput aria-label="強度下限" value={low} onChange={(e) => onChange({ lowPct: num(e) })} className={FIELD} />到
        <NumberInput aria-label="強度上限" value={high} onChange={(e) => onChange({ highPct: num(e) })} className={FIELD} />%
      </div>
    </div>
  );
}

export function IntensitySelect({ value, onChange }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} className="h-10 w-52 max-w-full rounded-xs border border-line bg-surface px-2 font-bold text-ink">
      <optgroup label="個人最佳成績（PB）">
        {PB_MODE_OPTIONS.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
      </optgroup>
      <optgroup label="測驗與目標配速">
        <option value="MAS">% MAS（有氧速度）</option>
        <option value="ASR">% ASR（無氧儲備）</option>
        <option value="MSS">% MSS（極速衝刺）</option>
        <option value="RP800">% 800m 目標配速</option>
        <option value="RP1500">% 1500m 目標配速</option>
      </optgroup>
    </select>
  );
}

/** 單趟的距離或時間；單位可選公尺、秒、分 */
export function SizeInput({ value, onChange, label = '單趟' }) {
  const [unit, setUnit] = useState(value.unit !== 'time' ? 'm' : value.durationSec >= 60 && value.durationSec % 60 === 0 ? 'min' : 'sec');
  const shown = unit === 'm' ? value.distanceM : unit === 'min' ? Number(value.durationSec || 0) / 60 : value.durationSec;
  const write = (n, u) => onChange(u === 'm' ? { unit: 'dist', distanceM: n } : { unit: 'time', durationSec: u === 'min' ? Math.round(n * 60) : n });
  return (
    <div className="space-y-1">
      <span className="block text-muted">{label}</span>
      <div className="flex">
        <NumberInput min="0" aria-label={`${label}數值`} value={shown ?? ''} onChange={(e) => write(num(e), unit)} className={`${FIELD} rounded-r-none`} />
        <select
          aria-label={`${label}單位`}
          value={unit}
          onChange={(e) => {
            const next = e.target.value;
            setUnit(next);
            write(next === 'm' ? Number(value.distanceM) || 400 : next === 'min' ? Math.max(1, Math.round((Number(value.durationSec) || 60) / 60)) : Number(value.durationSec) || 60, next);
          }}
          className="h-10 w-[4.5rem] shrink-0 rounded-xs rounded-l-none border border-l-0 border-line bg-paper px-1.5 font-bold text-ink"
        >
          <option value="m">公尺</option>
          <option value="sec">秒</option>
          <option value="min">分</option>
        </select>
      </div>
    </div>
  );
}

const FLOAT_RANGE = { lowPct: 70, highPct: 80 };
/** 浮動慢跑：有氧速度的 70–80%；區塊用 PB 時沿用 PB，改取 55–65% */
const floatOf = (mode) => (String(mode).startsWith('PB_') ? { mode, lowPct: 55, highPct: 65 } : { mode: 'MAS', ...FLOAT_RANGE });

export function newStep(block, over = {}) {
  const base = { unit: 'dist', distanceM: 200, reps: 1, restSec: 60, kind: 'fast', mode: block.intensityMode, lowPct: block.lowPct, highPct: block.highPct };
  return { ...base, ...over, ...(over.kind === 'float' ? floatOf(block.intensityMode) : {}) };
}

/** 把解析結果併入區塊；文字沒寫強度就沿用目前設定，沒寫休息就用建議值 */
export function applyParsed(block, parsed, text) {
  const steps = parsed.steps.map(({ lowPct, highPct, restSec, ...s }) =>
    newStep(block, { ...s, restSec: restSec ?? 60, ...(lowPct ? { lowPct, highPct } : {}) }));
  return {
    runMode: 'compound', compoundText: text, sets: parsed.sets, steps,
    ...(parsed.setRestSec !== null ? { setRestSec: parsed.setRestSec } : {}),
    restAuto: !parsed.restGiven && parsed.setRestSec === null,
  };
}

function TextToSteps({ block, onApply }) {
  const [text, setText] = useState(block.compoundText || '');
  const [failed, setFailed] = useState(false);
  const convert = () => {
    const parsed = parseRunText(text);
    setFailed(!parsed.ok);
    if (parsed.ok) onApply(applyParsed(block, parsed, text));
  };
  return (
    <div className="space-y-1">
      <span className="block font-bold text-ink">用文字建立分段</span>
      <div className="flex max-w-xl gap-1.5">
        <input
          type="text" value={text} aria-label="課表文字"
          onChange={(e) => { setText(e.target.value); setFailed(false); }}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); convert(); } }}
          placeholder="例：3×(300m+200m) 休60秒 組休5分"
          className="h-9 min-w-0 flex-1 rounded-xs border border-line bg-surface px-2.5 text-ink"
        />
        <button type="button" onClick={convert} className="btn-sub h-9 shrink-0 rounded-xs bg-ink px-3 font-bold text-white">轉成分段</button>
      </div>
      {failed ? (
        <p className="font-bold text-sand">看不懂這段文字，請參考下面的寫法，或直接用「加一段」。</p>
      ) : null}
      <p className="text-[0.6875rem] text-muted">
        可以寫：200-300-400-300-200 休3分｜(200m 快 + 100m 浮動) × 6｜4×300m @95% 休5分。轉換後請確認每一段。
      </p>
    </div>
  );
}

/** 複合、變速、金字塔：每一段各自設定長度、強度與休息 */
export default function RunStepFields({ block, patch, patchRest }) {
  const steps = Array.isArray(block.steps) ? block.steps : [];
  const setStep = (i, partial, rest = false) =>
    (rest ? patchRest : patch)({ steps: steps.map((s, j) => (j === i ? { ...s, ...partial } : s)) });
  return (
    <div className="space-y-3">
      <TextToSteps block={block} onApply={patch} />
      {steps.length === 0 && (
        <p className="rounded-xs border border-sand/40 bg-sand-tint p-2 font-bold text-sand">
          還沒有分段，系統無法判讀，也不會顯示目標秒數。
        </p>
      )}
      <div className="flex flex-wrap items-end gap-3">
        <Num label="組數" min="1" value={block.sets} onChange={(n) => patch({ sets: Math.max(1, n) })} />
        <Num label="組休（秒）" min="0" step="15" value={block.setRestSec} onChange={(n) => patchRest({ setRestSec: n })} />
      </div>
      {steps.map((s, i) => {
        const last = i === steps.length - 1;
        const isFloat = s.kind === 'float';
        const noRest = isFloat || steps[i + 1]?.kind === 'float' || (last && Number(s.reps) <= 1);
        return (
          <div key={i} className="space-y-2 rounded-xs border border-line bg-surface p-2">
            <div className="flex items-center gap-2">
              <span className="font-bold text-ink">第 {i + 1} 段</span>
              <select
                aria-label={`第 ${i + 1} 段跑法`} value={s.kind || 'fast'}
                onChange={(e) => {
                  const kind = e.target.value;
                  const back = isFloat ? { mode: block.intensityMode, lowPct: block.lowPct, highPct: block.highPct } : {};
                  setStep(i, { kind, ...(kind === 'float' ? floatOf(block.intensityMode) : back) });
                }}
                className="h-9 rounded-xs border border-line bg-paper px-2 font-bold text-ink"
              >
                <option value="fast">快跑</option>
                <option value="float">浮動慢跑</option>
                <option value="strides">漸速跑</option>
              </select>
              <button type="button" aria-label={`刪除第 ${i + 1} 段`} onClick={() => patch({ steps: steps.filter((_, j) => j !== i) })} className="ml-auto grid h-9 w-9 place-items-center text-muted hover:text-track">
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
            <div className="flex flex-wrap items-end gap-x-3 gap-y-2.5">
              <SizeInput value={s} onChange={(v) => setStep(i, v)} />
              <Num label="趟數" min="1" value={s.reps} onChange={(n) => setStep(i, { reps: Math.max(1, n) })} />
              {!noRest && <Num label={s.restFloat ? '之後慢跑（秒）' : '之後休息（秒）'} min="0" step="5" value={s.restSec} onChange={(n) => setStep(i, { restSec: n }, true)} />}
              <div className="space-y-1">
                <span className="block text-muted">用什麼算強度</span>
                <IntensitySelect value={s.mode || block.intensityMode} onChange={(mode) => setStep(i, { mode })} />
              </div>
              <PctRange low={s.lowPct} high={s.highPct} onChange={(v) => setStep(i, v)} />
            </div>
            {!isFloat && <LoadFields load={s.load} onChange={(load) => setStep(i, { load })} />}
          </div>
        );
      })}
      <div className="flex flex-wrap gap-2">
        {[['fast', '加一段'], ['float', '加浮動慢跑']].map(([kind, label]) => (
          <button key={kind} type="button" onClick={() => patch({ steps: [...steps, newStep(block, { kind, ...(kind === 'fast' && steps.length ? { ...steps.filter((s) => s.kind !== 'float').slice(-1)[0] } : { distanceM: kind === 'float' ? 100 : 200 }) })] })}
            className="inline-flex h-9 items-center gap-1 rounded-xs border border-line bg-paper px-3 font-bold text-ink hover:border-track">
            <Plus className="h-3.5 w-3.5 text-track" />{label}
          </button>
        ))}
      </div>
    </div>
  );
}
