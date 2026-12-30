/** 一週的跑量、負荷、強度比重 */
import { computeAthleteMetrics } from '../physiology';
import { DAYS_OF_WEEK, normalizeWeeklyPlan } from '../../data/defaultWeeklyPlan';
import { fatigueOf } from '../core/fatigueModel';
import { evaluateTrainingBlock } from './trainingBlock';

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
