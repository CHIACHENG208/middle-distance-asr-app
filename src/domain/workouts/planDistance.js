import { calculateSegment } from '../../engine/paceCalculator';
import { computeAthleteMetrics } from '../../engine/physiology';
import { computeMarkerGeometry } from '../../engine/core/markerAndInOut';
import { countsByBlocks, extraMeters, repMeters } from '../../engine/core/plannedDistance';
import { setsOf } from '../../engine/core/runSteps';
import { summarizeMoves } from './moves';
import { isSkippedWhenTired } from '../../engine/core/fatigueReduction';
import { tiredBlocks } from './tiredPlan';
import { ownTiredVersion } from './tiredVersion';
import { normalizeWorkoutToV2 } from './workoutAdapter';
import { resolveRunTargets } from './workoutFormatter';
import { countedBlocks } from './workoutModel';

const EXTRA_NAME = { jog: '組間慢跑', runup: '助跑' };

/** 今天比較累的時候，實際會做的內容：該略過的拿掉，該減的先減 */
export function plannedBlocks(workout, fatigued = false) {
  const own = fatigued ? (workout.doing ? workout : ownTiredVersion(workout)) : null;
  const blocks = countedBlocks(own ? { ...own, blocks: own.blocks.filter((b) => !isSkippedWhenTired(b)) } : workout);
  return fatigued ? tiredBlocks(blocks) : blocks;
}

/**
 * 這位選手做這份課大約跑多遠：{ mainM, extraM, extraKind }。
 * 沒有指定選手，或還沒有測驗成績算不出速度，回傳 null，畫面就不寫公里數。
 */
export function planDistance(workout, athlete, { fatigued = false } = {}) {
  if (!athlete?.id) return null;
  const v2 = normalizeWorkoutToV2(workout);
  let mainM = 0;
  let reps = 0;
  let floatSec = 0;
  for (const b of plannedBlocks(v2, fatigued)) {
    if (b.type === 'run') {
      for (const { step, rx } of resolveRunTargets(b, athlete)) {
        if (!step.load && (!rx || rx.isPendingBaseline)) return null;
        const n = setsOf(b) * step.reps;
        reps += n;
        if (step.restFloat) floatSec += n * step.restSec;
        mainM += n * repMeters(step, rx);
      }
    } else if (b.type === 'moves' || b.type === 'supp') {
      mainM += summarizeMoves(b.items).meters;
    } else if (b.type === 'tech' && b.markerSetup?.enabled) {
      const geo = computeMarkerGeometry(b.markerSetup);
      const trips = (b.items || []).reduce((acc, it) => acc + (Number(it.sets) || 1) * (Number(it.reps) || 1), 0) || 4;
      if (!geo.isHop) mainM += trips * geo.totalDistM;
    }
  }
  if (!Number.isFinite(mainM)) return null;
  // 1500m 選手做分段模擬時是 800＋400m，不是課表上寫的 500＋300m
  if (workout.id === 'w20' && !countsByBlocks(workout) && athlete.mainEvent === '1500m') mainM = mainM * 1.5;

  let extra = { kind: '', meters: 0 };
  if (!countsByBlocks(workout)) {
    const metrics = computeAthleteMetrics(athlete);
    const seg = workout.id === 'w17' && workout.segments?.[1] ? calculateSegment(metrics, workout.segments[1], athlete) : null;
    extra = extraMeters(workout.id, { mas: metrics.mas, reps, float: seg ? { speed: (seg.vLo + seg.vHi) / 2, sec: floatSec } : null });
    if (!Number.isFinite(extra.meters)) return null;
  }
  return { mainM: Math.round(mainM), extraM: Math.round(extra.meters), extraKind: extra.kind };
}

const size = (m) => (m < 995 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1)} km`);

/** 畫面上的寫法：「約 3.9 km」「主課約 4.1 km＋組間慢跑 1.6 km」；算不出來就是空字串 */
export function planDistanceText(distance) {
  if (!distance || !(distance.mainM > 0)) return '';
  if (!(distance.extraM > 0)) return `約 ${size(distance.mainM)}`;
  return `主課約 ${size(distance.mainM)}＋${EXTRA_NAME[distance.extraKind]} ${size(distance.extraM)}`;
}
