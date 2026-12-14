export default function RunBlockEditor({ block, onChange }) {
  const patch = (partial) => onChange({ ...block, ...partial });

  return (
    <div className="space-y-3 text-xs num-precision">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-xs border border-line bg-paper p-0.5 font-bold">
          {[
            { id: 'standard', label: '標準定距間歇' },
            { id: 'compound', label: '複合／變速分段' },
            { id: 'pyramid', label: '金字塔／遞增組' },
          ].map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => patch({ runMode: m.id })}
              className={`px-2.5 py-1 rounded-xs ${
                block.runMode === m.id ? 'bg-ink text-white' : 'text-muted hover:text-ink'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        <label className="inline-flex items-center gap-1.5 font-bold text-ink cursor-pointer">
          <input
            type="checkbox"
            checked={Boolean(block.isNonMotorized)}
            onChange={(e) => patch({ isNonMotorized: e.target.checked })}
            className="h-3.5 w-3.5 accent-[#C83E2B]"
          />
          無動力跑步機執行
        </label>
      </div>

      {block.runMode !== 'standard' && (
        <label className="block space-y-1">
          <span className="font-bold text-ink">
            {block.runMode === 'compound' ? '複合分段描述' : '金字塔／遞增趟次描述'}
          </span>
          <input
            type="text"
            value={block.compoundText || ''}
            onChange={(e) => patch({ compoundText: e.target.value })}
            placeholder={
              block.runMode === 'compound'
                ? '例：(200m 快 + 100m 浮動 + 200m 衝) × 4 組'
                : '例：200m - 300m - 400m - 300m - 200m'
            }
            className="h-9 w-full rounded-xs border border-line bg-surface px-2.5 text-ink"
          />
        </label>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
        <label className="space-y-1">
          <span className="text-muted">組數 (Sets)</span>
          <input
            type="number"
            min="1"
            value={block.sets}
            onChange={(e) => patch({ sets: Math.max(1, Number(e.target.value) || 1) })}
            className="h-9 w-full rounded-xs border border-line bg-surface px-2.5 font-mono font-bold text-ink"
          />
        </label>
        <label className="space-y-1">
          <span className="text-muted">每組趟數 (Reps)</span>
          <input
            type="number"
            min="1"
            value={block.reps}
            onChange={(e) => patch({ reps: Math.max(1, Number(e.target.value) || 1) })}
            className="h-9 w-full rounded-xs border border-line bg-surface px-2.5 font-mono font-bold text-ink"
          />
        </label>
        <label className="space-y-1">
          <span className="text-muted">基準距離 (m)</span>
          <input
            type="number"
            min="10"
            step="10"
            value={block.distanceM}
            onChange={(e) => patch({ distanceM: Math.max(0, Number(e.target.value) || 0) })}
            className="h-9 w-full rounded-xs border border-line bg-surface px-2.5 font-mono font-bold text-ink"
          />
        </label>
        <label className="space-y-1">
          <span className="text-muted">趟休 (秒)</span>
          <input
            type="number"
            min="0"
            step="5"
            value={block.repRestSec}
            onChange={(e) => patch({ repRestSec: Math.max(0, Number(e.target.value) || 0) })}
            className="h-9 w-full rounded-xs border border-line bg-surface px-2.5 font-mono text-ink"
          />
        </label>
        <label className="space-y-1">
          <span className="text-muted">組休 (秒)</span>
          <input
            type="number"
            min="0"
            step="15"
            value={block.setRestSec}
            onChange={(e) => patch({ setRestSec: Math.max(0, Number(e.target.value) || 0) })}
            className="h-9 w-full rounded-xs border border-line bg-surface px-2.5 font-mono text-ink"
          />
        </label>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <label className="space-y-1">
          <span className="text-muted">強度基準</span>
          <select
            value={block.intensityMode}
            onChange={(e) => patch({ intensityMode: e.target.value })}
            className="h-9 w-full rounded-xs border border-line bg-surface px-2 font-bold text-ink"
          >
            <option value="MAS">% MAS（有氧速度）</option>
            <option value="ASR">% ASR（無氧儲備）</option>
            <option value="MSS">% MSS（極速衝刺）</option>
            <option value="RP800">% 800m 目標配速</option>
            <option value="RP1500">% 1500m 目標配速</option>
          </select>
        </label>
        <label className="space-y-1">
          <span className="text-muted">下限 (%)</span>
          <input
            type="number"
            value={block.lowPct}
            onChange={(e) => patch({ lowPct: Number(e.target.value) || 0 })}
            className="h-9 w-full rounded-xs border border-line bg-surface px-2.5 font-mono font-bold text-ink"
          />
        </label>
        <label className="space-y-1">
          <span className="text-muted">上限 (%)</span>
          <input
            type="number"
            value={block.highPct}
            onChange={(e) => patch({ highPct: Number(e.target.value) || 0 })}
            className="h-9 w-full rounded-xs border border-line bg-surface px-2.5 font-mono font-bold text-ink"
          />
        </label>
      </div>

      <input
        type="text"
        value={block.cue || ''}
        onChange={(e) => patch({ cue: e.target.value })}
        placeholder="配速區塊提醒（選填，如：前兩趟壓住不搶快，最後兩趟維持步頻）"
        className="h-8 w-full rounded-xs border border-line bg-surface px-2.5 text-ink"
      />
    </div>
  );
}
