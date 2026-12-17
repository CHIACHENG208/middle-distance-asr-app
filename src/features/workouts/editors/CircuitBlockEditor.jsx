import NumberInput from '../../../components/common/NumberInput';
import { Plus, Trash2 } from 'lucide-react';

export default function CircuitBlockEditor({ block, onChange }) {
  const items = block.items || [];
  const patch = (partial) => onChange({ ...block, ...partial });
  const updateItem = (idx, partial) => {
    const next = [...items];
    next[idx] = { ...next[idx], ...partial };
    patch({ items: next });
  };

  return (
    <div className="space-y-3 text-xs num-precision">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-xs border border-line bg-paper p-0.5 font-bold">
          <button
            type="button"
            onClick={() => patch({ mode: 'timed' })}
            className={`px-2.5 py-1 rounded-xs ${block.mode === 'timed' ? 'bg-ink text-white' : 'text-muted'}`}
          >
            計時循環
          </button>
          <button
            type="button"
            onClick={() => patch({ mode: 'list' })}
            className={`px-2.5 py-1 rounded-xs ${block.mode === 'list' ? 'bg-ink text-white' : 'text-muted'}`}
          >
            逐項列出
          </button>
        </div>
      </div>

      {block.mode === 'timed' && (
        <div className="flex flex-wrap gap-3 rounded-xs border border-line bg-surface p-2.5">
          <label className="space-y-1">
            <span className="text-muted">每站做 (秒)</span>
            <NumberInput
              min="5"
              step="5"
              value={block.workSec}
              onChange={(e) => patch({ workSec: Number(e.target.value) || 30 })}
              className="block h-10 w-20 rounded-xs border border-line bg-paper px-2 font-mono font-bold text-ink"
            />
          </label>
          <label className="space-y-1">
            <span className="text-muted">站間休 (秒)</span>
            <NumberInput
              min="0"
              step="5"
              value={block.stationRestSec}
              onChange={(e) => patch({ stationRestSec: Number(e.target.value) || 0 })}
              className="block h-10 w-20 rounded-xs border border-line bg-paper px-2 font-mono text-ink"
            />
          </label>
          <label className="space-y-1">
            <span className="text-muted">循環組數</span>
            <NumberInput
              min="1"
              value={block.rounds}
              onChange={(e) => patch({ rounds: Math.max(1, Number(e.target.value) || 1) })}
              className="block h-10 w-20 rounded-xs border border-line bg-paper px-2 font-mono font-bold text-ink"
            />
          </label>
          <label className="space-y-1">
            <span className="text-muted">大組休 (秒)</span>
            <NumberInput
              min="0"
              step="15"
              value={block.roundRestSec}
              onChange={(e) => patch({ roundRestSec: Number(e.target.value) || 0 })}
              className="block h-10 w-20 rounded-xs border border-line bg-paper px-2 font-mono text-ink"
            />
          </label>
        </div>
      )}

      <div className="space-y-1.5">
        {items.map((it, idx) => (
          <div key={it.id || idx} className="flex flex-wrap items-center gap-1.5">
            <span className="w-5 font-mono text-muted">{idx + 1}.</span>
            <input
              type="text"
              value={it.name}
              onChange={(e) => updateItem(idx, { name: e.target.value })}
              placeholder="核心／補強動作（如：哥本哈根內收）"
              className="h-10 min-w-[11rem] max-w-sm flex-1 rounded-xs border border-line bg-surface px-2.5 font-bold text-ink"
            />
            {block.mode === 'list' ? (
              <>
                <NumberInput
                  min="1"
                  value={it.sets || 3}
                  onChange={(e) => updateItem(idx, { sets: Number(e.target.value) || 3 })}
                  className="h-10 w-14 rounded-xs border border-line bg-surface px-2 text-center font-mono text-ink"
                />
                <span className="text-muted">組×</span>
                <input
                  type="text"
                  value={it.repsText || '12'}
                  onChange={(e) => updateItem(idx, { repsText: e.target.value })}
                  placeholder="12下 / 30秒"
                  className="h-10 w-24 rounded-xs border border-line bg-surface px-2 font-mono text-ink"
                />
              </>
            ) : (
              <input
                type="text"
                value={it.equip || ''}
                onChange={(e) => updateItem(idx, { equip: e.target.value })}
                placeholder="器材（如：地墊／藥球）"
                className="h-10 w-32 rounded-xs border border-line bg-surface px-2 text-ink"
              />
            )}
            <button
              type="button"
              onClick={() => patch({ items: items.filter((_, i) => i !== idx) })}
              className="flex h-10 w-9 items-center justify-center text-muted hover:text-track"
              aria-label="刪除站點"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>

      <button
        type="button"
        onClick={() =>
          patch({
            items: [...items, { id: `ci-${Date.now()}`, name: '', sets: 3, repsText: '12', equip: '' }],
          })
        }
        className="inline-flex h-8 items-center gap-1 rounded-xs border border-dashed border-line bg-surface px-3 font-bold text-ink hover:border-track"
      >
        <Plus className="h-3.5 w-3.5 text-track" />新增核心／循環項目
      </button>
    </div>
  );
}
