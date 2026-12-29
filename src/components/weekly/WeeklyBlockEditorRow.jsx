import NumberInput from '../common/NumberInput';
import React, { useState } from 'react';
import { ArrowDown, ArrowUp, FilePlus2, Trash2 } from 'lucide-react';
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
  onMove,
  position = null,
  onOpenPicker,
  workouts = [],
  onSaveWorkout,
  quick = [],
  onSaveText,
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
    <div data-tone={blk.category} data-block={blk.id} className="wk-block scroll-mt-2 space-y-2 py-3 text-xs">
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 flex-1 items-center gap-1.5 flex-wrap">
          <select
            value={blk.category}
            onChange={(e) => onChange({ category: e.target.value })}
            className={`h-10 px-2 rounded-xs border font-bold ${
              CATEGORY_BADGE_MAP[blk.category] || 'bg-subtle text-ink border-line'
            }`}
          >
            {BLOCK_CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
          <div className="wk-seg inline-flex rounded-full p-1 font-bold">
            <button
              type="button"
              onClick={() => { setComposing(false); onChange({ mode: 'workout', content: null, insight: null, plan: null }); }}
              className={`min-h-9 rounded-full px-3 ${
                blk.mode === 'workout' ? 'wk-seg-on text-ink' : 'text-muted hover:text-ink'
              }`}
            >
              課表庫
            </button>
            <button
              type="button"
              onClick={() => { setComposing(true); if (blk.mode !== 'custom') onChange({ mode: 'custom' }); }}
              className={`min-h-9 rounded-full px-3 ${isContent ? 'wk-seg-on text-ink' : 'text-muted hover:text-ink'}`}
            >
              自由組合
            </button>
            <button
              type="button"
              onClick={() => { setComposing(false); onChange({ mode: 'custom', content: null, insight: null, plan: null }); }}
              className={`min-h-9 rounded-full px-3 ${
                blk.mode === 'custom' && !isContent ? 'wk-seg-on text-ink' : 'text-muted hover:text-ink'
              }`}
            >
              自訂文字
            </button>
          </div>
        </div>

        {canRemove && (
          <div className="flex shrink-0">
            {onMove && position && [['上移', ArrowUp, -1, position.first], ['下移', ArrowDown, 1, position.last]].map(([label, Icon, dir, off]) => (
              <button key={label} type="button" data-move={dir} aria-label={`${label}第 ${position.no} 項`} title={label} disabled={off} onClick={() => onMove(dir)} className="flex h-11 w-10 items-center justify-center text-ink hover:text-track disabled:opacity-25">
                <Icon className="h-4 w-4" />
              </button>
            ))}
            <button
              type="button"
              onClick={onRemove}
              className="flex h-11 w-9 items-center justify-center text-muted hover:text-track"
              aria-label={position ? `移除第 ${position.no} 項` : '移除此項目'}
              title="移除此項目"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {quick.length > 0 && !isContent && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-muted">{{ warmup: '熱身課表：', cooldown: '收操課表：' }[blk.category] || '補強：'}</span>
          {quick.map((w) => {
            const on = blk.mode === 'workout' && blk.workoutId === w.id;
            return <button key={w.id} type="button" aria-pressed={on} onClick={() => { setComposing(false); onChange({ mode: 'workout', workoutId: w.id, content: null, insight: null, plan: null }); }} className={`min-h-10 rounded-xs border px-2.5 font-bold ${on ? 'border-ink bg-ink text-white' : 'border-line bg-surface text-ink hover:border-track'}`}>{w.name}</button>;
          })}
        </div>
      )}

      {blk.mode === 'workout' ? (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenPicker}
            className="link-btn flex-1 min-w-[200px] max-w-xl h-10 px-3 rounded-xs border border-track/35 bg-surface hover:bg-track-tint text-left font-bold text-ink flex items-center justify-between gap-2 transition-colors"
          >
            <span className="truncate">
              {selectedWk
                ? `#${selectedWk.code} ${selectedWk.name}`
                : { warmup: '選一份熱身課表', cooldown: '選一份收操課表' }[blk.category] || '從課表庫選取（短跑、中長跑、跳遠、跳高、肌力）'}
            </span>
            <FilePlus2 className="w-4 h-4 text-track shrink-0" />
          </button>
          {!['warmup', 'cooldown'].includes(blk.category) && <select
            value={blk.readiness || 'normal'}
            onChange={(e) => onChange({ readiness: e.target.value })}
            className="h-10 px-2 rounded-xs border border-line bg-surface font-semibold text-xs text-ink"
          >
            <option value="good">狀態佳</option>
            <option value="normal">標準量</option>
            <option value="fatigued">偏疲勞減量</option>
          </select>}
        </div>
      ) : isContent ? (
        <WeeklyContentFields blk={blk} athletes={athletes} workouts={workouts} startOpen={composing && !blk.content} onChange={(patch) => { setComposing(false); onChange(patch); }} onSaveWorkout={onSaveWorkout} onCloseEmpty={() => setComposing(false)} />
      ) : (
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <input type="text" aria-label="訓練內容" value={blk.customTitle || ''} onChange={(e) => onChange({ customTitle: e.target.value })} placeholder="訓練內容，例如：欄架活動度＋8 步起跳" className="h-10 min-w-[14rem] max-w-xl flex-1 basis-full rounded-xs border border-line bg-surface px-2.5 text-ink sm:basis-auto" />
            <label className="inline-flex items-center gap-1 text-muted"><NumberInput min="0" aria-label="距離（公尺）" value={blk.distanceM || 0} onChange={(e) => onChange({ distanceM: Number(e.target.value) || 0 })} className="h-11 w-20 rounded-xs border border-line bg-surface px-2 font-scoreboard text-base font-semibold text-ink" />公尺</label>
            <label className="inline-flex items-center gap-1 text-muted"><NumberInput min="0" aria-label="時間（分鐘）" value={blk.durationMin || 0} onChange={(e) => onChange({ durationMin: Number(e.target.value) || 0 })} className="h-11 w-16 rounded-xs border border-line bg-surface px-2 font-scoreboard text-base font-semibold text-ink" />分</label>
            <select aria-label="強度" value={blk.intensityType || 'low'} onChange={(e) => onChange({ intensityType: e.target.value })} className="h-10 rounded-xs border border-line bg-surface px-1.5 font-bold text-ink">
              {CUSTOM_INTENSITY_OPTIONS.map((o) => <option key={o.id} value={o.id}>{o.label.split(' ')[0]}</option>)}
            </select>
          </div>
          {['warmup', 'cooldown'].includes(blk.category) && blk.customTitle?.trim() && onSaveText && <button type="button" onClick={onSaveText} className="min-h-10 rounded-xs border border-line bg-surface px-3 font-bold text-ink hover:border-track">存成{blk.category === 'warmup' ? '熱身' : '收操'}課表，下次直接選</button>}
          {blk.category !== 'warmup' && presets.length > 0 && (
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
                  className="min-h-9 px-2.5 rounded-xs bg-surface border border-line hover:border-track text-muted hover:text-ink"
                >
                  {pr.label}
                </button>
              ))}
            </div>
          )}
          {!['warmup', 'cooldown'].includes(blk.category) && <CustomRunFields blk={blk} athletes={athletes} onChange={onChange} />}
        </div>
      )}

      {selectedWk && blk.category === 'main' && (
        <SessionTargetFields blk={blk} base={workoutPlanOf(selectedWk, athletes)} onChange={onChange} />
      )}

      <input
        type="text"
        value={blk.note || ''}
        onChange={(e) => onChange({ note: e.target.value })}
        placeholder="給選手的提醒（選填）"
        className="w-full max-w-xl h-10 px-2.5 rounded-xs border border-line bg-surface text-ink outline-none focus:border-track"
      />
    </div>
  );
}
