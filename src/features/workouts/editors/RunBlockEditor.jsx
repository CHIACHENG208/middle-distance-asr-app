import RunInsight from '../../session-plan/RunInsight';
import { analyzeBlock } from '../../../engine/core/sessionInsight';
import {
  PB_DEFAULT_RANGE,
  PB_MODE_OPTIONS,
  isPbMode,
} from '../../../engine/core/pbIntensity';

export default function RunBlockEditor({ block, onChange, context = {} }) {
  const patch = (partial) => onChange({ ...block, pristine: false, ...partial });
  // 教練改了休息時間，就不再自動更新
  const patchRest = (partial) => patch({ ...partial, restAuto: false });
  const pbMode = isPbMode(block.intensityMode);
  const insight = analyzeBlock(block, context);

  // 從 MAS 等基準換成 PB 時，若原本的百分比會比該距離的最佳還快，改用 85–90%
  const changeMode = (mode) => {
    const reset = 
      isPbMode(mode) && !pbMode && Number(block.highPct) > 100 &&
      (analyzeBlock({ ...block, intensityMode: mode }, context)?.relHigh ?? 2) > 1;
    patch({ intensityMode: mode, ...(reset ? PB_DEFAULT_RANGE : {}) });
  };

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
            onChange={(e) => patchRest({ repRestSec: Math.max(0, Number(e.target.value) || 0) })}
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
            onChange={(e) => patchRest({ setRestSec: Math.max(0, Number(e.target.value) || 0) })}
            className="h-9 w-full rounded-xs border border-line bg-surface px-2.5 font-mono text-ink"
          />
        </label>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        <label className="col-span-2 sm:col-span-1 space-y-1">
          <span className="text-muted">強度基準</span>
          <select
            value={block.intensityMode}
            onChange={(e) => changeMode(e.target.value)}
            className="h-9 w-full rounded-xs border border-line bg-surface px-2 font-bold text-ink"
          >
            <optgroup label="個人最佳成績（PB）">
              {PB_MODE_OPTIONS.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </optgroup>
            <optgroup label="測驗與目標配速">
              <option value="MAS">% MAS（有氧速度）</option>
              <option value="ASR">% ASR（無氧儲備）</option>
              <option value="MSS">% MSS（極速衝刺）</option>
              <option value="RP800">% 800m 目標配速</option>
              <option value="RP1500">% 1500m 目標配速</option>
            </optgroup>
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

      {pbMode && (
        <p className="text-[0.6875rem] text-muted">
          百分比指速度，單趟距離可以和 PB 不同。例：400m PB 60 秒，以 95% 跑 200m = 30 秒 ÷ 0.95 = 31.6 秒。
        </p>
      )}

      <RunInsight insight={insight} block={block} onUseSuggestion={() => patch({ restAuto: true })} />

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
