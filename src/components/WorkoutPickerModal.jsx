import React, { useMemo, useState } from 'react';
import { Check, Plus, Search, X } from 'lucide-react';
import { GOAL_OPTIONS, PHASE_OPTIONS } from '../data/defaultWorkouts';
import { intensityUnit, isPbMode } from '../engine/core/pbIntensity';

const GOAL_BADGE_MAP = {
  vo2max: 'bg-turf-tint text-turf border-turf/35',
  threshold: 'bg-turf-tint text-turf border-turf/35',
  speed: 'bg-track-tint text-track border-track/35',
  specific: 'bg-track-tint text-track border-track/35',
  recovery: 'bg-paper text-muted border-line',
  strength_power: 'bg-sand-tint text-sand border-sand/40',
  contrast_pap: 'bg-sand-tint text-sand border-sand/40',
  eccentric_post: 'bg-paper text-ink border-line',
  circuit_core: 'bg-turf-tint text-turf border-turf/35',
  plyo_ankle: 'bg-sand-tint text-sand border-sand/40',
  mobility_control: 'bg-paper text-muted border-line',
  jump_tech: 'bg-sand-tint text-sand border-sand/40',
};

const MODE_SHORT = {
  MAS: '% MAS',
  ASR: '% ASR',
  MSS: '% MSS',
  RP800: '% 800m RP',
  RP1500: '% 1500m RP',
  RM: '% 1RM',
  PLYO: '% 增強式',
  CIRCUIT: '% 循環',
  TECH: '% 技術',
};

function formatFormulaPreview(seg) {
  if (!seg) return '';
  const lo = Math.round(seg.lowPct * 100);
  const hi = Math.round(seg.highPct * 100);
  const unit = isPbMode(seg.mode) ? intensityUnit(seg.mode) : MODE_SHORT[seg.mode] || '';
  return lo === hi ? `${lo}${unit}` : `${lo}–${hi}${unit}`;
}

export default function WorkoutPickerModal({
  dayLabel,
  periodLabel,
  workouts,
  currentWorkoutId,
  onSelect,
  onCreateCustom,
  onClose,
}) {
  const [goalFilter, setGoalFilter] = useState('all');
  const [phaseFilter, setPhaseFilter] = useState('all');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return workouts.filter((w) => {
      if (goalFilter !== 'all' && w.goal !== goalFilter) return false;
      if (phaseFilter !== 'all' && !w.phases.includes(phaseFilter)) return false;
      if (q) {
        const hay = `${w.code} ${w.name} ${w.structure?.standardText || ''} ${w.benefits || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [workouts, goalFilter, phaseFilter, query]);

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-ink/60 p-0 sm:p-4">
      <div className="w-full max-w-2xl max-h-[90vh] flex flex-col field-sheet overflow-hidden">
        <div className="track-lane-bar shrink-0" />
        <div className="px-5 py-4 bg-ink text-white flex items-center justify-between gap-3">
          <div>
            <div className="font-mono text-xs font-bold text-split">
              {dayLabel} · {periodLabel}
            </div>
            <h2 className="font-editorial-title text-base sm:text-lg font-bold">選取訓練課表</h2>
          </div>
          <div className="flex items-center gap-2">
            {onCreateCustom && (
              <button
                type="button"
                onClick={onCreateCustom}
                className="inline-flex items-center gap-1 px-3 h-9 rounded-xs bg-track hover:bg-track-dark text-xs font-bold text-white"
              >
                <Plus className="w-3.5 h-3.5" />
                新增課表
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xs text-white/70 hover:bg-white/10"
              aria-label="關閉"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-4 bg-paper border-b border-line space-y-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜尋課表名稱、距離或關鍵字（如 4×4、15/15、閾值、300m）"
              className="w-full h-10 pl-9 pr-3 rounded-xs border border-line bg-surface text-sm text-ink outline-none focus:border-track"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setGoalFilter('all')}
              className={`px-2.5 py-1.5 rounded-xs text-xs font-bold border transition ${
                goalFilter === 'all'
                  ? 'bg-ink text-white border-ink'
                  : 'bg-surface text-muted border-line hover:text-ink'
              }`}
            >
              全部 ({workouts.length})
            </button>
            {GOAL_OPTIONS.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => setGoalFilter(g.id)}
                className={`px-2.5 py-1.5 rounded-xs text-xs font-bold border transition ${
                  goalFilter === g.id
                    ? 'bg-track text-white border-track'
                    : 'bg-surface text-ink border-line hover:bg-subtle'
                }`}
              >
                {g.short}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[0.6875rem] font-bold text-muted mr-1">週期：</span>
            <button
              type="button"
              onClick={() => setPhaseFilter('all')}
              className={`px-2 py-1 rounded-xs text-[0.6875rem] font-bold border ${
                phaseFilter === 'all'
                  ? 'bg-ink text-white border-ink'
                  : 'bg-surface text-muted border-line'
              }`}
            >
              不限
            </button>
            {PHASE_OPTIONS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPhaseFilter(p.id)}
                className={`px-2 py-1 rounded-xs font-mono text-[0.6875rem] font-bold border ${
                  phaseFilter === p.id
                    ? 'bg-ink text-white border-ink'
                    : 'bg-surface text-ink border-line'
                }`}
              >
                {p.id}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-2 bg-surface">
          {filtered.length === 0 ? (
            <div className="py-10 text-center text-sm text-muted">
              無符合篩選條件的課表
            </div>
          ) : (
            filtered.map((w) => {
              const selected = w.id === currentWorkoutId;
              const goalMeta = GOAL_OPTIONS.find((g) => g.id === w.goal);
              const formula = formatFormulaPreview(w.segments?.[0]);
              return (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => onSelect(w.id)}
                  className={`w-full text-left p-3.5 rounded-xs border transition flex items-start justify-between gap-3 ${
                    selected
                      ? 'bg-track-tint border-track ring-1 ring-track/35'
                      : 'bg-surface border-line hover:border-ink hover:bg-paper'
                  }`}
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono text-[0.6875rem] font-bold text-muted num-precision">
                        #{w.code}
                      </span>
                      <span
                        className={`text-[0.6875rem] font-bold px-2 py-0.5 rounded-xs border ${
                          GOAL_BADGE_MAP[w.goal] || 'bg-paper text-ink border-line'
                        }`}
                      >
                        {goalMeta?.short}
                      </span>
                      {w.isExtended && (
                        <span className="text-[0.6875rem] font-bold px-1.5 py-0.5 rounded-xs bg-sand-tint text-sand border border-sand/35">
                          進階
                        </span>
                      )}
                      <span className="font-mono text-[0.6875rem] font-bold text-track bg-track-tint px-2 py-0.5 rounded-xs border border-track/30">
                        {formula}
                      </span>
                    </div>
                    <div className="text-sm sm:text-base font-bold text-ink">
                      {w.name}
                    </div>
                    <div className="text-xs text-muted">
                      {w.structure.standardText}｜{w.structure.restText}
                    </div>
                  </div>

                  <div
                    className={`shrink-0 w-8 h-8 rounded-xs flex items-center justify-center border ${
                      selected
                        ? 'bg-track text-white border-track'
                        : 'bg-paper text-muted border-line'
                    }`}
                  >
                    <Check className="w-4 h-4" />
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
