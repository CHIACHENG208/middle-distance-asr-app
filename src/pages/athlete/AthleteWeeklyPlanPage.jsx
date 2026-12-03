import React, { useMemo, useState } from 'react';
import { CalendarDays, CheckCircle2 } from 'lucide-react';
import {
  DAYS_OF_WEEK,
  getBlockCategoryLabel,
} from '../../data/defaultWeeklyPlan';
import { calculateWorkoutPrescription } from '../../engine/paceCalculator';
import { getTodayDayKey } from '../../utils/weeklyAssigner';
import { useApp } from '../../contexts/AppContext';

export default function AthleteWeeklyPlanPage() {
  const {
    currentAthlete,
    weeklyPlan,
    workouts,
    toggleSessionCompleted,
    isSessionCompleted,
  } = useApp();

  const todayKey = useMemo(() => getTodayDayKey(), []);
  const [activeDayKey, setActiveDayKey] = useState(todayKey);

  const workoutMap = useMemo(
    () => new Map(workouts.map((w) => [w.id, w])),
    [workouts]
  );

  const selectedDay = useMemo(
    () => weeklyPlan.days.find((d) => d.dayKey === activeDayKey) || weeklyPlan.days[0],
    [weeklyPlan, activeDayKey]
  );

  const selectedMeta =
    DAYS_OF_WEEK.find((d) => d.key === activeDayKey) || DAYS_OF_WEEK[0];

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 space-y-3">
        <div className="flex items-center gap-2">
          <CalendarDays className="w-5 h-5 text-blue-600" />
          <div>
            <h1 className="text-base font-extrabold text-slate-900">{weeklyPlan.title}</h1>
            {weeklyPlan.phaseNote && (
              <p className="text-[11px] text-slate-500">{weeklyPlan.phaseNote}</p>
            )}
          </div>
        </div>

        {/* 一週七天快選列 */}
        <div className="grid grid-cols-7 gap-1">
          {DAYS_OF_WEEK.map((d) => {
            const dayObj = weeklyPlan.days.find((x) => x.dayKey === d.key);
            const isRest = !dayObj || dayObj.sessionCount === 0;
            const active = activeDayKey === d.key;
            const isToday = todayKey === d.key;

            return (
              <button
                key={d.key}
                type="button"
                onClick={() => setActiveDayKey(d.key)}
                className={`py-2 rounded-xl border text-center transition flex flex-col items-center gap-0.5 ${
                  active
                    ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                    : isToday
                      ? 'bg-blue-50 text-blue-800 border-blue-300'
                      : 'bg-slate-50 text-slate-700 border-slate-200'
                }`}
              >
                <span className="text-xs font-extrabold">{d.short}</span>
                <span
                  className={`text-[10px] font-semibold ${
                    active ? 'text-blue-100' : 'text-slate-400'
                  }`}
                >
                  {isRest ? '休' : `${dayObj.sessionCount}練`}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 選中星期之訓練內容 */}
      <div className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <span className="text-sm font-extrabold text-slate-900">
            {selectedMeta.label}訓練排程
          </span>
          <span className="text-xs text-slate-500">
            {selectedDay.sessionCount === 0 ? '休息日' : `共 ${selectedDay.sessionCount} 場訓練`}
          </span>
        </div>

        {selectedDay.sessionCount === 0 || selectedDay.sessions.length === 0 ? (
          <div className="p-6 rounded-2xl bg-white border border-slate-200 text-center space-y-1">
            <div className="text-sm font-extrabold text-slate-800">本日休息恢復</div>
            <div className="text-xs text-slate-500">
              {selectedDay.restNote || '安排伸展放鬆、滾筒按摩與充足睡眠'}
            </div>
          </div>
        ) : (
          selectedDay.sessions.map((slot) => {
            const done = isSessionCompleted(currentAthlete.id, selectedDay.dayKey, slot.id);
            return (
              <div
                key={slot.id}
                className={`rounded-2xl bg-white border shadow-sm p-4 space-y-3 ${
                  done ? 'border-emerald-300 bg-emerald-50/40' : 'border-slate-200'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="px-2.5 py-0.5 rounded-lg bg-slate-900 text-white text-xs font-extrabold">
                    {slot.periodLabel}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      toggleSessionCompleted(currentAthlete.id, selectedDay.dayKey, slot.id)
                    }
                    className={`inline-flex items-center gap-1 px-3 h-8 rounded-lg text-xs font-bold border transition ${
                      done
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-slate-50 text-slate-700 border-slate-200'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {done ? '已完成' : '標記完成'}
                  </button>
                </div>

                <div className="space-y-2.5">
                  {(slot.blocks || []).map((blk) => {
                    const catLabel = getBlockCategoryLabel(blk);
                    const workout = blk.mode === 'workout' ? workoutMap.get(blk.workoutId) : null;
                    const rx = workout
                      ? calculateWorkoutPrescription(
                          currentAthlete,
                          workout,
                          blk.readiness || 'normal'
                        )
                      : null;

                    return (
                      <div
                        key={blk.id}
                        className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-extrabold px-2 py-0.5 rounded bg-blue-100 text-blue-800">
                            {catLabel}
                          </span>
                          {rx && (
                            <span className="text-[11px] font-bold text-slate-500">
                              {rx.primarySegment.formulaText}
                            </span>
                          )}
                        </div>

                        <div className="text-sm font-extrabold text-slate-900">
                          {workout ? workout.name : blk.customTitle || '自訂項目'}
                        </div>

                        {rx ? (
                          <div className="space-y-2 tabular-nums">
                            <div className="text-xs font-semibold text-slate-600">
                              {rx.structureInfo.display}
                            </div>
                            {rx.primarySegment.isNonPaceMode ? (
                              <div className="space-y-1.5">
                                <div className="text-xs font-bold text-blue-700">
                                  {rx.primarySegment.formulaText}（{rx.primarySegment.pctMasText}）
                                </div>
                                {rx.segments.some(
                                  (s) => Array.isArray(s.exercises) && s.exercises.length > 0
                                ) && (
                                  <ul className="bg-white rounded-lg p-2.5 border border-slate-200 space-y-1 text-xs text-slate-800">
                                    {rx.segments
                                      .flatMap((s) => s.exercises || [])
                                      .map((ex, eIdx) => (
                                        <li key={eIdx}>• {ex}</li>
                                      ))}
                                  </ul>
                                )}
                              </div>
                            ) : rx.primarySegment.unitType === 'hill' ? (
                              <div className="text-xs font-bold text-blue-700">
                                {rx.primarySegment.repTarget}
                              </div>
                            ) : (
                              <div className="space-y-1.5">
                                <div className="grid grid-cols-3 gap-1.5 text-center">
                                  <div className="bg-white rounded-lg py-1.5 border border-slate-200">
                                    <div className="text-[10px] text-slate-400">200m</div>
                                    <div className="text-xs font-extrabold text-slate-900">
                                      {rx.primarySegment.t200Text}
                                    </div>
                                  </div>
                                  <div className="bg-white rounded-lg py-1.5 border border-blue-200">
                                    <div className="text-[10px] text-blue-600 font-bold">400m</div>
                                    <div className="text-xs font-extrabold text-blue-700">
                                      {rx.primarySegment.t400Text}
                                    </div>
                                  </div>
                                  <div className="bg-white rounded-lg py-1.5 border border-slate-200">
                                    <div className="text-[10px] text-slate-400">每公里</div>
                                    <div className="text-xs font-bold text-slate-700">
                                      {rx.primarySegment.kmText}
                                    </div>
                                  </div>
                                </div>
                                {rx.segments.some(
                                  (s) => Array.isArray(s.exercises) && s.exercises.length > 0
                                ) && (
                                  <ul className="bg-white rounded-lg p-2 border border-slate-200 space-y-0.5 text-[11px] text-slate-700">
                                    {rx.segments
                                      .flatMap((s) => s.exercises || [])
                                      .map((ex, eIdx) => (
                                        <li key={eIdx}>• {ex}</li>
                                      ))}
                                  </ul>
                                )}
                              </div>
                            )}
                            <div className="text-[11px] text-slate-600 leading-relaxed pt-1 border-t border-slate-200">
                              <strong>注意事項：</strong>
                              {rx.coachTip}
                            </div>
                          </div>
                        ) : (
                          <div className="text-xs text-slate-500 tabular-nums">
                            {blk.distanceM > 0 ? `距離 ${(blk.distanceM / 1000).toFixed(1)} km` : ''}
                            {blk.durationMin > 0 ? ` · 時間約 ${blk.durationMin} 分鐘` : ''}
                          </div>
                        )}

                        {blk.note && (
                          <div className="text-xs text-amber-900 bg-amber-50 border border-amber-200 px-2.5 py-1.5 rounded-lg font-semibold">
                            教練備註：{blk.note}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
