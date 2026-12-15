import React, { useState } from 'react';
import { ArrowDown, ArrowUp, Dumbbell, Plus, Trash2 } from 'lucide-react';

export default function WorkoutExerciseListEditor({ exercises = [], onChange }) {
  const [newRowText, setNewRowText] = useState('');

  const handleUpdate = (idx, value) => {
    onChange(exercises.map((item, i) => (i === idx ? value : item)));
  };

  const handleAdd = () => {
    const trimmed = newRowText.trim();
    if (!trimmed) return;
    onChange([...exercises, trimmed]);
    setNewRowText('');
  };

  const handleRemove = (idx) => {
    onChange(exercises.filter((_, i) => i !== idx));
  };

  const handleMove = (idx, delta) => {
    const targetIdx = idx + delta;
    if (targetIdx < 0 || targetIdx >= exercises.length) return;
    const next = [...exercises];
    [next[idx], next[targetIdx]] = [next[targetIdx], next[idx]];
    onChange(next);
  };

  return (
    <div className="p-3.5 rounded-xs bg-sand-tint border border-sand/35 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-extrabold text-sand">
          <Dumbbell className="w-4 h-4 text-sand" />
          <span>動作明細清單 (exercises[]) — 共 {exercises.length} 項</span>
        </div>
        <span className="text-[0.625rem] font-semibold text-sand">
          支援直接編輯、排序與匯出 LINE 條列課表
        </span>
      </div>

      {exercises.length === 0 ? (
        <div className="p-3 rounded-xs bg-surface border border-dashed border-sand/40 text-xs text-muted text-center">
          尚未新增動作明細，請於下方輸入動作與組數（例如：高翻 4×4 @ 80% 1RM）
        </div>
      ) : (
        <div className="space-y-1.5">
          {exercises.map((ex, idx) => (
            <div key={idx} className="flex items-center gap-1.5">
              <span className="w-5 font-mono text-[0.6875rem] font-extrabold text-sand text-center tabular-nums shrink-0">
                {idx + 1}.
              </span>
              <input
                type="text"
                value={ex}
                onChange={(e) => handleUpdate(idx, e.target.value)}
                className="flex-1 h-9 px-2.5 rounded-xs border border-line bg-surface text-ink text-xs font-semibold outline-none focus:border-sand"
              />
              <button
                type="button"
                disabled={idx === 0}
                onClick={() => handleMove(idx, -1)}
                className="p-1.5 rounded-xs border border-line bg-surface text-muted hover:text-ink disabled:opacity-30"
                title="上移"
              >
                <ArrowUp className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                disabled={idx === exercises.length - 1}
                onClick={() => handleMove(idx, 1)}
                className="p-1.5 rounded-xs border border-line bg-surface text-muted hover:text-ink disabled:opacity-30"
                title="下移"
              >
                <ArrowDown className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => handleRemove(idx)}
                className="p-1.5 rounded-xs text-muted hover:text-track hover:bg-track-tint"
                title="刪除此動作"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="flex items-center gap-2 pt-1">
        <input
          type="text"
          value={newRowText}
          onChange={(e) => setNewRowText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              handleAdd();
            }
          }}
          placeholder="輸入新動作（例如：箱上跳深 3×5 · 觸地即彈）"
          className="flex-1 h-9 px-3 rounded-xs border border-sand/40 bg-surface text-ink text-xs outline-none focus:border-sand"
        />
        <button
          type="button"
          onClick={handleAdd}
          className="inline-flex items-center gap-1 px-3 h-9 rounded-xs bg-sand hover:bg-sand/90 text-white text-xs font-bold shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          新增動作
        </button>
      </div>
    </div>
  );
}
