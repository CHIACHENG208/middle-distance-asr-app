import React from 'react';
import { Lock, RefreshCw } from 'lucide-react';
import { SESSION_LABEL_OPTIONS, updateDaySessionCount } from '../../data/defaultWeeklyPlan';
import { resolvePlanWorkout } from '../../features/workouts/planBlocks';
import { labelOfStart, startOf } from '../../engine/core/periodization/planReader';
import WeeklyBlockEditorRow from './WeeklyBlockEditorRow';

const ADD_BLOCK_BUTTONS = [
  { cat: 'warmup', label: '+熱身' },
  { cat: 'main', label: '+主課表' },
  { cat: 'strength', label: '+重訓/跳部' },
  { cat: 'aux', label: '+輔助/收操' },
];

export default function WeeklyDaySessionCard({
  dayIndex,
  dayMeta,
  dayPlan,
  workoutMap,
  selectedAthletes = [],
  onMutateDay,
  onAddBlock,
  onBlockChange,
  onRemoveBlock,
  onOpenPicker,
  workouts = [],
  onSaveWorkout,
}) {
  const patchSession = (sessionIndex, patch) =>
    onMutateDay(dayIndex, (d) => ({ ...d, sessions: d.sessions.map((s, si) => (si === sessionIndex ? { ...s, ...patch } : s)) }));
  return (
    <div className="rounded-xs border border-line bg-paper p-3.5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-editorial-title text-sm font-bold text-ink">{dayMeta.label}訓練排程</span>
        <div className="inline-flex rounded-xs bg-surface border border-line p-0.5 text-xs font-bold">
          {[0, 1, 2, 3].map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => onMutateDay(dayIndex, (d) => updateDaySessionCount(d, c))}
              className={`px-2.5 py-1 rounded-xs transition ${
                dayPlan.sessionCount === c
                  ? c === 0
                    ? 'bg-ink text-white'
                    : 'bg-track text-white'
                  : 'text-muted hover:text-ink'
              }`}
            >
              {c === 0 ? '休息' : `${c} 練`}
            </button>
          ))}
        </div>
      </div>

      {dayPlan.sessionCount === 0 ? (
        <input
          type="text"
          value={dayPlan.restNote || ''}
          onChange={(e) => onMutateDay(dayIndex, (d) => ({ ...d, restNote: e.target.value }))}
          placeholder="休息日備註（例如：完全休息、伸展放鬆、滾筒舒緩）"
          className="w-full h-9 px-3 rounded-xs border border-line bg-surface text-ink text-xs outline-none focus:border-track"
        />
      ) : (
        <div className="space-y-3">
          {dayPlan.sessions.map((slot, sessionIndex) => (
            <div key={slot.id} className="rounded-xs bg-surface border border-line p-3 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="whitespace-nowrap font-extrabold text-ink">第 {sessionIndex + 1} 場</span>
                  <select
                    value={slot.periodLabel}
                    onChange={(e) => patchSession(sessionIndex, { periodLabel: e.target.value, startTime: '', auto: false })}
                    className="h-7 px-2 rounded-xs border border-line bg-paper font-bold text-xs text-ink"
                  >
                    {SESSION_LABEL_OPTIONS.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                  <input
                    type="time"
                    aria-label={`第 ${sessionIndex + 1} 場開始時間`}
                    value={startOf(slot)}
                    onChange={(e) => e.target.value && patchSession(sessionIndex, { startTime: e.target.value, periodLabel: labelOfStart(e.target.value), auto: false })}
                    className="h-7 rounded-xs border border-line bg-paper px-1 font-mono font-bold text-ink"
                  />
                  <button
                    type="button"
                    aria-pressed={!slot.auto}
                    title={slot.auto ? '重排時會換新。按一下改成固定' : '重排時會保留。按一下改成可重排'}
                    onClick={() => patchSession(sessionIndex, { auto: !slot.auto })}
                    className={`inline-flex min-h-8 items-center gap-1 whitespace-nowrap rounded-xs border px-2 font-bold ${slot.auto ? 'border-line bg-surface text-muted' : 'border-ink bg-surface text-ink'}`}
                  >
                    {slot.auto ? <><RefreshCw className="h-3 w-3" />可重排</> : <><Lock className="h-3 w-3" />固定</>}
                  </button>
                </div>
                <div className="flex flex-wrap items-center gap-1 text-[0.6875rem]">
                  {ADD_BLOCK_BUTTONS.map((btn) => (
                    <button
                      key={btn.cat}
                      type="button"
                      onClick={() => onAddBlock(dayIndex, sessionIndex, btn.cat)}
                      className="px-2 py-1 rounded-xs bg-subtle border border-line hover:bg-track-tint hover:text-track hover:border-track/40 font-bold text-ink transition-colors"
                    >
                      {btn.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                {(slot.blocks || []).map((blk, blockIndex) => (
                  <WeeklyBlockEditorRow
                    key={blk.id}
                    blk={blk}
                    selectedWk={resolvePlanWorkout(blk, workoutMap)}
                    athletes={selectedAthletes}
                    workouts={workouts}
                    onSaveWorkout={onSaveWorkout}
                    canRemove={slot.blocks.length > 1}
                    onChange={(patch) => onBlockChange(dayIndex, sessionIndex, blockIndex, patch)}
                    onRemove={() => onRemoveBlock(dayIndex, sessionIndex, blockIndex)}
                    onOpenPicker={() => onOpenPicker({ dayIndex, sessionIndex, blockIndex })}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
