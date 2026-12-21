import React from 'react';
import { CheckCircle2, ClipboardCheck } from 'lucide-react';
import { useCopy } from '../../features/site-copy/useCopy';
import AthletePlanBlock from './AthletePlanBlock';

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
        {onGoCheckin && (
        <button
            type="button"
            onClick={onGoCheckin}
            className="inline-flex items-center gap-1 px-3 h-8 rounded-xs bg-track hover:bg-track-dark text-white text-xs font-bold"
          >
            <ClipboardCheck className="w-3.5 h-3.5" />
            {t('athlete.card.checkinButton')}
          </button>
        )}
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
                  {(slot.blocks || []).map((blk) => (
                    <AthletePlanBlock
                      key={blk.id}
                      blk={blk}
                      workoutMap={workoutMap}
                      athlete={currentAthlete}
                      checkStorageKey={`mdjh_blk_chk_${currentWeekStart}_${todayKey}_${currentAthlete?.id}_${blk.id}`}
                    />
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
