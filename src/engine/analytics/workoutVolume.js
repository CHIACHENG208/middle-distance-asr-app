/** 一份課表的跑量、時間和負荷 */
import { calculateWorkoutPrescription } from '../paceCalculator';
import { cutMinutes, isCutWhenTired, isSkippedWhenTired, oldWorkoutDose, reduceRunBlock } from '../core/fatigueReduction';
import { isStepped, setsOf, stepsOf } from '../core/runSteps';
import { typeOfStep } from '../core/sessionInsight';
import { HILL_SPEED_FACTOR, countsByBlocks, extraMeters, stepSpeed } from '../core/plannedDistance';
import { ownTiredVersion } from '../../domain/workouts/tiredVersion';
import { tiredPlanOf } from '../../domain/workouts/tiredPlan';
import { countedBlocks, summarizeWorkoutPlan } from '../../domain/workouts/workoutModel';

const EASY_TYPES = new Set(['easy', 'strides']);
const MODERATE_TYPES = new Set(['threshold', 'tempo']);

/** 積木課表（多區塊、分段、分鐘制）逐段累計跑量與時間；單一標準間歇回傳 null，沿用下方算法 */
function blockVolumeOf(workout, segments, athlete, readiness, structureInfo) {
  const tired = readiness === 'fatigued';
  if (tired && tiredPlanOf(workout)?.allSkipped) return { easyDistM: 0, moderateDistM: 0, highDistM: 0, workSec: 0 }; // 整份先不做
  if (!countsByBlocks(workout)) return null;
  const { blocks } = workout;
  const counted = new Set(countedBlocks(workout)); // 二選一的版本只算第一種

  const { sets = 1, reps = 1 } = workout.structure || {};
  const cut = tired ? 1 : ((structureInfo.adjustedSets || 1) * (structureInfo.adjustedReps || 1)) / (sets * reps || 1);
  const out = { easyDistM: 0, moderateDistM: 0, highDistM: 0, workSec: 0 };
  let cursor = 0;
  for (const block of blocks) {
    if (block.type !== 'run') {
      cursor += 1;
      if (!counted.has(block)) continue;
      if (tired && isSkippedWhenTired(block)) continue;
      out.workSec += summarizeWorkoutPlan({ blocks: [block] }).estMinutes * 60 * cut;
      continue;
    }
    const mine = segments.slice(cursor, cursor + (isStepped(block) ? stepsOf(block).length : 1));
    cursor += mine.length;
    if (!counted.has(block)) continue;
    if (tired && isSkippedWhenTired(block)) continue;
    const run = tired && isCutWhenTired(block) ? reduceRunBlock(block) : block;
    const steps = stepsOf(run);
    const groups = setsOf(run);
    steps.forEach((step, i) => {
      const seg = mine[i];
      const speed = stepSpeed(step, seg);
      const total = groups * step.reps;
      const meters = step.unit === 'time' ? speed * step.durationSec : step.distanceM;
      const type = step.kind === 'float' ? 'easy' : typeOfStep(step, athlete);
      const key = EASY_TYPES.has(type) ? 'easyDistM' : MODERATE_TYPES.has(type) ? 'moderateDistM' : 'highDistM';
      out[key] += total * meters * cut;
      // 每組最後一趟之後用組休，不算趟休
      const rests = groups * (step.reps - (i === steps.length - 1 ? 1 : 0));
      out.workSec += (total * (step.unit === 'time' ? step.durationSec : step.distanceM / speed) + Math.max(0, rests) * step.restSec) * cut;
    });
    out.workSec += (groups - 1) * (Number(run.setRestSec) || 0) * cut;
  }
  return out;
}

/**
 * 依據課表屬性與選手配速，精準估算單一課表之跑量 (公尺)、持續時間 (分鐘)、訓練負荷 (sRPE AU) 與強度分區
 */
export function estimateWorkoutVolumeAndLoad(athlete, workout, readiness = 'normal') {
  const rx = calculateWorkoutPrescription(athlete, workout, readiness);
  const own = readiness === 'fatigued' ? ownTiredVersion(workout) : null;
  if (own) {
    // 減量內容已經寫好，照那一份估；強度的扣法和其他課相同
    const est = estimateWorkoutVolumeAndLoad(athlete, own.doing, 'normal');
    const ownRpe = est.rpe - (own.doing.fatigueRisk === 'recovery' ? 0 : 0.3);
    return { ...est, rpe: Number(ownRpe.toFixed(1)), loadAu: Math.round(est.durationMin * ownRpe), prescription: rx };
  }
  const { metrics, structureInfo } = rx;
  // 下面逐段對照課表原本的段落再自己減量，所以拿原本的分段
  const { segments } = readiness === 'fatigued' ? calculateWorkoutPrescription(athlete, workout, 'normal') : rx;
  const sets = structureInfo.adjustedSets || 1;
  const reps = structureInfo.adjustedReps || 1;
  const totalReps = sets * reps;

  let easyDistM = 0;
  let moderateDistM = 0;
  let highDistM = 0;
  let workSec = 0;

  // 多區塊或分段課：逐段用這位選手的配速計算，不只算第一段
  const byBlocks = blockVolumeOf(workout, segments, athlete, readiness, structureInfo);
  const dose = byBlocks ? null : oldWorkoutDose(workout.id, readiness === 'fatigued');
  // 針對複合特殊課表進行精確拆算
  if (byBlocks) {
    ({ easyDistM, moderateDistM, highDistM, workSec } = byBlocks);
  } else if (workout.id === 'w14') {
    // 25–30 分鐘恢復跑 + 6×100m 漸速
    const easySeg = segments[1] || segments[0];
    const vEasy = (easySeg.vLo + easySeg.vHi) / 2;
    const easyDurSec = dose.easySec;
    easyDistM += vEasy * easyDurSec;
    highDistM += reps * 100; // 漸速跑距離
    workSec += easyDurSec + reps * 15 + reps * 75;
  } else if (workout.id === 'w15') {
    // 20min 輕鬆 + 3×300m + 2×200m
    const { easyMin, reps300: r300, reps200: r200 } = dose;
    easyDistM += metrics.mas * 0.68 * (easyMin * 60);
    highDistM += r300 * 300 + r200 * 200;
    workSec += easyMin * 60 + r300 * 165 + r200 * 210;
  } else if (workout.id === 'w16') {
    // 挪威次閾值（取長版 5×6min 與短版 20×400m 代表均值）
    const seg0 = segments[0];
    const vMid = (seg0.vLo + seg0.vHi) / 2;
    const nReps = dose.reps;
    moderateDistM += nReps * 360 * vMid;
    workSec += nReps * (360 + 60);
  } else if (workout.id === 'w17') {
    // Mona Fartlek 20 分鐘連續（減量 13 分 30 秒）
    const totalMin = dose.minutes;
    const halfSec = (totalMin * 60) / 2;
    const vFast = (segments[0].vLo + segments[0].vHi) / 2;
    const vFloat = (segments[1].vLo + segments[1].vHi) / 2;
    highDistM += vFast * halfSec;
    moderateDistM += vFloat * halfSec;
    workSec += totalMin * 60;
  } else if (workout.id === 'w19') {
    // 6 × (200m 快 + 200m 浮)
    highDistM += totalReps * 200;
    moderateDistM += totalReps * 200;
    const vFast = (segments[0].vLo + segments[0].vHi) / 2;
    const vFloat = (segments[1].vLo + segments[1].vHi) / 2;
    workSec += totalReps * (200 / vFast + 200 / vFloat);
  } else if (workout.id === 'w20') {
    // Broken 800m (2×800m) 或 Broken 1500m (2×1200m) 依選手主項
    const nSets = dose.sets;
    const perSetDist = athlete.mainEvent === '1500m' ? 1200 : 800;
    highDistM += nSets * perSetDist;
    workSec += nSets * (perSetDist / metrics.v800 + 45) + (nSets - 1) * 420;
  } else if (workout.id === 'w22') {
    // 15min 輕鬆 + 3×100m + 2×150m
    const { easyMin, reps100, reps150 } = dose;
    easyDistM += metrics.mas * 0.68 * (easyMin * 60);
    highDistM += reps100 * 100 + reps150 * 150;
    workSec += easyMin * 60 + 600;
  } else {
    // 一般標準課表計算
    const seg = segments[0];
    const vMid = (seg.vLo + seg.vHi) / 2;
    let mainDist = 0;
    let activeRecDist = 0;

    if (workout.structure.continuousMins) {
      // 以課表上寫的那段時間為準，畫面底部才會和這裡一樣
      const planned = seg.unitType === 'time' && seg.unitVal >= 600 ? seg.unitVal / 60 : workout.structure.continuousMins;
      const mins = readiness === 'fatigued' ? cutMinutes(planned) : planned;
      mainDist = vMid * mins * 60;
      workSec = mins * 60;
    } else if (seg.isNonPaceMode) {
      // 跳部專項、重訓、增強式或體能循環課表：估算約 40–60 分鐘專項負荷時間
      workSec = Math.max(1800, sets * 13 * 60);
      if (seg.unitType === 'dist' && seg.unitVal > 0) {
        mainDist = totalReps * seg.unitVal;
      }
    } else if (seg.unitType === 'time' && seg.unitVal > 0) {
      mainDist = totalReps * vMid * seg.unitVal;
      // 動態恢復跑距估算（如挪威 4×4 組休 3min 慢跑、15/15、30/30）
      activeRecDist = extraMeters(workout.id, { mas: metrics.mas, reps: totalReps }).meters;
      if (workout.id === 'w01') {
        workSec = totalReps * 240 + Math.max(0, totalReps - 1) * 180;
      } else if (workout.id === 'w02') {
        workSec = totalReps * 30 + (sets - 1) * 180;
      } else if (workout.id === 'w03') {
        workSec = totalReps * 60 + (sets - 1) * 180;
      } else {
        workSec = totalReps * seg.unitVal * 1.8;
      }
    } else if (seg.unitType === 'dist' && seg.unitVal > 0) {
      mainDist = totalReps * seg.unitVal;
      // Flying Run、標誌盤的助跑和長間歇的組間慢跑也算跑量
      activeRecDist = extraMeters(workout.id, { mas: metrics.mas, reps: totalReps }).meters;
      const repSec = seg.unitVal / vMid;
      const firstRun = (workout.blocks || []).find((b) => b.type === 'run');
      const restPerRep =
        firstRun && Number(firstRun.repRestSec) >= 0 && workout.restPlanned
          ? Number(firstRun.repRestSec)
          :
        workout.goal === 'speed'
          ? 210
          : workout.goal === 'specific'
            ? 240
            : workout.goal === 'vo2max'
              ? 160
              : 60;
      workSec = totalReps * repSec + Math.max(0, totalReps - 1) * restPerRep;
    } else if (seg.unitType === 'hill') {
      mainDist = totalReps * vMid * HILL_SPEED_FACTOR * 10; // 走下坡不算，只算衝坡
      workSec = totalReps * (10 + 165);
    }

    easyDistM += activeRecDist;
    if (workout.fatigueRisk === 'recovery') {
      easyDistM += mainDist;
    } else if (workout.goal === 'threshold') {
      moderateDistM += mainDist;
    } else {
      highDistM += mainDist;
    }
  }

  // S6：配速基準待測時，依配速推算的跑量與時間無法估算，以 0 計並標記 volumePending
  const volumePending =
    segments.some((s) => s?.isPendingBaseline) ||
    ![easyDistM, moderateDistM, highDistM, workSec].every(Number.isFinite);
  if (volumePending) {
    easyDistM = 0;
    moderateDistM = 0;
    highDistM = 0;
    workSec = 0;
  }

  const totalDistM = Math.round(easyDistM + moderateDistM + highDistM);
  const durationMin = volumePending ? 0 : Math.max(8, Math.round(workSec / 60));

  // 等效 Session-RPE 係數（對應生理負荷等級）
  const rpeByRisk = {
    recovery: 2.8,
    taper: 4.5,
    low: 5.8,
    moderate: 7.4,
    high_metabolic: 8.3,
    high_cns: 7.2,
    high_lactate: 9.0,
  };
  let rpe = Number(workout.expectedRpe) > 0 ? Number(workout.expectedRpe) : rpeByRisk[workout.fatigueRisk] || 6.5;
  if (readiness === 'good') rpe += 0.3;
  if (readiness === 'fatigued' && workout.fatigueRisk !== 'recovery') rpe -= 0.3;

  const loadAu = Math.round(durationMin * rpe);

  return {
    totalDistM,
    easyDistM: Math.round(easyDistM),
    moderateDistM: Math.round(moderateDistM),
    highDistM: Math.round(highDistM),
    durationMin,
    rpe: Number(rpe.toFixed(1)),
    loadAu,
    goal: workout.goal,
    volumePending,
    prescription: rx,
  };
}
