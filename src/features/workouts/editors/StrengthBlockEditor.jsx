import NumberInput from '../../../components/common/NumberInput';
import { useState } from 'react';
import { ChevronDown, ChevronUp, ClipboardPaste, Link2, Plus, Trash2 } from 'lucide-react';
import { LIFT_DEFINITIONS } from '../../technical/rmTableModel';
import { EXERCISES } from '../../../data/exerciseLibrary';
import { STRENGTH_ACTION_PRESETS } from '../presets/actionPresets';
import { inferLiftKey, parseStrengthLines } from '../workoutTextParser';
import { checkStrengthItems } from '../../../engine/core/resistanceRules';

const LOADED_MOVES = EXERCISES.filter((x) => x.pattern === 'loaded');

export default function StrengthBlockEditor({ block, onChange }) {
  const [expandedId, setExpandedId] = useState(null);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState('');

  const items = block.items || [];
  const notes = checkStrengthItems(items);
  const setItems = (next) => onChange({ ...block, items: next });

  const updateItem = (idx, partial) => {
    const next = [...items];
    next[idx] = { ...next[idx], ...partial };
    setItems(next);
  };

  const handleNameChange = (idx, name) => {
    const preset = STRENGTH_ACTION_PRESETS.find((p) => p.name === name);
    const moved = LOADED_MOVES.find((x) => x.name === name);
    if (moved) {
      updateItem(idx, { name, sets: moved.sets, repsValue: moved.reps, measureMode: moved.measure, loadMode: moved.loadMode, loadValue: moved.loadValue, refLift: '', restSec: moved.restSec, cue: moved.cue });
    } else if (preset) {
      updateItem(idx, {
        name,
        refLift: preset.refLift,
        loadMode: preset.defaultPct ? 'pct_1rm' : 'bodyweight',
        loadValue: preset.defaultPct ?? '',
      });
    } else {
      const inferred = inferLiftKey(name);
      updateItem(idx, { name, ...(inferred && !items[idx].refLift ? { refLift: inferred } : {}) });
    }
  };

  const handleApplyPaste = () => {
    const parsed = parseStrengthLines(pasteText);
    if (parsed.length > 0) {
      const cleanExisting = items.filter((it) => String(it.name || '').trim());
      setItems([...cleanExisting, ...parsed]);
    }
    setPasteText('');
    setPasteOpen(false);
  };

  return (
    <div className="space-y-2.5 text-xs num-precision">
      <datalist id={`str-presets-${block.id}`}>
        {STRENGTH_ACTION_PRESETS.map((p) => (
          <option key={p.name} value={p.name} />
        ))}
        {LOADED_MOVES.map((x) => <option key={x.id} value={x.name} />)}
      </datalist>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-muted">箭頭裡可以設配對、節奏和男女重量</span>
        <button
          type="button"
          onClick={() => setPasteOpen((v) => !v)}
          className="inline-flex h-10 items-center gap-1 rounded-xs border border-line bg-surface px-2.5 font-bold text-ink hover:border-track"
        >
          <ClipboardPaste className="h-3.5 w-3.5 text-track" />
          貼上文字
        </button>
      </div>

      {pasteOpen && (
        <div className="rounded-xs border border-line bg-surface p-2.5 space-y-2">
          <textarea
            rows={3}
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
            placeholder={'每行一項，例如：\n半蹲 8(67%) 4組\n地雷管RDL 6/side 4組'}
            className="w-full rounded-xs border border-line bg-paper p-2 font-mono text-ink"
          />
          <div className="flex justify-end gap-1.5">
            <button type="button" onClick={() => setPasteOpen(false)} className="h-7 px-2.5 text-muted">取消</button>
            <button type="button" onClick={handleApplyPaste} className="h-7 rounded-xs bg-track px-3 font-bold text-white">加入</button>
          </div>
        </div>
      )}

      <div className="space-y-2">
        {items.map((it, idx) => {
          const isOpen = expandedId === it.id;
          return (
            <div key={it.id || idx} className="rounded-xs border border-line bg-surface p-2.5 space-y-2">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                <input
                  type="text"
                  list={`str-presets-${block.id}`}
                  value={it.name}
                  onChange={(e) => handleNameChange(idx, e.target.value)}
                  placeholder="動作名稱（如：半蹲）"
                  className="h-10 min-w-[11rem] max-w-xs flex-1 rounded-xs border border-line bg-paper px-2 font-bold text-ink"
                />
                <div className="flex items-center gap-1">
                  <NumberInput
                    min="1"
                    value={it.sets}
                    onChange={(e) => updateItem(idx, { sets: Math.max(1, Number(e.target.value) || 1) })}
                    className="h-10 w-14 rounded-xs border border-line bg-paper px-1.5 text-center font-mono font-bold text-ink"
                  />
                  <span className="text-muted shrink-0">組</span>
                </div>
                <div className="flex items-center gap-1">
                  <NumberInput
                    min="1"
                    value={it.repsValue}
                    onChange={(e) => updateItem(idx, { repsValue: Number(e.target.value) || 1 })}
                    className="h-10 w-14 rounded-xs border border-line bg-paper px-1 text-center font-mono text-ink"
                  />
                  <select
                    value={it.measureMode}
                    onChange={(e) => updateItem(idx, { measureMode: e.target.value })}
                    className="h-10 w-16 rounded-xs border border-line bg-paper px-1 text-ink"
                  >
                    <option value="reps">下</option>
                    <option value="per_side">/邊</option>
                    <option value="seconds">秒</option>
                    <option value="meters">公尺</option>
                  </select>
                </div>
                <div className="flex items-center gap-1">
                  <select
                    value={it.loadMode}
                    onChange={(e) => updateItem(idx, { loadMode: e.target.value })}
                    className="h-10 w-[5.5rem] rounded-xs border border-line bg-paper px-1 font-bold text-ink"
                  >
                    <option value="pct_1rm">%1RM</option>
                    <option value="fixed_kg">公斤</option>
                    <option value="pct_bw">% 體重</option>
                    <option value="rm_rpe">RM</option>
                    <option value="flywheel">飛輪</option>
                    <option value="bodyweight">自重</option>
                  </select>
                  {it.loadMode !== 'bodyweight' && (
                    <input
                      type="text"
                      value={it.loadValue ?? ''}
                      onChange={(e) => updateItem(idx, { loadValue: e.target.value })}
                      placeholder={{ pct_1rm: '80', pct_bw: '15' }[it.loadMode] || '值'}
                      className="h-10 w-14 rounded-xs border border-line bg-paper px-1.5 text-center font-mono font-bold text-track"
                    />
                  )}
                </div>
                <div className="ml-auto flex items-center gap-1">
                  {it.loadMode === 'pct_1rm' && (
                    <select
                      value={it.refLift || ''}
                      onChange={(e) => updateItem(idx, { refLift: e.target.value })}
                      className="h-10 w-32 rounded-xs border border-line bg-paper px-1 text-ink"
                    >
                      <option value="">算重量用</option>
                      {LIFT_DEFINITIONS.map((l) => (
                        <option key={l.key} value={l.key}>{l.label}</option>
                      ))}
                    </select>
                  )}
                  <button
                    type="button"
                    onClick={() => setExpandedId(isOpen ? null : it.id)}
                    className="flex h-10 w-9 items-center justify-center text-muted hover:text-ink"
                    title="更多設定"
                  >
                    {isOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => setItems(items.filter((_, i) => i !== idx))}
                    className="flex h-10 w-9 items-center justify-center text-muted hover:text-track"
                    aria-label="刪除動作"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {isOpen && (
                <div className="grid max-w-3xl grid-cols-2 sm:grid-cols-3 gap-2 border-t border-line pt-2 text-[0.6875rem]">
                  <label className="inline-flex items-center gap-1.5 font-bold text-ink cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(it.pairedWithPrev)}
                      onChange={(e) => updateItem(idx, { pairedWithPrev: e.target.checked })}
                      className="accent-[#C83E2B]"
                    />
                    <Link2 className="h-3.5 w-3.5 text-track" />和上一項配對
                  </label>
                  <input
                    type="text"
                    value={it.tempo || ''}
                    onChange={(e) => updateItem(idx, { tempo: e.target.value })}
                    placeholder="節奏 (如 3-1-X)"
                    className="h-10 min-w-0 rounded-xs border border-line bg-paper px-2 text-ink"
                  />
                  <input
                    type="text"
                    value={it.pyramidText || ''}
                    onChange={(e) => updateItem(idx, { pyramidText: e.target.value })}
                    placeholder="波浪次數 (如 8-6-4-4)"
                    className="h-10 min-w-0 rounded-xs border border-line bg-paper px-2 text-ink"
                  />
                  <input
                    type="text"
                    value={it.cue || ''}
                    onChange={(e) => updateItem(idx, { cue: e.target.value })}
                    placeholder="提醒"
                    className="h-10 min-w-0 rounded-xs border border-line bg-paper px-2 text-ink"
                  />
                  <input
                    type="text"
                    value={it.maleSpec || ''}
                    onChange={(e) => updateItem(idx, { maleSpec: e.target.value })}
                    placeholder="男規 (如 20kg槓)"
                    className="h-10 min-w-0 rounded-xs border border-line bg-paper px-2 text-ink"
                  />
                  <input
                    type="text"
                    value={it.femaleSpec || ''}
                    onChange={(e) => updateItem(idx, { femaleSpec: e.target.value })}
                    placeholder="女規 (如 15kg槓)"
                    className="h-10 min-w-0 rounded-xs border border-line bg-paper px-2 text-ink"
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>

      {notes.length > 0 && (
        <ul className="space-y-1 rounded-xs border border-line bg-paper p-2.5 leading-relaxed" aria-label="重訓安排提醒">
          {notes.map((n) => (
            <li key={`${n.code}-${n.itemId || ''}`} className={n.level === 'warn' ? 'font-bold text-track' : 'text-muted'}>
              {n.text}
            </li>
          ))}
          <li className="text-muted">只是提醒，不會改課表。依據寫在「名詞說明 → 週期化排課與重訓：規則與依據」。</li>
        </ul>
      )}

      <button
        type="button"
        onClick={() =>
          setItems([
            ...items,
            {
              id: `ex-${Date.now()}`,
              name: '',
              sets: 4,
              measureMode: 'reps',
              repsValue: 8,
              loadMode: 'pct_1rm',
              loadValue: 75,
              refLift: '',
              restSec: 120,
              pairedWithPrev: false,
              tempo: '',
              pyramidText: '',
              maleSpec: '',
              femaleSpec: '',
              cue: '',
            },
          ])
        }
        className="inline-flex h-8 items-center gap-1 rounded-xs border border-dashed border-line bg-surface px-3 font-bold text-ink hover:border-track"
      >
        <Plus className="h-3.5 w-3.5 text-track" />新增重訓動作
      </button>
    </div>
  );
}
