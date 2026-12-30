import React from 'react';
import { ChevronDown } from 'lucide-react';
import { getBlockCategory, getBlockCategoryLabel } from '../../data/defaultWeeklyPlan';
import { resolvePlanWorkout } from '../../features/workouts/planBlocks';
import V2BlockCardList from '../../features/workouts/components/V2BlockCardList';
import { useCopy } from '../../features/site-copy/useCopy';
import TissueAdjustmentNotice from './TissueAdjustmentNotice';

/** 選手看到的一段課（今天與週課表共用，確保趟數、目標秒數與休息時間一致顯示） */
export default function AthletePlanBlock({ blk, workoutMap, athlete, checkStorageKey = '', hero = false }) {
  const t = useCopy();
  const catLabel = getBlockCategoryLabel(blk);
  const cat = getBlockCategory(blk);
  // 熱身與收操每天差不多，預設收起來只看標題；主課表一定展開
  const collapsible = blk.category === 'warmup' || blk.category === 'cooldown';
  const workout = resolvePlanWorkout(blk, workoutMap);
  const rainBackup = workout?.rainBackupWorkoutId ? workoutMap.get(workout.rainBackupWorkoutId) : null;
  const customText = [
    blk.distanceM > 0 ? `${(blk.distanceM / 1000).toFixed(1)} km` : '',
    blk.durationMin > 0 ? `${blk.durationMin} 分鐘` : '',
  ]
    .filter(Boolean)
    .join(' · ');

  const lines = (list) => (Array.isArray(list) ? list.filter(Boolean).join('；') : '');
  const cues = lines(workout?.cues);
  const mistakes = lines(workout?.mistakes);

  const head = (
    <span className="block min-w-0">
      <span className="block text-xs font-bold text-muted">{catLabel}</span>
      <span className="block text-base font-bold text-ink">{workout ? workout.name : blk.customTitle || '自己排的內容'}</span>
    </span>
  );

  const body = (
    <div className="space-y-2">
      {workout && <TissueAdjustmentNotice athlete={athlete} workout={workout} />}

      {workout ? (
        <V2BlockCardList
          workout={workout}
          athlete={athlete}
          readiness={blk.readiness || 'normal'}
          checkStorageKey={checkStorageKey}
        />
      ) : customText ? (
        <div className="text-sm text-muted num-precision">{customText}</div>
      ) : null}

      {(cues || mistakes) && (
        <div className="space-y-1 border-t border-line pt-2 text-sm leading-relaxed text-ink">
          {cues && <p>{cues}</p>}
          {mistakes && <p><strong>{t('athlete.plan.cautionLabel')}</strong>{mistakes}</p>}
        </div>
      )}

      {rainBackup && (
        <div className="inline-flex items-center gap-1 rounded-xs border border-line bg-paper px-2 py-1 text-xs text-muted">
          <span>
            下雨改做 {rainBackup.name}
          </span>
        </div>
      )}

      {blk.note && (
        <p className="text-base font-bold leading-relaxed text-ink">
          <span className="font-normal text-muted">{t('athlete.plan.coachNoteLabel')}</span>
          {blk.note}
        </p>
      )}
    </div>
  );

  // 今天的主課：整頁唯一的深色大塊
  if (hero && !collapsible) return <div className="hero-block space-y-2 p-4">{head}{body}</div>;

  // 一段課 = 左邊一條分類色條＋內容，不再框中有框。外觀選項「主課表用深色」打開時不畫色條，主課整塊深色、其他淡底
  return (
    <div className={`relative pl-3.5 ${blk.category === 'main' ? 'plan-main' : 'plan-side'}`}>
      <span aria-hidden="true" className={`plan-bar absolute inset-y-0 left-0 w-1 rounded-full ${cat.accentClass}`} />
      {collapsible ? (
        <details className="group">
          <summary className="cursor-pointer list-none [&::-webkit-details-marker]:hidden">
            <span className="flex min-h-11 items-center justify-between gap-2">{head}<ChevronDown className="h-5 w-5 shrink-0 text-muted group-open:rotate-180" /></span>
          </summary>
          <div className="mt-2">{body}</div>
        </details>
      ) : (
        <div className="space-y-2">
          {head}
          {body}
        </div>
      )}
    </div>
  );
}