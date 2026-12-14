import React from 'react';
import { CheckCircle2, ClipboardCheck } from 'lucide-react';
import { getBlockCategoryLabel } from '../../data/defaultWeeklyPlan';
import { calculateWorkoutPrescription } from '../../engine/paceCalculator';
import { compute1RmTargetsForAthlete } from '../../utils/weeklySheetsEngine';

export default function AthleteTodayWorkoutCard({
  currentAthlete,
  currentWeekStart,
  todayMeta,
  todayKey,
  myWeeklyPlan,
  todayPlan,
  workoutMap,
  isSessionCompleted,
  toggleSessionCompleted,
  onGoCheckin,
}) {
  return (
    <section className="field-sheet p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="font-editorial-title text-base font-bold text-ink">
            今日指派課表（{todayMeta.label}）
          </h1>
          <p className="text-[11px] text-muted">
            {myWeeklyPlan
              ? `${myWeeklyPlan.title} · 已自動換算本人目標配速／配重`
              : `本週（${currentWeekStart} 起）尚未發布個人專屬課表`}
          </p>
        </div>
        <button
          type="button"
          onClick={onGoCheckin}
          className="inline-flex items-center gap-1 px-3 h-8 rounded-xs bg-track hover:bg-track-dark text-white text-xs font-bold"
        >
          <ClipboardCheck className="w-3.5 h-3.5" />
          練後回報
        </button>
      </div>

      {!myWeeklyPlan || !todayPlan ? (
        <div className="p-5 rounded-xs bg-paper border border-dashed border-line text-center space-y-1">
          <div className="text-sm font-bold text-ink">
            本週課表尚未發布，請依教練現場指示訓練
          </div>
          <div className="text-xs text-muted">
            教練於週課表勾選發布後，您的專屬課表將即時顯示於此。
          </div>
        </div>
      ) : todayPlan.sessionCount === 0 || todayPlan.sessions.length === 0 ? (
        <div className="p-5 rounded-xs bg-paper border border-line text-center space-y-1">
          <div className="text-sm font-bold text-ink">今日安排為休息恢復日</div>
          <div className="text-xs text-muted">
            {todayPlan.restNote || '請注重睡眠、補水與伸展放鬆'}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {todayPlan.sessions.map((slot) => {
            const done = isSessionCompleted(currentAthlete.id, todayKey, slot.id);
            return (
              <div
                key={slot.id}
                className={`rounded-xs border p-3.5 space-y-2.5 transition ${
                  done ? 'bg-turf-tint/60 border-turf/40' : 'bg-paper border-line'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold px-2 py-0.5 rounded-xs bg-ink text-white">
                    {slot.periodLabel}
                  </span>
                  <button
                    type="button"
                    onClick={() => toggleSessionCompleted(currentAthlete.id, todayKey, slot.id)}
                    className={`inline-flex items-center gap-1 px-2.5 h-7 rounded-xs text-xs font-bold border transition ${
                      done
                        ? 'bg-turf text-white border-turf'
                        : 'bg-surface text-ink border-line hover:bg-subtle'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {done ? '已完成' : '標記完成'}
                  </button>
                </div>

                <div className="space-y-2">
                  {(slot.blocks || []).map((blk) => {
                    const catLabel = getBlockCategoryLabel(blk);
                    const workout = blk.mode === 'workout' ? workoutMap.get(blk.workoutId) : null;
                    const rx = workout
                      ? calculateWorkoutPrescription(currentAthlete, workout, blk.readiness || 'normal')
                      : null;

                    return (
                      <div key={blk.id} className="p-3 rounded-xs bg-surface border border-line space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-bold px-1.5 py-0.5 rounded-xs bg-track-tint text-track border border-track/30">
                            {catLabel}
                          </span>
                          {rx && (
                            <span className="font-mono text-[11px] font-bold text-track num-precision">
                              {rx.primarySegment.isNonPaceMode
                                ? rx.primarySegment.formulaText
                                : `400m ${rx.primarySegment.t400Text}`}
                            </span>
                          )}
                        </div>
                        <div className="text-xs sm:text-sm font-bold text-ink">
                          {workout ? workout.name : blk.customTitle || '自訂訓練項目'}
                        </div>
                        {rx ? (
                          <div className="text-[11px] text-muted num-precision space-y-1">
                            <div>結構：{rx.structureInfo.display}</div>
                            {!rx.primarySegment.isNonPaceMode && (
                              <div className="font-mono text-ink">
                                200m {rx.primarySegment.t200Text}｜400m{' '}
                                <strong className="text-track">{rx.primarySegment.t400Text}</strong>
                                ｜每公里 {rx.primarySegment.kmText}
                              </div>
                            )}
                            {rx.primarySegment.isNonPaceMode && (() => {
                              const rmTargets = compute1RmTargetsForAthlete(currentAthlete, rx.primarySegment);
                              return rmTargets.length > 0 ? (
                                <div className="flex flex-wrap gap-1.5 pt-0.5">
                                  {rmTargets.map((t) => (
                                    <span
                                      key={t.key}
                                      className="px-1.5 py-0.5 rounded-xs bg-sand-tint text-sand border border-sand/35 font-mono font-bold text-[10px]"
                                    >
                                      {t.label} {t.targetText}
                                    </span>
                                  ))}
                                </div>
                              ) : null;
                            })()}
                            {rx.segments.some((s) => Array.isArray(s.exercises) && s.exercises.length > 0) && (
                              <ul className="pt-1 space-y-0.5 text-ink">
                                {rx.segments
                                  .flatMap((s) => s.exercises || [])
                                  .map((ex, eIdx) => (
                                    <li key={eIdx}>• {ex}</li>
                                  ))}
                              </ul>
                            )}
                          </div>
                        ) : (
                          <div className="font-mono text-[11px] text-muted num-precision">
                            {blk.distanceM > 0 ? `${(blk.distanceM / 1000).toFixed(1)} km` : ''}
                            {blk.durationMin > 0 ? ` · 約 ${blk.durationMin} 分鐘` : ''}
                          </div>
                        )}
                        {blk.note && (
                          <div className="text-[11px] text-sand bg-sand-tint border border-sand/35 px-2 py-1 rounded-xs">
                            注意：{blk.note}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
