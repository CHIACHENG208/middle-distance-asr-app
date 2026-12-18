import React from 'react';
import { CloudRain } from 'lucide-react';
import { getBlockCategoryLabel } from '../../data/defaultWeeklyPlan';
import { resolvePlanWorkout } from '../../features/workouts/planBlocks';
import V2BlockCardList from '../../features/workouts/components/V2BlockCardList';
import { useCopy } from '../../features/site-copy/useCopy';
import TissueAdjustmentNotice from './TissueAdjustmentNotice';

/** 選手看到的一段課（今天與週課表共用，確保趟數、目標秒數與休息時間一致顯示） */
export default function AthletePlanBlock({ blk, workoutMap, athlete, checkStorageKey = '' }) {
  const t = useCopy();
  const catLabel = getBlockCategoryLabel(blk);
  const workout = resolvePlanWorkout(blk, workoutMap);
  const rainBackup = workout?.rainBackupWorkoutId ? workoutMap.get(workout.rainBackupWorkoutId) : null;
  const customText = [
    blk.distanceM > 0 ? `${(blk.distanceM / 1000).toFixed(1)} km` : '',
    blk.durationMin > 0 ? `約 ${blk.durationMin} 分鐘` : '',
  ]
    .filter(Boolean)
    .join(' · ');

  const cueText = workout
    ? [
        Array.isArray(workout.cues) && workout.cues.length > 0 ? `怎麼做：${workout.cues.join('；')}` : '',
        Array.isArray(workout.mistakes) && workout.mistakes.length > 0
          ? `注意事項：${workout.mistakes.join('；')}`
          : '',
      ]
        .filter(Boolean)
        .join(' ')
    : '';

  return (
    <div className="space-y-2 rounded-xs border border-line bg-surface p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="rounded-xs border border-track/30 bg-track-tint px-1.5 py-0.5 text-[0.6875rem] font-bold text-track">
          {catLabel}
        </span>
        {blk.mode === 'workout' && workout?.code && (
          <span className="font-mono text-[0.6875rem] font-bold text-muted">#{workout.code}</span>
        )}
      </div>

      <div className="text-sm font-bold text-ink">
        {workout ? workout.name : blk.customTitle || '自訂訓練項目'}
      </div>

      {workout && <TissueAdjustmentNotice athlete={athlete} workout={workout} />}

      {workout ? (
        <V2BlockCardList
          workout={workout}
          athlete={athlete}
          readiness={blk.readiness || 'normal'}
          checkStorageKey={checkStorageKey}
        />
      ) : customText ? (
        <div className="font-mono text-[0.6875rem] text-muted num-precision">{customText}</div>
      ) : null}

      {cueText && (
        <div className="border-t border-line pt-1.5 text-[0.6875rem] leading-relaxed text-muted">
          <strong className="text-ink">{t('athlete.plan.cautionLabel')}</strong>
          {cueText}
        </div>
      )}

      {rainBackup && (
        <div className="inline-flex items-center gap-1 rounded-xs border border-line bg-paper px-2 py-1 text-[0.6875rem] text-muted">
          <CloudRain className="h-3 w-3 text-track" />
          <span>
            雨天備案：#{rainBackup.code} {rainBackup.name}
          </span>
        </div>
      )}

      {blk.note && (
        <div className="rounded-xs border border-sand/35 bg-sand-tint px-2 py-1 text-[0.6875rem] font-semibold text-sand">
          {t('athlete.plan.coachNoteLabel')}
          {blk.note}
        </div>
      )}
    </div>
  );
}
