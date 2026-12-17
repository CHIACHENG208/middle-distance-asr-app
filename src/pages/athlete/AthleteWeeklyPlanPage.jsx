import React, { useMemo, useState } from 'react';
import { CalendarDays, CheckCircle2 } from 'lucide-react';
import {
  DAYS_OF_WEEK,
  getBlockCategoryLabel,
} from '../../data/defaultWeeklyPlan';
import { calculateWorkoutPrescription } from '../../engine/paceCalculator';
import { getTodayDayKey } from '../../utils/weeklyAssigner';
import {
  compute1RmTargetsForAthlete,
  formatWeekRangeLabel,
  getWeekStartMonday,
} from '../../utils/weeklySheetsEngine';
import PaceSummary, { StepTargets } from '../../features/workouts/components/PaceSummary';
import V2BlockCardList from '../../features/workouts/components/V2BlockCardList';
import { resolvePlanWorkout } from '../../features/workouts/planBlocks';
import { needsRepTarget } from '../../engine/core/pbIntensity';
import { useApp } from '../../contexts/AppContext';
import { useCopy } from '../../features/site-copy/useCopy';

/** 熱身動作、負重和公斤數要逐項列出，用和今日課表一樣的卡片 */
const needsCards = (w) => (w.blocks || []).some((b) => b.type === 'moves' || b.load || (b.steps || []).some((s) => s.load) || (b.items || []).some((it) => it.loadMode === 'pct_bw' || it.measureMode === 'meters'));

export default function AthleteWeeklyPlanPage() {
  const t = useCopy();
  const {
    currentAthlete,
    getAthleteWeeklySheet,
    workouts,
    toggleSessionCompleted,
    isSessionCompleted,
  } = useApp();

  const currentWeekStart = useMemo(() => getWeekStartMonday(), []);
  const { rangeText } = useMemo(
    () => formatWeekRangeLabel(currentWeekStart),
    [currentWeekStart]
  );
  const assignedSheet = useMemo(
    () => getAthleteWeeklySheet(currentAthlete?.id, currentWeekStart),
    [getAthleteWeeklySheet, currentAthlete?.id, currentWeekStart]
  );
  const weeklyPlan = assignedSheet?.payload || null;

  const todayKey = useMemo(() => getTodayDayKey(), []);
  const [activeDayKey, setActiveDayKey] = useState(todayKey);

  const workoutMap = useMemo(
    () => new Map(workouts.map((w) => [w.id, w])),
    [workouts]
  );

  const selectedDay = useMemo(
    () =>
      weeklyPlan?.days?.find((d) => d.dayKey === activeDayKey) ||
      weeklyPlan?.days?.[0] ||
      null,
    [weeklyPlan, activeDayKey]
  );

  const selectedMeta =
    DAYS_OF_WEEK.find((d) => d.key === activeDayKey) || DAYS_OF_WEEK[0];

  if (!weeklyPlan || !selectedDay) {
    return (
      <div className="field-sheet border-dashed p-8 text-center space-y-2">
        <CalendarDays className="w-8 h-8 text-muted mx-auto" />
        <h1 className="font-editorial-title text-base font-bold text-ink">
          {t('athlete.plan.notPublished')}
        </h1>
        <p className="text-xs text-muted">
          {t('athlete.plan.notPublishedHint', { range: rangeText })}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="field-sheet p-4 space-y-3">
        <div className="flex items-center gap-2">
          <CalendarDays className="w-5 h-5 text-track" />
          <div>
            <h1 className="font-editorial-title text-base font-bold text-ink">{weeklyPlan.title}</h1>
            {weeklyPlan.phaseNote && (
              <p className="text-[0.6875rem] text-muted">{weeklyPlan.phaseNote}</p>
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
                className={`py-2 rounded-xs border text-center transition flex flex-col items-center gap-0.5 ${
                  active
                    ? 'bg-track text-white border-track'
                    : isToday
                      ? 'bg-track-tint text-track border-track/45'
                      : 'bg-paper text-ink border-line hover:bg-subtle'
                }`}
              >
                <span className="text-xs font-bold">{d.short}</span>
                <span
                  className={`font-mono text-[0.625rem] font-semibold ${
                    active ? 'text-white/85' : 'text-muted'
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
          <span className="font-editorial-title text-sm font-bold text-ink">
            {t('athlete.plan.dayTitle', { day: selectedMeta.label })}
          </span>
          <span className="font-mono text-xs text-muted">
            {selectedDay.sessionCount === 0 ? t('athlete.plan.restDay') : `共 ${selectedDay.sessionCount} 場訓練`}
          </span>
        </div>

        {selectedDay.sessionCount === 0 || selectedDay.sessions.length === 0 ? (
          <div className="p-6 field-sheet text-center space-y-1">
            <div className="text-sm font-bold text-ink">{t('athlete.plan.restTitle')}</div>
            <div className="text-xs text-muted">
              {selectedDay.restNote || t('athlete.plan.restNote')}
            </div>
          </div>
        ) : (
          selectedDay.sessions.map((slot) => {
            const done = isSessionCompleted(currentAthlete.id, selectedDay.dayKey, slot.id);
            return (
              <div
                key={slot.id}
                className={`field-sheet p-4 space-y-3 ${
                  done ? 'border-turf/40 bg-turf-tint/40' : ''
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="px-2.5 py-0.5 rounded-xs bg-ink text-white text-xs font-bold">
                    {slot.periodLabel}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      toggleSessionCompleted(currentAthlete.id, selectedDay.dayKey, slot.id)
                    }
                    className={`inline-flex items-center gap-1 px-3 h-8 rounded-xs text-xs font-bold border transition ${
                      done
                        ? 'bg-turf text-white border-turf'
                        : 'bg-paper text-ink border-line hover:bg-subtle'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {done ? t('athlete.plan.done') : t('athlete.plan.markDone')}
                  </button>
                </div>

                <div className="space-y-2.5">
                  {(slot.blocks || []).map((blk) => {
                    const catLabel = getBlockCategoryLabel(blk);
                    const workout = resolvePlanWorkout(blk, workoutMap);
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
                        className="p-3 rounded-xs bg-paper border border-line space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[0.6875rem] font-bold px-2 py-0.5 rounded-xs bg-track-tint text-track border border-track/30">
                            {catLabel}
                          </span>
                          {rx && (
                            <span className="font-mono text-[0.6875rem] font-bold text-muted">
                              {rx.primarySegment.formulaText}
                            </span>
                          )}
                        </div>

                        <div className="text-sm font-bold text-ink">
                          {workout ? workout.name : blk.customTitle || '自訂項目'}
                        </div>

                        {workout && (blk.content || needsCards(workout)) ? (
                          <V2BlockCardList workout={workout} athlete={currentAthlete} readiness={blk.readiness || 'normal'} />
                        ) : rx ? (
                          <div className="space-y-2 num-precision">
                            <div className="text-xs font-semibold text-muted">
                              {rx.structureInfo.display}
                            </div>
                            {rx.primarySegment.isNonPaceMode ? (
                              <div className="space-y-1.5">
                                <div className="font-mono text-xs font-bold text-track">
                                  {rx.primarySegment.formulaText}（{rx.primarySegment.pctMasText}）
                                </div>
                                {(() => {
                                  const rmTargets = compute1RmTargetsForAthlete(
                                    currentAthlete,
                                    rx.primarySegment
                                  );
                                  return rmTargets.length > 0 ? (
                                    <div className="flex flex-wrap gap-1.5">
                                      {rmTargets.map((t) => (
                                        <span
                                          key={t.key}
                                          className="px-2 py-0.5 rounded-xs bg-sand-tint border border-sand/40 text-sand font-mono font-bold text-[0.6875rem]"
                                        >
                                          {t.label}：{t.targetText}
                                        </span>
                                      ))}
                                    </div>
                                  ) : null;
                                })()}
                                {rx.segments.some(
                                  (s) => Array.isArray(s.exercises) && s.exercises.length > 0
                                ) && (
                                  <ul className="bg-surface rounded-xs p-2.5 border border-line space-y-1 text-xs text-ink">
                                    {rx.segments
                                      .flatMap((s) => s.exercises || [])
                                      .map((ex, eIdx) => (
                                        <li key={eIdx}>• {ex}</li>
                                      ))}
                                  </ul>
                                )}
                              </div>
                            ) : rx.stepTargets.length > 0 ? (
                              <div className="space-y-1">
                                <StepTargets items={rx.stepTargets} large />
                                {rx.structureInfo.restText && <div className="text-xs text-muted">休息：{rx.structureInfo.restText}</div>}
                              </div>
                            ) : rx.primarySegment.unitType === 'hill' ? (
                              <div className="font-mono text-xs font-bold text-track">
                                {rx.primarySegment.repTarget}
                              </div>
                            ) : rx.primarySegment.sprintView ? (
                              <PaceSummary seg={rx.primarySegment} large />
                            ) : (
                              <div className="space-y-1.5">
                                {needsRepTarget(rx.primarySegment) && (
                                  <div className="flex items-baseline justify-between gap-2 font-mono text-xs text-muted">
                                    單趟 {rx.primarySegment.unitVal}m
                                    <strong className="font-scoreboard text-base font-extrabold text-track">
                                      {rx.primarySegment.repTarget}
                                    </strong>
                                  </div>
                                )}
                                <div className="grid grid-cols-3 gap-1.5 text-center">
                                  <div className="bg-surface rounded-xs py-1.5 border border-line">
                                    <div className="font-mono text-[0.625rem] text-muted">200m</div>
                                    <div className="font-scoreboard text-base font-bold text-ink">
                                      {rx.primarySegment.t200Text}
                                    </div>
                                  </div>
                                  <div className="bg-surface rounded-xs py-1.5 border border-track/45">
                                    <div className="font-mono text-[0.625rem] text-track font-bold">400m</div>
                                    <div className="font-scoreboard text-base font-extrabold text-track">
                                      {rx.primarySegment.t400Text}
                                    </div>
                                  </div>
                                  <div className="bg-surface rounded-xs py-1.5 border border-line">
                                    <div className="font-mono text-[0.625rem] text-muted">每公里</div>
                                    <div className="font-scoreboard text-base font-bold text-ink">
                                      {rx.primarySegment.kmText}
                                    </div>
                                  </div>
                                </div>
                                {rx.segments.some(
                                  (s) => Array.isArray(s.exercises) && s.exercises.length > 0
                                ) && (
                                  <ul className="bg-surface rounded-xs p-2 border border-line space-y-0.5 text-[0.6875rem] text-ink">
                                    {rx.segments
                                      .flatMap((s) => s.exercises || [])
                                      .map((ex, eIdx) => (
                                        <li key={eIdx}>• {ex}</li>
                                      ))}
                                  </ul>
                                )}
                              </div>
                            )}
                            <div className="text-[0.6875rem] text-muted leading-relaxed pt-1 border-t border-line">
                              <strong className="text-ink">{t('athlete.plan.cautionLabel')}</strong>
                              {rx.coachTip}
                            </div>
                          </div>
                        ) : (
                          <div className="font-mono text-xs text-muted num-precision">
                            {blk.distanceM > 0 ? `距離 ${(blk.distanceM / 1000).toFixed(1)} km` : ''}
                            {blk.durationMin > 0 ? ` · 時間約 ${blk.durationMin} 分鐘` : ''}
                          </div>
                        )}

                        {blk.note && (
                          <div className="text-xs text-sand bg-sand-tint border border-sand/40 px-2.5 py-1.5 rounded-xs font-semibold">
                            {t('athlete.plan.coachNoteLabel')}{blk.note}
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
