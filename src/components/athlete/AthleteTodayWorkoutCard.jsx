import React from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, ChevronRight } from 'lucide-react';
import WeekBar from '../../features/athlete-progress/WeekBar';
import { lastSame, lastSameText } from '../../features/athlete-progress/progressModel';
import { sessionPlanOf } from '../../features/workouts/planBlocks';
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
  week = null,
  todayIso = '',
  readyToReport = false,
}) {
  const t = useCopy();
  // 還沒做完的第一堂主課放深色大塊；做完就換下一堂，都做完就不放
  const heroId = (todayPlan?.sessions || [])
    .filter((slot) => !isSessionCompleted(currentAthlete?.id, todayKey, slot.id, currentWeekStart))
    .flatMap((slot) => slot.blocks || [])
    .find((blk) => blk.category === 'main')?.id;
  return (
    <section data-guide="today" className="field-sheet p-4 space-y-3">
      <div className="band-top space-y-2 py-3">
        <h1 className="text-2xl font-black leading-tight text-ink">{t('athlete.card.title', { day: todayMeta.label })}</h1>
        <WeekBar week={week} />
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
        <div className="!mt-0 space-y-3">
          {todayPlan.sessions.map((slot) => {
            const done = isSessionCompleted(currentAthlete.id, todayKey, slot.id, currentWeekStart);
            const last = lastSameText(lastSame(currentAthlete.trainingLog, sessionPlanOf(slot, workoutMap, currentAthlete), todayIso));
            return (
              <div
                key={slot.id}
                className={`-mx-4 space-y-2.5 border-t px-4 pt-3 ${done ? 'border-turf/40 bg-turf-tint/60 pb-3' : 'border-line'}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-base font-black text-ink">
                    {slot.periodLabel}
                  </span>
                  <button data-guide="done"
                    type="button"
                    onClick={() => toggleSessionCompleted(currentAthlete.id, todayKey, slot.id, currentWeekStart)}
                    aria-pressed={done} className={`inline-flex h-11 items-center gap-1.5 rounded-xs border px-4 text-sm font-bold ${
                      done
                        ? 'bg-turf text-white border-turf'
                        : 'bg-surface text-ink border-line hover:bg-subtle'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {done ? t('athlete.card.done') : t('athlete.card.markDone')}
                  </button>
                </div>
                {last && <p className="text-sm tabular-nums text-muted">{last}</p>}

                <div className="space-y-2.5">
                  {(slot.blocks || []).map((blk) => (
                    <AthletePlanBlock
                      key={blk.id}
                      blk={blk}
                      workoutMap={workoutMap}
                      athlete={currentAthlete}
                      hero={blk.id === heroId}
                      checkStorageKey={`mdjh_blk_chk_${currentWeekStart}_${todayKey}_${currentAthlete?.id}_${blk.id}`}
                    />
                  ))}
                </div>
              </div>
            );
          })}
          {readyToReport && <Link to="/athlete/checkin?part=post" className="flex h-14 w-full items-center justify-center gap-1 rounded-xs bg-track text-base font-bold text-white">填回報<ChevronRight className="h-5 w-5" /></Link>}
        </div>
      )}
    </section>
  );
}
