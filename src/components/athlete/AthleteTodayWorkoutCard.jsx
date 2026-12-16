import React from 'react';
import { CheckCircle2, ClipboardCheck, CloudRain } from 'lucide-react';
import { getBlockCategoryLabel } from '../../data/defaultWeeklyPlan';
import { resolvePlanWorkout } from '../../features/workouts/planBlocks';
import V2BlockCardList from '../../features/workouts/components/V2BlockCardList';
import { useCopy } from '../../features/site-copy/useCopy';
import TissueAdjustmentNotice from './TissueAdjustmentNotice';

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
  const t = useCopy();
  return (
    <section className="field-sheet p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="font-editorial-title text-base font-bold text-ink">
            {t('athlete.card.title', { day: todayMeta.label })}
          </h1>
          <p className="text-[0.6875rem] text-muted">
            {myWeeklyPlan
              ? `${myWeeklyPlan.title} · 已自動換算本人配速／配重／步點`
              : `本週（${currentWeekStart} 起）尚未發布個人專屬課表`}
          </p>
        </div>
        <button
          type="button"
          onClick={onGoCheckin}
          className="inline-flex items-center gap-1 px-3 h-8 rounded-xs bg-track hover:bg-track-dark text-white text-xs font-bold"
        >
          <ClipboardCheck className="w-3.5 h-3.5" />
          {t('athlete.card.checkinButton')}
        </button>
      </div>

      {!myWeeklyPlan || !todayPlan ? (
        <div className="p-5 rounded-xs bg-paper border border-dashed border-line text-center space-y-1">
          <div className="text-sm font-bold text-ink">
            {t('athlete.card.notPublished')}
          </div>
          <div className="text-xs text-muted">
            {t('athlete.card.notPublishedHint')}
          </div>
        </div>
      ) : todayPlan.sessionCount === 0 || todayPlan.sessions.length === 0 ? (
        <div className="p-5 rounded-xs bg-paper border border-line text-center space-y-1">
          <div className="text-sm font-bold text-ink">{t('athlete.card.restTitle')}</div>
          <div className="text-xs text-muted">
            {todayPlan.restNote || t('athlete.card.restNote')}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {todayPlan.sessions.map((slot) => {
            const done = isSessionCompleted(currentAthlete.id, todayKey, slot.id, currentWeekStart);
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
                    onClick={() => toggleSessionCompleted(currentAthlete.id, todayKey, slot.id, currentWeekStart)}
                    className={`inline-flex items-center gap-1 px-2.5 h-7 rounded-xs text-xs font-bold border transition ${
                      done
                        ? 'bg-turf text-white border-turf'
                        : 'bg-surface text-ink border-line hover:bg-subtle'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {done ? t('athlete.card.done') : t('athlete.card.markDone')}
                  </button>
                </div>

                <div className="space-y-2.5">
                  {(slot.blocks || []).map((blk) => {
                    const catLabel = getBlockCategoryLabel(blk);
                    const workout = resolvePlanWorkout(blk, workoutMap);
                    const rainBackup =
                      workout?.rainBackupWorkoutId ? workoutMap.get(workout.rainBackupWorkoutId) : null;

                    return (
                      <div key={blk.id} className="p-3 rounded-xs bg-surface border border-line space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[0.6875rem] font-bold px-1.5 py-0.5 rounded-xs bg-track-tint text-track border border-track/30">
                            {catLabel}
                          </span>
                          {blk.mode === 'workout' && workout?.code && (
                            <span className="font-mono text-[0.6875rem] font-bold text-muted">
                              #{workout.code}
                            </span>
                          )}
                        </div>
                        <div className="text-xs sm:text-sm font-bold text-ink">
                          {workout ? workout.name : blk.customTitle || '自訂訓練項目'}
                        </div>

                        {workout && (
                          <TissueAdjustmentNotice athlete={currentAthlete} workout={workout} />
                        )}

                        {workout ? (
                          <V2BlockCardList
                            workout={workout}
                            athlete={currentAthlete}
                            readiness={blk.readiness || 'normal'}
                            checkStorageKey={`mdjh_blk_chk_${currentWeekStart}_${todayKey}_${currentAthlete?.id}_${blk.id}`}
                          />
                        ) : (
                          <div className="font-mono text-[0.6875rem] text-muted num-precision">
                            {blk.distanceM > 0 ? `${(blk.distanceM / 1000).toFixed(1)} km` : ''}
                            {blk.durationMin > 0 ? ` · 約 ${blk.durationMin} 分鐘` : ''}
                          </div>
                        )}

                        {rainBackup && (
                          <div className="inline-flex items-center gap-1 rounded-xs border border-line bg-paper px-2 py-1 text-[0.6875rem] text-muted">
                            <CloudRain className="h-3 w-3 text-track" />
                            <span>雨天備案：#{rainBackup.code} {rainBackup.name}</span>
                          </div>
                        )}

                        {blk.note && (
                          <div className="text-[0.6875rem] text-sand bg-sand-tint border border-sand/35 px-2 py-1 rounded-xs">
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
