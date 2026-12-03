import React, { useMemo, useState } from 'react';
import { Check, Plus, Search, X } from 'lucide-react';
import { GOAL_OPTIONS, PHASE_OPTIONS } from '../data/defaultWorkouts';

const GOAL_BADGE_MAP = {
  vo2max: 'bg-blue-100 text-blue-800',
  threshold: 'bg-emerald-100 text-emerald-800',
  speed: 'bg-violet-100 text-violet-800',
  specific: 'bg-rose-100 text-rose-800',
  recovery: 'bg-amber-100 text-amber-900',
};

const MODE_SHORT = {
  MAS: '% MAS',
  ASR: '% ASR',
  MSS: '% MSS',
  RP800: '% 800m RP',
  RP1500: '% 1500m RP',
};

function formatFormulaPreview(seg) {
  if (!seg) return '';
  const lo = Math.round(seg.lowPct * 100);
  const hi = Math.round(seg.highPct * 100);
  const unit = MODE_SHORT[seg.mode] || '';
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
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/65 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full max-w-2xl max-h-[90vh] flex flex-col bg-white rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden border border-slate-200">
        <div className="px-5 py-4 bg-slate-900 text-white flex items-center justify-between gap-3">
          <div>
            <div className="text-xs font-bold text-blue-300">
              {dayLabel} · {periodLabel}
            </div>
            <h2 className="text-base sm:text-lg font-extrabold">選取訓練課表</h2>
          </div>
          <div className="flex items-center gap-2">
            {onCreateCustom && (
              <button
                type="button"
                onClick={onCreateCustom}
                className="inline-flex items-center gap-1 px-3 h-9 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-bold text-white"
              >
                <Plus className="w-3.5 h-3.5" />
                新增課表
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg text-slate-300 hover:bg-white/10"
              aria-label="關閉"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-4 bg-slate-50 border-b border-slate-200 space-y-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜尋課表名稱、距離或關鍵字（如 4×4、15/15、閾值、300m）"
              className="w-full h-10 pl-9 pr-3 rounded-xl border border-slate-300 bg-white text-sm outline-none focus:border-blue-500"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setGoalFilter('all')}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border transition ${
                goalFilter === 'all'
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
              }`}
            >
              全部 ({workouts.length})
            </button>
            {GOAL_OPTIONS.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => setGoalFilter(g.id)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border transition ${
                  goalFilter === g.id
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {g.short}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-bold text-slate-400 mr-1">週期：</span>
            <button
              type="button"
              onClick={() => setPhaseFilter('all')}
              className={`px-2 py-1 rounded-md text-[11px] font-bold border ${
                phaseFilter === 'all'
                  ? 'bg-slate-800 text-white border-slate-800'
                  : 'bg-white text-slate-600 border-slate-200'
              }`}
            >
              不限
            </button>
            {PHASE_OPTIONS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPhaseFilter(p.id)}
                className={`px-2 py-1 rounded-md text-[11px] font-bold border ${
                  phaseFilter === p.id
                    ? 'bg-slate-800 text-white border-slate-800'
                    : 'bg-white text-slate-600 border-slate-200'
                }`}
              >
                {p.id}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-2">
          {filtered.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500">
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
                  className={`w-full text-left p-3.5 rounded-xl border transition flex items-start justify-between gap-3 ${
                    selected
                      ? 'bg-blue-50/80 border-blue-500 ring-1 ring-blue-200'
                      : 'bg-white border-slate-200 hover:border-blue-300 hover:bg-slate-50/70'
                  }`}
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] font-bold text-slate-400 tabular-nums">
                        #{w.code}
                      </span>
                      <span
                        className={`text-[11px] font-bold px-2 py-0.5 rounded ${
                          GOAL_BADGE_MAP[w.goal] || 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {goalMeta?.short}
                      </span>
                      {w.isExtended && (
                        <span className="text-[11px] font-bold px-1.5 py-0.5 rounded bg-violet-100 text-violet-800">
                          進階
                        </span>
                      )}
                      <span className="text-[11px] font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded">
                        {formula}
                      </span>
                    </div>
                    <div className="text-sm sm:text-base font-extrabold text-slate-900">
                      {w.name}
                    </div>
                    <div className="text-xs text-slate-600">
                      {w.structure.standardText}｜{w.structure.restText}
                    </div>
                  </div>

                  <div
                    className={`shrink-0 w-8 h-8 rounded-lg flex items-center justify-center border ${
                      selected
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-slate-50 text-slate-400 border-slate-200'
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
