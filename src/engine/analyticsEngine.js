import { computeAthleteMetrics } from './physiology';
import { calculateWorkoutPrescription } from './paceCalculator';
import { fmtRatio } from './core/baselineStatus';
import {
  CUSTOM_INTENSITY_OPTIONS,
  DAYS_OF_WEEK,
  getBlockCategoryLabel,
  normalizeWeeklyPlan,
} from '../data/defaultWeeklyPlan';
import { resolvePlanWorkout } from '../features/workouts/planBlocks';
import { isStepped, reduceRunBlock, setsOf, stepsOf } from './core/runSteps';
import { typeOfStep } from './core/sessionInsight';
import { fatigueOf } from './core/fatigueModel';
import { SUPPORT_RULES } from './core/sessionRules';
import { loadSpeedFactor } from './core/runLoad';
import { isMovesOnly, isSuppOnly } from '../features/workouts/moves';
import { countedBlocks, summarizeWorkoutPlan } from '../features/workouts/workoutModel';
import { normalizeWorkoutToV2 } from '../features/workouts/workoutAdapter';
import { mergeTrainingSessions } from './core/sessionMerge';
import { excludeLeaveDaysFromSheet } from '../features/calendar/leaveModel';
import { addDaysToDateKey, todayTaipei } from '../utils/taipeiDate';

/**
 * 依據課表屬性與選手配速，精準估算單一課表之跑量 (公尺)、持續時間 (分鐘)、訓練負荷 (sRPE AU) 與強度分區
 */
const EASY_TYPES = new Set(['easy', 'strides']);
const MODERATE_TYPES = new Set(['threshold', 'tempo']);

/** 積木課表（多區塊、分段、分鐘制）逐段累計跑量與時間；單一標準間歇回傳 null，沿用下方算法 */
function blockVolumeOf(workout, segments, athlete, readiness, structureInfo) {
  const blocks = workout.schemaVersion === 2 && workout.restPlanned ? workout.blocks || [] : [];
  const counted = new Set(countedBlocks(workout)); // 二選一的版本只算第一種
  const runs = blocks.filter((b) => b.type === 'run');
  const loaded = runs.some((b) => stepsOf(b).some((s) => s.load));
  if (!runs.length || (!loaded && blocks.length === 1 && !isStepped(runs[0]) && runs[0].unit !== 'time')) return null;

  const { sets = 1, reps = 1 } = workout.structure || {};
  const cut = readiness === 'fatigued' ? 1 : ((structureInfo.adjustedSets || 1) * (structureInfo.adjustedReps || 1)) / (sets * reps || 1);
  const out = { easyDistM: 0, moderateDistM: 0, highDistM: 0, workSec: 0 };
  let cursor = 0;
  for (const block of blocks) {
    if (block.type !== 'run') {
      cursor += 1;
      if (!counted.has(block)) continue;
      if (readiness === 'fatigued' && block.fatigueRule === 'skip_on_red') continue;
      out.workSec += summarizeWorkoutPlan({ blocks: [block] }).estMinutes * 60 * cut;
      continue;
    }
    const mine = segments.slice(cursor, cursor + (isStepped(block) ? stepsOf(block).length : 1));
    cursor += mine.length;
    if (!counted.has(block)) continue;
    if (readiness === 'fatigued' && block.fatigueRule === 'skip_on_red') continue;
    const run = readiness === 'fatigued' && block.fatigueRule !== 'keep' ? reduceRunBlock(block) : block;
    const steps = stepsOf(run);
    const groups = setsOf(run);
    steps.forEach((step, i) => {
      const seg = mine[i];
      const flat = ((seg?.vLo ?? NaN) + (seg?.vHi ?? NaN)) / 2;
      // 負重跑距離固定，沒有測驗成績也能算；速度只影響時間估計
      const speed = step.load ? (flat > 0 ? flat : 5) * loadSpeedFactor(step.load) : flat * (step.hill ? 0.72 : 1);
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

export function estimateWorkoutVolumeAndLoad(athlete, workout, readiness = 'normal') {
  const rx = calculateWorkoutPrescription(athlete, workout, readiness);
  const { metrics, segments, structureInfo } = rx;
  const sets = structureInfo.adjustedSets || 1;
  const reps = structureInfo.adjustedReps || 1;
  const totalReps = sets * reps;

  let easyDistM = 0;
  let moderateDistM = 0;
  let highDistM = 0;
  let workSec = 0;

  // 多區塊或分段課：逐段用這位選手的配速計算，不只算第一段
  const byBlocks = blockVolumeOf(workout, segments, athlete, readiness, structureInfo);
  // 針對複合特殊課表進行精確拆算
  if (byBlocks) {
    ({ easyDistM, moderateDistM, highDistM, workSec } = byBlocks);
  } else if (workout.id === 'w14') {
    // 25–30 分鐘恢復跑 + 6×100m 漸速
    const easySeg = segments[1] || segments[0];
    const vEasy = (easySeg.vLo + easySeg.vHi) / 2;
    const easyDurSec = readiness === 'fatigued' ? 1200 : 1500;
    easyDistM += vEasy * easyDurSec;
    highDistM += reps * 100; // 漸速跑距離
    workSec += easyDurSec + reps * 15 + reps * 75;
  } else if (workout.id === 'w15') {
    // 20min 輕鬆 + 3×300m + 2×200m
    const easyMin = readiness === 'fatigued' ? 15 : 20;
    easyDistM += metrics.mas * 0.68 * (easyMin * 60);
    const r300 = readiness === 'fatigued' ? 2 : 3;
    const r200 = readiness === 'fatigued' ? 1 : 2;
    highDistM += r300 * 300 + r200 * 200;
    workSec += easyMin * 60 + r300 * 165 + r200 * 210;
  } else if (workout.id === 'w16') {
    // 挪威次閾值（取長版 5×6min 與短版 20×400m 代表均值）
    const seg0 = segments[0];
    const vMid = (seg0.vLo + seg0.vHi) / 2;
    const nReps = readiness === 'fatigued' ? 4 : 5;
    moderateDistM += nReps * 360 * vMid;
    workSec += nReps * (360 + 60);
  } else if (workout.id === 'w17') {
    // Mona Fartlek 20 分鐘連續（減量 14 分鐘）
    const totalMin = readiness === 'fatigued' ? 14 : 20;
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
    const nSets = readiness === 'fatigued' ? 1 : 2;
    const perSetDist = athlete.mainEvent === '1500m' ? 1200 : 800;
    highDistM += nSets * perSetDist;
    workSec += nSets * (perSetDist / metrics.v800 + 45) + (nSets - 1) * 420;
  } else if (workout.id === 'w22') {
    // 15min 輕鬆 + 3×100m + 2×150m
    const easyMin = readiness === 'fatigued' ? 12 : 15;
    easyDistM += metrics.mas * 0.68 * (easyMin * 60);
    highDistM += 3 * 100 + (readiness === 'fatigued' ? 0 : 2 * 150);
    workSec += easyMin * 60 + 600;
  } else {
    // 一般標準課表計算
    const seg = segments[0];
    const vMid = (seg.vLo + seg.vHi) / 2;
    let mainDist = 0;
    let activeRecDist = 0;

    if (workout.structure.continuousMins) {
      const mins =
        readiness === 'fatigued' && workout.fatigueRisk !== 'recovery'
          ? Math.max(10, Math.round(workout.structure.continuousMins * 0.75))
          : workout.structure.continuousMins;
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
      if (workout.id === 'w01') {
        activeRecDist = Math.max(0, totalReps - 1) * (metrics.mas * 0.62 * 180);
        workSec = totalReps * 240 + Math.max(0, totalReps - 1) * 180;
      } else if (workout.id === 'w02') {
        activeRecDist = totalReps * (metrics.mas * 0.45 * 15);
        workSec = totalReps * 30 + (sets - 1) * 180;
      } else if (workout.id === 'w03') {
        activeRecDist = totalReps * (metrics.mas * 0.5 * 30);
        workSec = totalReps * 60 + (sets - 1) * 180;
      } else {
        workSec = totalReps * seg.unitVal * 1.8;
      }
    } else if (seg.unitType === 'dist' && seg.unitVal > 0) {
      mainDist = totalReps * seg.unitVal;
      // Flying Run 與標誌盤助跑距離納入跑量
      if (workout.id === 'w08' || workout.id === 'w09') {
        easyDistM += totalReps * 25;
      }
      if (workout.id === 'w04' || workout.id === 'w18') {
        // VO2max 長間歇組間慢跑 200m
        activeRecDist = Math.max(0, totalReps - 1) * 200;
      }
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
      mainDist = totalReps * (metrics.mss * 0.72 * 10);
      easyDistM += mainDist; // 走下坡距離不計快跑，僅計主衝坡距離
      easyDistM -= mainDist;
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

/** 熱身與活動動作：跑的距離算進跑量，時間照算，強度一律當輕鬆，不算高強度課 */
function lightVolumeOf(workout) {
  const sum = summarizeWorkoutPlan(normalizeWorkoutToV2(workout));
  const meters = sum.plannedMeters;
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
        ? lightVolumeOf(workout)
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

/**
 * 完整計算單週課表對指定選手之總跑量、負荷量、每日明細與強度比重
 */
export function computeWeeklyAnalytics(rawPlan, athlete, workouts) {
  const plan = normalizeWeeklyPlan(rawPlan);
  const metrics = computeAthleteMetrics(athlete);
  const workoutMap = new Map(workouts.map((w) => [w.id, w]));

  let totalDistM = 0;
  let easyDistM = 0;
  let moderateDistM = 0;
  let highDistM = 0;
  let totalDurationMin = 0;
  let totalLoadAu = 0;
  let trainingDays = 0;
  let totalSessions = 0;
  // S6：因配速基準待測而無法估算跑量的課表數
  let pendingEstimateCount = 0;

  // 依訓練區塊角色統計跑量（熱身 / 主課表 / 輔助與緩和）
  const partDistM = { warmup: 0, main: 0, aux: 0 };

  // 依全部 12 大訓練系統統計負荷 (AU) 與跑量 (m)（涵蓋中長跑 5 類 ＋ 跳部／重訓 7 類）
  const systemStats = {
    vo2max: { loadAu: 0, distM: 0, count: 0 },
    threshold: { loadAu: 0, distM: 0, count: 0 },
    speed: { loadAu: 0, distM: 0, count: 0 },
    specific: { loadAu: 0, distM: 0, count: 0 },
    recovery: { loadAu: 0, distM: 0, count: 0 },
    strength_power: { loadAu: 0, distM: 0, count: 0 },
    contrast_pap: { loadAu: 0, distM: 0, count: 0 },
    eccentric_post: { loadAu: 0, distM: 0, count: 0 },
    circuit_core: { loadAu: 0, distM: 0, count: 0 },
    plyo_ankle: { loadAu: 0, distM: 0, count: 0 },
    mobility_control: { loadAu: 0, distM: 0, count: 0 },
    jump_tech: { loadAu: 0, distM: 0, count: 0 },
  };
  let highCnsDays = 0;
  let highCnsSessions = 0;
  let highCnsLoadAu = 0;
  let techCircuitLoadAu = 0;
  let recoveryLoadAu = 0;

  const dailyBreakdown = DAYS_OF_WEEK.map((dayMeta, idx) => {
    const dayPlan = plan.days[idx];
    if (!dayPlan || dayPlan.sessionCount === 0) {
      return {
        dayKey: dayMeta.key,
        dayLabel: dayMeta.label,
        shortLabel: dayMeta.short,
        isRest: true,
        sessionCount: 0,
        distM: 0,
        distKm: 0,
        warmupDistM: 0,
        mainDistM: 0,
        auxDistM: 0,
        durationMin: 0,
        loadAu: 0,
        fatigue: [0, 0, 0, 0],
        isHighCns: false,
        blocks: [],
      };
    }

    trainingDays += 1;
    totalSessions += dayPlan.sessionCount;

    let dayDistM = 0;
    let dayWarmupM = 0;
    let dayMainM = 0;
    let dayAuxM = 0;
    let dayDurMin = 0;
    let dayLoadAu = 0;
    let dayHasHighCns = false;
    let dayFatigue = [0, 0, 0, 0];
    const evaluatedBlocks = [];

    dayPlan.sessions.forEach((slot) => {
      let slotHasHighCns = false;
      (slot.blocks || []).forEach((blk) => {
        const ev = evaluateTrainingBlock(blk, athlete, workoutMap);
        evaluatedBlocks.push({ ...ev, periodLabel: slot.periodLabel });
        if (ev.volumePending) pendingEstimateCount += 1;

        dayDistM += ev.totalDistM;
        dayDurMin += ev.durationMin;
        dayLoadAu += ev.loadAu;

        totalDistM += ev.totalDistM;
        easyDistM += ev.easyDistM;
        moderateDistM += ev.moderateDistM;
        highDistM += ev.highDistM;
        totalDurationMin += ev.durationMin;
        totalLoadAu += ev.loadAu;

        const fatigue = blk.category === 'warmup' ? null : fatigueOf(ev.workout, athlete?.groupId);
        if (fatigue) dayFatigue = dayFatigue.map((v, i) => Math.max(v, fatigue.levels[i]));
        const isBlockHighCns = Boolean(fatigue?.heavy) || (!ev.workout && blk.category !== 'warmup' && ['high', 'strength'].includes(blk.intensityType));
        if (isBlockHighCns && ev.isAssigned) {
          dayHasHighCns = true;
          slotHasHighCns = true;
          highCnsLoadAu += ev.loadAu;
        } else if (ev.goal === 'recovery' || ev.goal === 'mobility_control' || blk.category === 'warmup') {
          recoveryLoadAu += ev.loadAu;
        } else {
          techCircuitLoadAu += ev.loadAu;
        }

        if (blk.category === 'warmup') {
          dayWarmupM += ev.totalDistM;
          partDistM.warmup += ev.totalDistM;
        } else if (blk.category === 'main') {
          dayMainM += ev.totalDistM;
          partDistM.main += ev.totalDistM;
        } else {
          dayAuxM += ev.totalDistM;
          partDistM.aux += ev.totalDistM;
        }

        const sys = systemStats[ev.goal] || systemStats.recovery;
        sys.loadAu += ev.loadAu;
        sys.distM += ev.totalDistM;
        if (ev.isAssigned) sys.count += 1;
      });
      if (slotHasHighCns) highCnsSessions += 1;
    });
    if (dayHasHighCns) highCnsDays += 1;

    return {
      dayKey: dayMeta.key,
      dayLabel: dayMeta.label,
      shortLabel: dayMeta.short,
      isRest: false,
      sessionCount: dayPlan.sessionCount,
      distM: dayDistM,
      distKm: Number((dayDistM / 1000).toFixed(2)),
      warmupDistM: dayWarmupM,
      mainDistM: dayMainM,
      auxDistM: dayAuxM,
      durationMin: dayDurMin,
      loadAu: dayLoadAu,
      fatigue: dayFatigue,
      isHighCns: dayHasHighCns,
      blocks: evaluatedBlocks,
    };
  });

  const safeTotalDist = Math.max(1, totalDistM);
  const tidPct = {
    low: Number(((easyDistM / safeTotalDist) * 100).toFixed(1)),
    moderate: Number(((moderateDistM / safeTotalDist) * 100).toFixed(1)),
    high: Number(((highDistM / safeTotalDist) * 100).toFixed(1)),
  };

  const qualityDistM = moderateDistM + highDistM;
  const qualityPct = Number(((qualityDistM / safeTotalDist) * 100).toFixed(1));
  const peakDay = dailyBreakdown.reduce(
    (best, cur) => (cur.loadAu > best.loadAu ? cur : best),
    dailyBreakdown[0]
  );

  // 計算 Foster 訓練單調性 (Monotony = 日均負荷 / 標準差)
  const loads = dailyBreakdown.map((d) => d.loadAu);
  const meanLoad = totalLoadAu / 7;
  const variance = loads.reduce((acc, v) => acc + (v - meanLoad) ** 2, 0) / 7;
  const stdLoad = Math.sqrt(variance);
  const monotony = stdLoad > 0 ? Number((meanLoad / stdLoad).toFixed(2)) : 0;

  return {
    title: plan.title,
    targetPhase: plan.targetPhase || 'SPP',
    athlete,
    metrics,
    trainingDays,
    restDays: 7 - trainingDays,
    totalSessions,
    totalDistM,
    totalDistKm: Number((totalDistM / 1000).toFixed(1)),
    easyDistKm: Number((easyDistM / 1000).toFixed(1)),
    moderateDistKm: Number((moderateDistM / 1000).toFixed(1)),
    highDistKm: Number((highDistM / 1000).toFixed(1)),
    qualityDistKm: Number((qualityDistM / 1000).toFixed(1)),
    qualityPct,
    tidPct,
    partDistKm: {
      warmup: Number((partDistM.warmup / 1000).toFixed(1)),
      main: Number((partDistM.main / 1000).toFixed(1)),
      aux: Number((partDistM.aux / 1000).toFixed(1)),
    },
    totalDurationMin,
    totalLoadAu,
    highCnsDays,
    highCnsSessions,
    cnsLoadBreakdown: {
      highCnsAu: highCnsLoadAu,
      techCircuitAu: techCircuitLoadAu,
      recoveryAu: recoveryLoadAu,
    },
    groupId: athlete?.groupId || 'distance',
    peakDay,
    monotony,
    systemStats,
    dailyBreakdown,
    pendingEstimateCount,
    baselineNote: metrics.baselineNote,
  };
}

export const PHASE_TID_TARGETS = {
  GPP: {
    label: '一般準備期 (GPP 金字塔模型)',
    lowRange: [72, 82],
    modRange: [12, 20],
    highRange: [4, 10],
    desc: '低強度 Z1–Z2 佔 72–82%、閾值 Z3 佔 12–20%、速度與間歇 Z4+ 佔 4–10%',
  },
  SPP: {
    label: '專項準備期 (SPP 極化模型)',
    lowRange: [70, 80],
    modRange: [6, 15],
    highRange: [10, 20],
    desc: '低強度 Z1–Z2 佔 70–80%、閾值 Z3 佔 6–15%、VO2max 與專項無氧 Z4+ 佔 10–20%',
  },
  COMP: {
    label: '比賽期 (Comp 減量維持模型)',
    lowRange: [72, 84],
    modRange: [0, 10],
    highRange: [10, 20],
    desc: '總跑量下修，低強度恢復佔 72–84%、減少閾值累積、保留 10–20% 專項速度刺激',
  },
};

/**
 * 依據當週跑量結構、強度比重與前期週紀錄，產出「下次開立課表之量化依據」
 */
export function generateNextWeekGuidance(currentAnalytics, targetPhase = 'SPP', previousAnalytics = null) {
  const target = PHASE_TID_TARGETS[targetPhase] || PHASE_TID_TARGETS.SPP;
  const {
    tidPct,
    totalDistKm,
    totalLoadAu,
    monotony,
    systemStats,
    athlete,
    metrics,
    partDistKm,
    highCnsDays = 0,
    groupId = 'distance',
  } = currentAnalytics;

  const items = [];
  const isStrengthOrSpeed = groupId === 'jumps' || groupId === 'sprint';

  if (totalDistKm === 0 && totalLoadAu === 0) {
    return [
      {
        level: 'warn',
        category: '排課狀態',
        title: isStrengthOrSpeed ? '本週尚無有效負荷與課表資料' : '本週尚無有效跑量資料',
        detail: '請先於「週課表」排入訓練內容，系統將自動計算強度分佈並提供下週調整依據。',
      },
    ];
  }

  if (isStrengthOrSpeed) {
    if (highCnsDays >= 4) {
      items.push({
        level: 'warn',
        category: '高強度天數',
        title: `這週重的課有 ${highCnsDays} 天，建議 2–3 天，中間隔 48 小時`,
        detail: '爆發力重訓、跳深和全速衝刺連著排，腿會恢復不過來；中間穿插 1–2 天欄架活動度或核心。',
      });
    } else if (highCnsDays >= 2) {
      items.push({
        level: 'good',
        category: '高強度天數',
        title: `這週重的課有 ${highCnsDays} 天，剛好`,
        detail: '重的日子和輕的日子有錯開，這樣安排很好。',
      });
    } else {
      items.push({
        level: 'info',
        category: '爆發力刺激密度',
        title: `這週重的課只有 ${highCnsDays} 天`,
        detail: '如果不是賽前減量週，下週可以排 2 天重訓（J01 / J03）或腳踝彈跳（J12）。',
      });
    }
    if (previousAnalytics && previousAnalytics.totalLoadAu > 0) {
      const loadDeltaPct = ((totalLoadAu - previousAnalytics.totalLoadAu) / previousAnalytics.totalLoadAu) * 100;
      items.push({
        level: loadDeltaPct > 18 ? 'warn' : 'good',
        category: '和上週負荷比',
        title: `本週總負荷 ${totalLoadAu} AU（較前週 ${loadDeltaPct >= 0 ? '+' : ''}${loadDeltaPct.toFixed(1)}%）`,
        detail: loadDeltaPct > 18
          ? '總負荷比上週多 18% 以上，下週維持或減 10%，讓肌腱和關節適應。'
          : '負荷增加得平穩，下週可以照計畫加重量或技術難度。',
      });
    }
    if (monotony > 2.0) {
      items.push({
        level: 'warn',
        category: '輕重安排',
        title: `負荷單調性偏高（${monotony} > 2.0）`,
        detail: '重的日子要夠重，輕的日子要夠輕，差距再拉開一點。',
      });
    }
    return items;
  }

  // 1. 週跑量增加幅度檢核（與前一週比對）
  if (previousAnalytics && previousAnalytics.totalDistKm > 0) {
    const volDeltaPct =
      ((totalDistKm - previousAnalytics.totalDistKm) / previousAnalytics.totalDistKm) * 100;
    const loadDeltaPct =
      previousAnalytics.totalLoadAu > 0
        ? ((totalLoadAu - previousAnalytics.totalLoadAu) / previousAnalytics.totalLoadAu) * 100
        : 0;

    if (targetPhase !== 'COMP' && volDeltaPct > 15) {
      items.push({
        level: 'warn',
        category: '跑量增加幅度',
        title: `週跑量較前週增加 +${volDeltaPct.toFixed(1)}%（負荷 ${loadDeltaPct >= 0 ? '+' : ''}${loadDeltaPct.toFixed(1)}%）`,
        detail:
          '這週多了 15% 以上。下週跑量維持不變，或減 10–15% 當恢復週，不要連續加量。',
      });
    } else if (targetPhase === 'COMP' && volDeltaPct > -15) {
      items.push({
        level: 'info',
        category: '賽前減量幅度',
        title: `比賽期週跑量變化為 ${volDeltaPct >= 0 ? '+' : ''}${volDeltaPct.toFixed(1)}%`,
        detail:
          '重要比賽前，總跑量比最高的時候減 35–50%，但保留幾趟短的比賽配速。',
      });
    } else {
      items.push({
        level: 'good',
        category: '和前幾週比',
        title: `週跑量變化 ${volDeltaPct >= 0 ? '+' : ''}${volDeltaPct.toFixed(1)}%｜總負荷變化 ${loadDeltaPct >= 0 ? '+' : ''}${loadDeltaPct.toFixed(1)}%`,
        detail: '跑量增加得穩定，下週照計畫走（最多加 10%）。',
      });
    }
  }

  // 2. 低強度有氧基底（Z1–Z2）比重檢核
  if (tidPct.low < target.lowRange[0]) {
    items.push({
      level: 'warn',
      category: '有氧基礎比重',
      title: `Z1–Z2 低強度跑量僅佔 ${tidPct.low}%（建議區間 ${target.lowRange[0]}–${target.lowRange[1]}%）`,
      detail: `重的課排得比較密（熱身跑量 ${partDistKm.warmup} km、恢復與緩和跑量偏少）。下週主課前後補足 1.6–2.4 km 熱身／緩和慢跑，或將 1 堂中高強度改為有氧恢復跑（#07）。`,
    });
  } else if (tidPct.low > target.lowRange[1] && targetPhase !== 'COMP') {
    items.push({
      level: 'info',
      category: '專項強度比重',
      title: `Z1–Z2 低強度佔比達 ${tidPct.low}%（高於 ${target.lowRange[1]}%）`,
      detail:
        targetPhase === 'GPP'
          ? '有氧夠了；下週可以加 1 堂閾值跑（#05 或 #16）。'
          : '專項準備期低強度比例偏高；下週可增加 1 堂 VO2max 間歇（#01 / #02）或專項配速課表（#11 / #12）。',
    });
  } else {
    items.push({
      level: 'good',
      category: '強度分佈平衡',
      title: `Z1–Z2 低強度佔 ${tidPct.low}%，符合${target.label}標準`,
      detail: '輕重比例剛好，照這樣排。',
    });
  }

  // 3. 目標週期核心刺激檢核（Z3 閾值 vs Z4+ 高強度）
  if (targetPhase === 'GPP' && tidPct.moderate < target.modRange[0]) {
    items.push({
      level: 'info',
      category: '閾值系統比重',
      title: `Z3 閾值跑量佔 ${tidPct.moderate}%（GPP 建議 ${target.modRange[0]}–${target.modRange[1]}%）`,
      detail:
        '一般準備期宜優先拉高乳酸閾值（LT2）；下週建議排入 6×1000m（#05）、20 分鐘節奏跑（#06）或挪威次閾值（#16）。',
    });
  } else if (targetPhase === 'SPP' && tidPct.high < target.highRange[0]) {
    items.push({
      level: 'info',
      category: '專項高強度比重',
      title: `Z4+ 高強度跑量佔 ${tidPct.high}%（SPP 建議 ${target.highRange[0]}–${target.highRange[1]}%）`,
      detail: `針對 ${athlete.mainEvent} 主項，下週建議安排 1 堂 VO2max 主課與 1 堂專項配速課（如 ${
        athlete.mainEvent === '800m' ? '3×300m #11 或 200m+200m #13' : '5×400m #12 或 4×1200m #18'
      }）。`,
    });
  } else if (tidPct.high > target.highRange[1] + 4) {
    items.push({
      level: 'warn',
      category: '無氧負荷管控',
      title: `Z4+ 高強度跑量佔比達 ${tidPct.high}%（超過建議上限 ${target.highRange[1]}%）`,
      detail:
        '無氧和有氧上限的課偏多，連續兩週會太累；下週少 1 堂很痠的課，改成閾值或恢復跑。',
    });
  }

  // 4. 選手個人化輪廓與最高速度（MSS）刺激檢核
  if (systemStats.speed.count === 0) {
    items.push({
      level: 'info',
      category: '速度維持',
      title: '本週未安排最高速度／步頻技術項目',
      detail:
        metrics.effectiveProfile === 'endurance'
          ? `${athlete.name}（耐力型，SRR ${fmtRatio(metrics.srr, metrics.pendingLabel)}）整年都要練一點全速跑；下週加 4×40m Flying Run（#08）或陡坡衝刺（#10）。`
          : '下週找腿輕鬆的一天，加 1 次 Flying Run（#08）或 Wicket Run（#09）。',
    });
  }

  // 5. 負荷單調性（Hard-Easy 輕重安排）
  if (monotony > 2.0) {
    items.push({
      level: 'warn',
      category: '單週高低起伏 (Monotony)',
      title: `負荷單調性指標偏高（${monotony} > 2.0）`,
      detail:
        '每天的量太平均，沒有真的休息到。下週主課日練重一點，恢復日練輕一點。',
    });
  }

  return items;
}

/**
 * 模組 C：計畫 vs 實測執行合規率 (Planned vs Actual Compliance)
 * 比對指定週次 (weekStart ~ +6 天) 指派課表之計畫跑量／負荷 AU 與 training_logs 實測加總
 * 門檻：<75% 執行不足、75–115% 達標、>115% 超量警示
 */
export function computeWeeklyCompliance(
  assignedSheet,
  trainingLogs = [],
  athlete = null,
  workouts = [],
  weekStart = null,
  options = {}
) {
  const effectiveSheet = options?.leaveDayKeys
    ? excludeLeaveDaysFromSheet(assignedSheet, options.leaveDayKeys)
    : assignedSheet;
  const startStr = weekStart || effectiveSheet?.weekStart || todayTaipei();
  // 以日期字串做日曆運算；舊寫法以本地午夜解析再用 UTC 格式化，在台北時區會少算週日
  const endStr = addDaysToDateKey(startStr, 6);

  const logs = mergeTrainingSessions(trainingLogs); // 同一堂課只算一次（U3）
  const weekLogs = logs.filter((l) => {
    const d = String(l?.date || '').slice(0, 10);
    return d >= startStr && d <= endStr;
  });

  const actualKm = Number(
    weekLogs.reduce((sum, l) => sum + (Number(l?.distanceKm) || 0), 0).toFixed(1)
  );
  const actualAu = Math.round(
    weekLogs.reduce((sum, l) => {
      if (Number(l?.srpeLoad) > 0) return sum + Number(l.srpeLoad);
      const dur = Number(l?.durationMin) || 0;
      const cr10 = Number(l?.cr10) || 0;
      if (dur > 0 && cr10 > 0) return sum + dur * cr10;
      if (Number(l?.effectiveLoad) > 0) return sum + Number(l.effectiveLoad) * 4;
      if (Number(l?.trimp) > 0) return sum + Number(l.trimp) * 4;
      return sum;
    }, 0)
  );

  const payload = effectiveSheet?.payload || (effectiveSheet?.days ? effectiveSheet : null);
  if (!payload || !athlete) {
    return {
      hasPlan: false,
      weekStart: startStr,
      weekEnd: endStr,
      plannedKm: 0,
      actualKm,
      plannedAu: 0,
      actualAu,
      primaryMetric: 'au',
      compliancePct: null,
      status: 'no_plan',
      label: '未排課表',
      logCount: weekLogs.length,
    };
  }

  const planned = computeWeeklyAnalytics(payload, athlete, workouts);
  const plannedKm = Number(planned.totalDistKm) || 0;
  const plannedAu = Math.round(Number(planned.totalLoadAu) || 0);
  const isDistance = (athlete.groupId || 'distance') === 'distance' && plannedKm > 0;
  const primaryMetric = isDistance ? 'km' : 'au';

  const denom = primaryMetric === 'km' ? plannedKm : plannedAu;
  const numer = primaryMetric === 'km' ? actualKm : actualAu;
  const compliancePct = denom > 0 ? Math.round((numer / denom) * 100) : null;

  let status = 'no_plan';
  let label = '還沒有資料';
  if (compliancePct !== null) {
    if (compliancePct < 75) {
      status = 'under';
      label = '執行不足 (<75%)';
    } else if (compliancePct > 115) {
      status = 'over';
      label = '超量警示 (>115%)';
    } else {
      status = 'on_target';
      label = '達標 (75–115%)';
    }
  }

  return {
    hasPlan: true,
    weekStart: startStr,
    weekEnd: endStr,
    plannedKm,
    actualKm,
    plannedAu,
    actualAu,
    primaryMetric,
    compliancePct,
    status,
    label,
    logCount: weekLogs.length,
  };
}
