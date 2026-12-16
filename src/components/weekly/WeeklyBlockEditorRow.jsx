import React, { useState } from 'react';
import { FilePlus2, Trash2 } from 'lucide-react';
import { workoutPlanOf } from '../../features/workouts/planBlocks';
import { CustomRunFields, SessionTargetFields } from './WeeklyRunFields';
import WeeklyContentFields from './WeeklyContentFields';
import {
  BLOCK_CATEGORIES,
  BLOCK_CUSTOM_PRESETS,
  CUSTOM_INTENSITY_OPTIONS,
} from '../../data/defaultWeeklyPlan';

const CATEGORY_BADGE_MAP = {
  warmup: 'bg-sand-tint text-sand border-sand/35',
  main: 'bg-track-tint text-track border-track/35',
  aux: 'bg-turf-tint text-turf border-turf/35',
  cooldown: 'bg-subtle text-ink border-line',
  strength: 'bg-sand-tint text-sand border-sand/40',
  custom: 'bg-paper text-ink border-line',
};

export default function WeeklyBlockEditorRow({
  blk,
  selectedWk,
  athletes = [],
  canRemove,
  onChange,
  onRemove,
  onOpenPicker,
  workouts = [],
  onSaveWorkout,
}) {
  const [composing, setComposing] = useState(false);
  const isContent = blk.mode === 'custom' && (Boolean(blk.content) || composing);
  const presets =
    blk.category === 'warmup'
      ? BLOCK_CUSTOM_PRESETS.warmup
      : blk.category === 'aux' || blk.category === 'strength'
        ? BLOCK_CUSTOM_PRESETS.aux
        : [];

  return (
    <div className="rounded-xs border border-line bg-paper p-2.5 space-y-2 text-xs">
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 flex-1 items-center gap-1.5 flex-wrap">
          <select
            value={blk.category}
            onChange={(e) => onChange({ category: e.target.value })}
            className={`h-7 px-2 rounded-xs border font-bold text-[0.6875rem] ${
              CATEGORY_BADGE_MAP[blk.category] || 'bg-subtle text-ink border-line'
            }`}
          >
            {BLOCK_CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
          <div className="inline-flex rounded-xs border border-line bg-surface p-0.5 text-[0.6875rem] font-bold">
            <button
              type="button"
              onClick={() => { setComposing(false); onChange({ mode: 'workout', content: null, insight: null, plan: null }); }}
              className={`px-2 py-0.5 rounded-xs ${
                blk.mode === 'workout' ? 'bg-track text-white' : 'text-muted hover:text-ink'
              }`}
            >
              課表庫
            </button>
            <button
              type="button"
              onClick={() => { setComposing(true); if (blk.mode !== 'custom') onChange({ mode: 'custom' }); }}
              className={`px-2 py-0.5 rounded-xs ${isContent ? 'bg-track text-white' : 'text-muted hover:text-ink'}`}
            >
              自由組合
            </button>
            <button
              type="button"
              onClick={() => { setComposing(false); onChange({ mode: 'custom', content: null, insight: null, plan: null }); }}
              className={`px-2 py-0.5 rounded-xs ${
                blk.mode === 'custom' && !isContent ? 'bg-ink text-white' : 'text-muted hover:text-ink'
              }`}
            >
              自訂文字
            </button>
          </div>
        </div>

        {canRemove && (
          <button
            type="button"
            onClick={onRemove}
            className="p-1 text-muted hover:text-track"
            title="移除此項目"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {blk.mode === 'workout' ? (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenPicker}
            className="flex-1 min-w-[200px] h-9 px-3 rounded-xs border border-track/35 bg-surface hover:bg-track-tint text-left font-bold text-ink flex items-center justify-between gap-2 transition-colors"
          >
            <span className="truncate">
              {selectedWk
                ? `#${selectedWk.code} ${selectedWk.name}`
                : '從課表庫選取（短跑、中長跑、跳遠、跳高、肌力）'}
            </span>
            <FilePlus2 className="w-4 h-4 text-track shrink-0" />
          </button>
          <select
            value={blk.readiness || 'normal'}
            onChange={(e) => onChange({ readiness: e.target.value })}
            className="h-9 px-2 rounded-xs border border-line bg-surface font-semibold text-xs text-ink"
          >
            <option value="good">狀態佳</option>
            <option value="normal">標準量</option>
            <option value="fatigued">偏疲勞減量</option>
          </select>
        </div>
      ) : isContent ? (
        <WeeklyContentFields blk={blk} athletes={athletes} workouts={workouts} startOpen={composing && !blk.content} onChange={(patch) => { setComposing(false); onChange(patch); }} onSaveWorkout={onSaveWorkout} onCloseEmpty={() => setComposing(false)} />
      ) : (
        <div className="space-y-1.5">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
            <input
              type="text"
              value={blk.customTitle || ''}
              onChange={(e) => onChange({ customTitle: e.target.value })}
              placeholder="輸入訓練內容（如：欄架活動度 + 助跑 8 步起跳練習）"
              className="sm:col-span-6 h-8 px-2.5 rounded-xs border border-line bg-surface text-ink outline-none focus:border-track"
            />
            <input
              type="number"
              value={blk.distanceM || 0}
              onChange={(e) => onChange({ distanceM: Number(e.target.value) || 0 })}
              placeholder="公尺"
              title="估計距離（公尺）"
              className="sm:col-span-2 h-8 px-2 rounded-xs border border-line bg-surface text-ink font-mono"
            />
            <input
              type="number"
              value={blk.durationMin || 0}
              onChange={(e) => onChange({ durationMin: Number(e.target.value) || 0 })}
              placeholder="分鐘"
              title="估計時間（分鐘）"
              className="sm:col-span-2 h-8 px-2 rounded-xs border border-line bg-surface text-ink font-mono"
            />
            <select
              value={blk.intensityType || 'low'}
              onChange={(e) => onChange({ intensityType: e.target.value })}
              className="sm:col-span-2 h-8 px-1.5 rounded-xs border border-line bg-surface text-ink font-semibold text-[0.6875rem]"
            >
              {CUSTOM_INTENSITY_OPTIONS.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label.split(' ')[0]}
                </option>
              ))}
            </select>
          </div>
          {presets.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {presets.map((pr) => (
                <button
                  key={pr.label}
                  type="button"
                  onClick={() =>
                    onChange({
                      customTitle: pr.customTitle,
                      distanceM: pr.distanceM,
                      durationMin: pr.durationMin,
                      intensityType: pr.intensityType,
                    })
                  }
                  className="text-[0.625rem] px-2 py-0.5 rounded-xs bg-surface border border-line hover:border-track text-muted hover:text-ink"
                >
                  {pr.label}
                </button>
              ))}
            </div>
          )}
          <CustomRunFields blk={blk} athletes={athletes} onChange={onChange} />
        </div>
      )}

      {selectedWk && blk.category === 'main' && (
        <SessionTargetFields blk={blk} base={workoutPlanOf(selectedWk, athletes)} onChange={onChange} />
      )}

      <input
        type="text"
        value={blk.note || ''}
        onChange={(e) => onChange({ note: e.target.value })}
        placeholder="執行注意事項（選填，將同步顯示於選手手機端）"
        className="w-full h-7 px-2.5 rounded-xs border border-line bg-surface text-ink text-[0.6875rem] outline-none focus:border-track"
      />
    </div>
  );
}
