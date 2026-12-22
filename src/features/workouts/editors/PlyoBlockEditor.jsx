import NumberInput from '../../../components/common/NumberInput';
import { AlertTriangle, Plus, Trash2 } from 'lucide-react';
import { computeMarkerGeometry, inferMarkerAutoIntensity } from '../../../engine/core/markerAndInOut';
import FootPatternFields from './FootPatternFields';
import MarkerSetupFields from './MarkerSetupFields';

const WF_CHOICES = [
  { wf: 1.0, label: '衝擊低' },
  { wf: 2.0, label: '中' },
  { wf: 3.0, label: '高' },
  { wf: 4.0, label: '很高' },
];

export default function PlyoBlockEditor({ block, onChange, phvCapWu = 112 }) {
  const items = block.items || [];
  const setItems = (next) => onChange({ ...block, items: next });
  const updateItem = (idx, partial) => {
    const next = [...items];
    next[idx] = { ...next[idx], ...partial };
    setItems(next);
  };

  let totalContacts = 0;
  let totalPvl = 0;
  for (const it of items) {
    const c = (Number(it.sets) || 0) * (Number(it.value) || 0);
    totalContacts += c;
    totalPvl += Math.round(c * (Number(it.wf) || 1.0));
  }
  if (block.markerSetup?.enabled) {
    const geo = computeMarkerGeometry(block.markerSetup);
    const auto = inferMarkerAutoIntensity(block.markerSetup);
    if (geo.isHop) {
      const repFactor = items.reduce((acc, it) => acc + (Number(it.sets) || 1), 0) || 3;
      const c = repFactor * geo.count;
      totalContacts += c;
      totalPvl += Math.round(c * (auto.wf || 2.0));
    }
  }
  const overCap = totalPvl > phvCapWu;

  return (
    <div className="space-y-2.5 text-xs num-precision">
      <div
        className={`flex flex-wrap items-center justify-between gap-2 rounded-xs border px-3 py-2 font-bold ${
          overCap ? 'border-track bg-track-tint text-track' : 'border-line bg-surface text-ink'
        }`}
      >
        <span>
          總觸地：<strong className="font-mono">{totalContacts}</strong> 次 ｜ 衝擊量 PVL：
          <strong className="font-mono ml-1">{totalPvl}</strong> WU
        </span>
        {overCap && (
          <span className="inline-flex items-center gap-1">
            <AlertTriangle className="h-3.5 w-3.5" />
            超過成長期建議上限 ({phvCapWu} WU)
          </span>
        )}
      </div>

      <div className="space-y-2">
        {items.map((it, idx) => (
          <div key={it.id || idx} className="rounded-xs border border-line bg-surface p-2.5 space-y-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <input
                type="text"
                value={it.name}
                onChange={(e) => updateItem(idx, { name: e.target.value })}
                placeholder="增強式／足踝動作（如：Pogo jump / 跨步跳）"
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
                value={it.value}
                onChange={(e) => updateItem(idx, { value: Math.max(1, Number(e.target.value) || 1) })}
                className="h-10 w-14 rounded-xs border border-line bg-paper px-1.5 text-center font-mono text-ink"
              />
              <select
                value={it.unit}
                onChange={(e) => updateItem(idx, { unit: e.target.value })}
                className="h-10 rounded-xs border border-line bg-paper px-1.5 text-ink"
              >
                <option value="reps">次</option>
                <option value="m">公尺</option>
              </select>
              <button
                type="button"
                onClick={() => setItems(items.filter((_, i) => i !== idx))}
                className="flex h-10 w-9 items-center justify-center text-muted hover:text-track"
                aria-label="刪除增強式動作"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex rounded-xs border border-line bg-paper p-0.5 font-mono text-[0.6875rem] font-bold">
                {WF_CHOICES.map((c) => (
                  <button
                    key={c.wf}
                    type="button"
                    onClick={() => updateItem(idx, { wf: c.wf })}
                    className={`min-h-9 px-2 rounded-xs ${
                      Number(it.wf) === c.wf ? 'bg-ink text-white' : 'text-muted hover:text-ink'
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
              <label className="inline-flex items-center gap-1 text-muted">
                <span>組休</span>
                <NumberInput
                  min="0"
                  step="15"
                  value={it.restSec ?? 120}
                  onChange={(e) => updateItem(idx, { restSec: Number(e.target.value) || 0 })}
                  className="h-10 w-16 rounded-xs border border-line bg-paper px-1.5 text-center font-mono text-ink"
                />
                <span>秒</span>
              </label>
            </div>

            <FootPatternFields item={it} onChange={(partial) => updateItem(idx, partial)} />
          </div>
        ))}
      </div>

      <button
        type="button"
        onClick={() =>
          setItems([
            ...items,
            { id: `pl-${Date.now()}`, name: '', sets: 4, value: 8, unit: 'reps', wf: 2.0, restSec: 120, equip: '', cue: '' },
          ])
        }
        className="inline-flex h-8 items-center gap-1 rounded-xs border border-dashed border-line bg-surface px-3 font-bold text-ink hover:border-track"
      >
        <Plus className="h-3.5 w-3.5 text-track" />新增增強式動作
      </button>

      <MarkerSetupFields
        setup={block.markerSetup}
        onChange={(markerSetup) => onChange({ ...block, markerSetup })}
      />
    </div>
  );
}
