import NumberInput from '../../../components/common/NumberInput';
import { useState } from 'react';
import { ChevronDown, ChevronUp, ClipboardPaste, Link2, Plus, Trash2 } from 'lucide-react';
import { LIFT_DEFINITIONS } from '../../technical/rmTableModel';
import { EXERCISES } from '../../../data/exerciseLibrary';
import { STRENGTH_ACTION_PRESETS } from '../presets/actionPresets';
import { inferLiftKey, parseStrengthLines } from '../workoutTextParser';
import { checkStrengthItems } from '../../../engine/core/resistanceRules';
import { CSCS_GOALS, SOURCE_LABELS } from '../../../engine/core/cscsRules';
import { exerciseSafetyTags } from '../../../data/exerciseSafety';

const LOADED_MOVES = EXERCISES.filter((x) => x.pattern === 'loaded');

export default function StrengthBlockEditor({ block, onChange }) {
  const [expandedId, setExpandedId] = useState(null);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState('');

  const items = block.items || [];
  const goal = CSCS_GOALS[block.goal] ? block.goal : '';
  const notes = checkStrengthItems(items, { goal });
  const setItems = (next) => onChange({ ...block, items: next });

  // 依 CSCS 目標表把組數、次數、休息、%1RM 帶到每個動作（自重或秒數的動作只改組數和休息）
  const applyGoal = () => {
    const d = CSCS_GOALS[goal]?.defaults;
    if (!d) return;
    setItems(items.map((it) => {
      if (!String(it.name || '').trim()) return it;
      const countable = ['reps', 'per_side'].includes(it.measureMode || 'reps');
      return {
        ...it,
        sets: d.sets,
        restSec: d.restSec,
        ...(countable ? { repsValue: d.reps } : {}),
        ...(it.loadMode === 'pct_1rm' ? { loadValue: d.pct } : {}),
      };
    }));
  };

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

      <div className="flex flex-wrap items-center gap-2 rounded-xs border border-line bg-paper p-2">
        <label className="flex items-center gap-1.5 font-bold text-ink">
          訓練目標
          <select
            value={goal}
            onChange={(e) => onChange({ ...block, goal: e.target.value })}
            className="h-9 rounded-xs border border-line bg-surface px-1.5 font-bold text-ink"
          >
            <option value="">不指定</option>
            {Object.entries(CSCS_GOALS).map(([id, g]) => <option key={id} value={id}>{g.label}</option>)}
          </select>
        </label>
        {goal && (
          <>
            <span className="text-muted">
              {CSCS_GOALS[goal].pct[0] ? `${CSCS_GOALS[goal].pct[0]}–${CSCS_GOALS[goal].pct[1]}%` : `≤${CSCS_GOALS[goal].pct[1]}%`}・
              {CSCS_GOALS[goal].reps[0]}–{CSCS_GOALS[goal].reps[1]} 下・{CSCS_GOALS[goal].sets[0]}–{CSCS_GOALS[goal].sets[1]} 組・休息 {CSCS_GOALS[goal].restSec[0]}–{CSCS_GOALS[goal].restSec[1]} 秒
            </span>
            <button
              type="button"
              onClick={applyGoal}
              className="h-9 rounded-xs border border-track px-2.5 font-bold text-track hover:bg-track hover:text-white"
            >
              套用到全部動作
            </button>
          </>
        )}
        <span className="w-full text-[0.6875rem] text-muted">依教練規範（CSCS 第四版第 17 章）。國中生的重量請依選手狀況斟酌。</span>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-muted">箭頭裡可以設配對、節奏、男女重量和安全提醒</span>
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
          const safety = exerciseSafetyTags(it.name);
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

              {safety.length > 0 && !isOpen && (
                <div className="flex flex-wrap gap-1 text-[0.625rem]">
                  {safety.map((t) => (
                    <span key={t.code} title={t.text} className={`rounded-xs border px-1.5 py-0.5 font-bold ${t.code === 'no_spot' || t.code === 'spot' ? 'border-track/40 text-track' : 'border-line text-muted'}`}>{t.label}</span>
                  ))}
                </div>
              )}
              {isOpen && safety.length > 0 && (
                <ul className="max-w-3xl space-y-0.5 text-[0.6875rem] leading-relaxed text-muted">
                  {safety.map((t) => <li key={t.code}><span className="font-bold text-ink">{t.label}</span>：{t.text}</li>)}
                  <li className="text-[0.625rem]">依教練規範（CSCS 第四版第 15、16 章）</li>
                </ul>
              )}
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
                  <label className="flex items-center gap-1 text-ink">
                    組間休息
                    <NumberInput
                      min="0"
                      value={it.restSec ?? ''}
                      onChange={(e) => updateItem(idx, { restSec: Math.max(0, Number(e.target.value) || 0) })}
                      className="h-10 w-16 rounded-xs border border-line bg-paper px-1 text-center font-mono text-ink"
                    />
                    秒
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
              {n.text}<span className="ml-1 text-[0.625rem] font-normal text-muted">［{SOURCE_LABELS[n.src] || SOURCE_LABELS.cscs}］</span>
            </li>
          ))}
          <li className="text-muted">只是提醒，不會改課表。依據寫在「名詞說明 → 重訓與體能規範」。</li>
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
