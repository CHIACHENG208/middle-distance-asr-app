import React from 'react';
import { CheckCircle2 } from 'lucide-react';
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
}) {
  const t = useCopy();
  return (
    <section className="field-sheet p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-lg font-black text-ink">
            {t('athlete.card.title', { day: todayMeta.label })}
          </h1>
          {myWeeklyPlan && <p className="text-sm text-muted">秒數和重量已經照你的能力算好</p>}
        </div>
      </div>

      {!myWeeklyPlan || !todayPlan ? (
        <div className="space-y-1 rounded-xs bg-paper p-5 text-center">
          <div className="text-base font-bold text-ink">
            {t('athlete.card.notPublished')}
          </div>
          <div className="text-sm text-muted">
            {t('athlete.card.notPublishedHint')}
          </div>
        </div>
      ) : todayPlan.sessionCount === 0 || todayPlan.sessions.length === 0 ? (
        <div className="space-y-1 rounded-xs bg-paper p-5 text-center">
          <div className="text-base font-bold text-ink">{t('athlete.card.restTitle')}</div>
          <div className="text-sm text-muted">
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
                className={`-mx-4 space-y-2.5 border-t px-4 pt-3 ${done ? 'border-turf/40 bg-turf-tint/60 pb-3' : 'border-line'}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-base font-black text-ink">
                    {slot.periodLabel}
                  </span>
                  <button
                    type="button"
                    onClick={() => toggleSessionCompleted(currentAthlete.id, todayKey, slot.id, currentWeekStart)}
                    className={`inline-flex h-11 items-center gap-1.5 rounded-xs border px-4 text-sm font-bold ${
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
