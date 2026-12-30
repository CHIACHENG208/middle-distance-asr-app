/** 週課表裡一個格子的跑量和負荷：課表庫的課、熱身、補強、自己寫的 */
import { CUSTOM_INTENSITY_OPTIONS, getBlockCategoryLabel } from '../../data/defaultWeeklyPlan';
import { resolvePlanWorkout } from '../../domain/workouts/planBlocks';
import { SUPPORT_RULES } from '../core/sessionRules';
import { isMovesOnly, isSuppOnly } from '../../domain/workouts/moves';
import { summarizeWorkoutPlan } from '../../domain/workouts/workoutModel';
import { planDistance } from '../../domain/workouts/planDistance';
import { normalizeWorkoutToV2 } from '../../domain/workouts/workoutAdapter';
import { estimateWorkoutVolumeAndLoad } from './workoutVolume';

/** 熱身與活動動作：跑的距離算進跑量，時間照算，強度一律當輕鬆，不算高強度課 */
function lightVolumeOf(workout, athlete) {
  const sum = summarizeWorkoutPlan(normalizeWorkoutToV2(workout));
  const meters = planDistance(workout, athlete)?.mainM ?? sum.plannedMeters;
  return { totalDistM: meters, easyDistM: meters, moderateDistM: 0, highDistM: 0, durationMin: sum.estMinutes, rpe: 3, loadAu: Math.round(sum.estMinutes * 3), goal: 'recovery', volumePending: false, prescription: null };
}

/** 整份都是平常的補強：時間照動作算，不用重訓那種固定 30 分鐘以上的估法，也不算跑量 */
function suppVolumeOf(workout) {
  const { estMinutes } = summarizeWorkoutPlan(normalizeWorkoutToV2(workout));
  const rpe = Number(workout.expectedRpe) || SUPPORT_RULES.supp.rpe;
  return { totalDistM: 0, easyDistM: 0, moderateDistM: 0, highDistM: 0, durationMin: estMinutes, rpe, loadAu: Math.round(estMinutes * rpe), goal: workout.goal, volumePending: false, prescription: null };
}

/**
 * 計算單一區塊（課表庫或自訂內容）之跑量與負荷
 */
export function evaluateTrainingBlock(block, athlete, workoutMap) {
  const categoryLabel = getBlockCategoryLabel(block);

  if (block.mode === 'workout' || block.run || block.content) {
    const workout = resolvePlanWorkout(block, workoutMap);
    if (workout) {
      const est = block.category === 'warmup' || isMovesOnly(workout.blocks)
        ? lightVolumeOf(workout, athlete)
        : isSuppOnly(workout.blocks) ? suppVolumeOf(workout) : estimateWorkoutVolumeAndLoad(athlete, workout, block.readiness || 'normal');
      return {
        blockId: block.id,
        category: block.category,
        categoryLabel,
        title: workout.name,
        isAssigned: true,
        mode: block.mode,
        workout,
        ...est,
      };
    }
  }

  if (block.mode === 'custom') {
    const dist = Math.max(0, Number(block.distanceM) || 0);
    const dur = Math.max(0, Number(block.durationMin) || 0);
    const intOpt =
      CUSTOM_INTENSITY_OPTIONS.find((o) => o.id === block.intensityType) ||
      CUSTOM_INTENSITY_OPTIONS[0];

    let easyDistM = 0;
    let moderateDistM = 0;
    let highDistM = 0;
    if (block.intensityType === 'moderate') moderateDistM = dist;
    else if (block.intensityType === 'high') highDistM = dist;
    else easyDistM = dist;

    const loadAu = Math.round(dur * intOpt.rpe);
    const mappedGoal =
      block.intensityType === 'moderate'
        ? 'threshold'
        : block.intensityType === 'high'
          ? 'specific'
          : 'recovery';

    return {
      blockId: block.id,
      category: block.category,
      categoryLabel,
      title: block.customTitle?.trim() || `${categoryLabel}項目`,
      isAssigned: Boolean(block.customTitle?.trim() || dist > 0 || dur > 0),
      mode: 'custom',
      workout: null,
      totalDistM: dist,
      easyDistM,
      moderateDistM,
      highDistM,
      durationMin: dur,
      rpe: intOpt.rpe,
      loadAu,
      goal: mappedGoal,
      prescription: null,
    };
  }

  return {
    blockId: block.id,
    category: block.category,
    categoryLabel,
    title: '尚未設定內容',
    isAssigned: false,
    mode: block.mode,
    workout: null,
    totalDistM: 0,
    easyDistM: 0,
    moderateDistM: 0,
    highDistM: 0,
    durationMin: 0,
    rpe: 0,
    loadAu: 0,
    goal: 'recovery',
    prescription: null,
  };
}
