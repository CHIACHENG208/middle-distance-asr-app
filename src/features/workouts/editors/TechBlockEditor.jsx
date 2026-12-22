import NumberInput from '../../../components/common/NumberInput';
import { Plus, Trash2 } from 'lucide-react';
import { jumpEventOf, switchJumpEvent, techUnit } from '../jumpSession';
import JumpBlockEditor from './JumpBlockEditor';
import MarkerSetupFields from './MarkerSetupFields';

export default function TechBlockEditor({ block, onChange }) {
  const items = block.items || [];
  const patch = (partial) => onChange({ ...block, ...partial });
  const updateItem = (idx, partial) => {
    const next = [...items];
    next[idx] = { ...next[idx], ...partial };
    patch({ items: next });
  };

  if (jumpEventOf(block)) return <JumpBlockEditor block={block} onChange={onChange} />;

  return (
    <div className="space-y-2.5 text-xs num-precision">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="inline-flex items-center gap-1.5 font-bold text-ink">
          <span>項目：</span>
          <select
            value={block.discipline || 'hurdle'}
            onChange={(e) => (jumpEventOf({ type: 'tech', discipline: e.target.value }) ? onChange(switchJumpEvent(block, e.target.value)) : patch({ discipline: e.target.value }))}
            className="h-8 rounded-xs border border-line bg-surface px-2 text-ink"
          >
            <option value="hurdle">跨欄（欄架／欄間距）</option>
            <option value="highJump">跳高</option>
            <option value="longJump">跳遠</option>
            <option value="tripleJump">三級跳</option>
            <option value="sprint">短跑起跑架／加速技術</option>
          </select>
        </label>

        <label className="inline-flex items-center gap-1.5 font-bold text-ink cursor-pointer">
          <input
            type="checkbox"
            checked={block.autoInjectTechMarks !== false}
            onChange={(e) => patch({ autoInjectTechMarks: e.target.checked })}
            className="h-3.5 w-3.5 accent-[#C83E2B]"
          />
          選手看得到自己的步點
        </label>
      </div>

      <div className="space-y-2">
        {items.map((it, idx) => (
          <div key={it.id || idx} className="rounded-xs border border-line bg-surface p-2.5 space-y-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <input
                type="text"
                value={it.name}
                onChange={(e) => updateItem(idx, { name: e.target.value })}
                placeholder="技術練習名稱（如：走欄／三步過欄）"
                className="h-10 min-w-[11rem] max-w-sm flex-1 rounded-xs border border-line bg-paper px-2 font-bold text-ink"
              />
              <NumberInput
                min="1"
                value={it.sets}
                onChange={(e) => updateItem(idx, { sets: Math.max(1, Number(e.target.value) || 1) })}
                className="h-10 w-14 rounded-xs border border-line bg-paper px-1.5 text-center font-mono font-bold text-ink"
              />
              <span className="text-muted">組×</span>
              <NumberInput
                min="1"
                value={it.reps}
                onChange={(e) => updateItem(idx, { reps: Math.max(1, Number(e.target.value) || 1) })}
                className="h-10 w-14 rounded-xs border border-line bg-paper px-1.5 text-center font-mono text-ink"
              />
              <select
                value={techUnit(it.unit)}
                onChange={(e) => updateItem(idx, { unit: e.target.value })}
                className="h-10 rounded-xs border border-line bg-paper px-1.5 text-ink"
              >
                {[...new Set(['次', '趟', '欄', 'm', techUnit(it.unit)])].map((u) => <option key={u} value={u}>{u === 'm' ? '公尺' : u}</option>)}
              </select>
              <button
                type="button"
                onClick={() => patch({ items: items.filter((_, i) => i !== idx) })}
                className="flex h-10 w-9 items-center justify-center text-muted hover:text-track"
                aria-label="刪除技術項目"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="grid max-w-2xl grid-cols-3 gap-1.5">
              <input
                type="text"
                value={it.maleSpec || ''}
                onChange={(e) => updateItem(idx, { maleSpec: e.target.value })}
                placeholder="男規 (如 0.914m)"
                className="h-10 min-w-0 rounded-xs border border-line bg-paper px-2 text-ink"
              />
              <input
                type="text"
                value={it.femaleSpec || ''}
                onChange={(e) => updateItem(idx, { femaleSpec: e.target.value })}
                placeholder="女規 (如 0.762m)"
                className="h-10 min-w-0 rounded-xs border border-line bg-paper px-2 text-ink"
              />
              <input
                type="text"
                value={it.cue || ''}
                onChange={(e) => updateItem(idx, { cue: e.target.value })}
                placeholder="提醒"
                className="h-10 min-w-0 rounded-xs border border-line bg-paper px-2 text-ink"
              />
            </div>
          </div>
        ))}
      </div>

      <button
        type="button"
        onClick={() =>
          patch({
            items: [
              ...items,
              { id: `tc-${Date.now()}`, name: '', sets: 1, reps: 6, unit: '趟', maleSpec: '', femaleSpec: '', cue: '' },
            ],
          })
        }
        className="inline-flex h-8 items-center gap-1 rounded-xs border border-dashed border-line bg-surface px-3 font-bold text-ink hover:border-track"
      >
        <Plus className="h-3.5 w-3.5 text-track" />新增專項技術項目
      </button>

      <MarkerSetupFields
        setup={block.markerSetup}
        onChange={(markerSetup) => patch({ markerSetup })}
      />
    </div>
  );
}
