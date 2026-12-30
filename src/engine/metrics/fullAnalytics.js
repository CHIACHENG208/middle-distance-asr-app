/** 一位選手的完整狀態：把上面各項接起來，再收成今天一個建議 */
import { computeHooperIndex, computeSrpeDistribution, detectHasWearableData } from '../loadEngine';
import { calcDailyTrack, computeThreeTrackEwma } from '../core/ewmaLoad';
import { unifyLoadRatio } from '../core/loadUnification';
import { decideDailyAction, hasRecentReport, noReportText } from '../core/dailyAction';
import { mergeTrainingSessions, summarizeRpeCoverage } from '../core/sessionMerge';
import { orchestrateReadiness } from '../core/readinessOrchestrator';
import { recoveryInputs, staleAnswers } from '../../features/checkin/dailyChecks';
import { addDaysToDateKey, todayTaipei } from '../../utils/taipeiDate';
import { normalizeAthleteTelemetry } from './telemetry';
import { simulatePmc } from './pmc';
import { calcDewPointAndHeatAdjust, calcEfAndDecoupling, calcKarvonenZones, calcMinettiGap, calcTanakaHrMax } from './endurance';
import { calcHrvSwc } from './morningHrv';
import { calcBiomechanics } from './biomechanics';
import { calcSubjectiveLoad } from './subjectiveLoad';
import { calcVdot, calcVdotZones } from './vdot';
import { evaluateReadinessSignals } from './readinessScore';

export function computeFullAthleteAnalytics(rawAthlete, options = {}) {
  const athlete = normalizeAthleteTelemetry(rawAthlete);
  const thresholds = options?.thresholds || {};
  // A4：內部負荷以 sRPE 為主軌；只有明確指定 'auto' 才混入心率 TRIMP
  const loadMode = options?.loadMode === 'auto' ? 'auto' : 'srpe';
  const endDate = options?.endDate || todayTaipei();
  const hrMax = athlete.hrMaxMeasured || calcTanakaHrMax(athlete.age);
  const hrMaxSource = athlete.hrMaxMeasured ? '實測最大值' : 'Tanaka 公式推估';
  const karvonen = calcKarvonenZones(hrMax, athlete.rhrBaseline);

  // U3：同一堂課的手錶紀錄與回報先合併，再計算負荷；athlete.trainingLog 仍保留原始紀錄
  const sessions = mergeTrainingSessions(athlete.trainingLog);
  const rpeCoverage = summarizeRpeCoverage(sessions, {
    fromKey: addDaysToDateKey(endDate, -27),
    toKey: endDate,
  });

  const rawPmc = simulatePmc(
    sessions,
    athlete.pmcInitial.ctl,
    athlete.pmcInitial.atl,
    athlete.rhrBaseline,
    hrMax,
    athlete.sex,
    { loadMode, endDate }
  );
  // A2：「近期負荷變化」統一採 EWMA 7/28 天。自動模式用同一套公式，只是每堂課的負荷可以來自心率
  const threeTrackEwma = computeThreeTrackEwma(sessions, { endDate });
  const useHr = loadMode === 'auto' && rawPmc.hrSessions > 0;
  const recentLoads = rawPmc.history.filter((h) => Number(h.durationMin) > 0 && String(h.date).slice(0, 10) >= addDaysToDateKey(endDate, -27) && String(h.date).slice(0, 10) <= endDate);
  const readable = recentLoads.filter((h) => Number(h.effectiveLoad) > 0).length;
  const pmc = unifyLoadRatio(rawPmc, threeTrackEwma, thresholds, rpeCoverage, useHr ? {
    autoTrack: calcDailyTrack(rawPmc.history.map((h) => ({ date: h.date, value: h.effectiveLoad })), { endDate, weeklyRampCapPct: 25, lowChronicFloor: 20 }),
    autoCoverage: { sessions: recentLoads.length, withRpe: readable, ratio: recentLoads.length ? readable / recentLoads.length : null },
  } : {});

  const ef = calcEfAndDecoupling(
    athlete.aerobicTest.half1PaceSec,
    athlete.aerobicTest.half1Hr,
    athlete.aerobicTest.half2PaceSec,
    athlete.aerobicTest.half2Hr
  );

  const gap = calcMinettiGap(
    athlete.aerobicTest.gapActualPaceSec,
    athlete.aerobicTest.gapGradePct
  );

  const heat = calcDewPointAndHeatAdjust(
    athlete.environment.tempC,
    athlete.environment.humidityPct,
    athlete.aerobicTest.half1PaceSec
  );

  const hrv = calcHrvSwc(athlete.hrv, athlete.rhrBaselineMeasured ? athlete.rhrBaseline : null, athlete.trainingLog, {
    // 後台「SD 倍數」滑桿沿用：預設 1.0 對應 0.5 × ln 標準差（Plews 建議的最小有意義變化）
    swcFactor: 0.5 * (Number(thresholds.hrv_sd_multiplier) > 0 ? Number(thresholds.hrv_sd_multiplier) : 1.0),
    windowDays: Number(thresholds.hrv_window_days) >= 7 ? Number(thresholds.hrv_window_days) : 60,
  });
  const biomechanics = calcBiomechanics(
    athlete.biomechanics,
    athlete.weightKg,
    athlete.heightCm,
    athlete.cpWatts
  );
  const subjective = calcSubjectiveLoad(athlete.subjective);
  const hasWearableData = detectHasWearableData(athlete);
  const answers = recoveryInputs(athlete, endDate);
  let hooper = computeHooperIndex(answers.direct, answers.logs);
  // 之後還有回報、四題卻隔太久沒答：趨勢留著，不拿來講今天
  if (hooper.latestDate && staleAnswers(hooper.latestDate, answers.logs, endDate)) hooper = { ...computeHooperIndex({}, []), history: hooper.history };
  const srpeDistribution = computeSrpeDistribution(pmc.history);

  const vdot800Val = calcVdot(800, athlete.target800Sec);
  const vdot1500Val = calcVdot(1500, athlete.target1500Sec);
  const primaryVdotDist = athlete.mainEvent === '1500m' ? 1500 : 800;
  const primaryVdotTime =
    athlete.mainEvent === '1500m' ? athlete.target1500Sec : athlete.target800Sec;
  const vdotPrimary = calcVdotZones(calcVdot(primaryVdotDist, primaryVdotTime));
  const vdot1500 = calcVdotZones(vdot1500Val);
  const vdot800 = calcVdotZones(vdot800Val);

  const baseReadinessEval = evaluateReadinessSignals({
    pmc,
    hrv,
    hooper,
    subjective,
    sleep: athlete.sleep,
    injuryStatus: athlete.injuryStatus,
    thresholds,
  });

  const orchestratedReadiness = orchestrateReadiness({
    baseReadinessScore: baseReadinessEval.readinessScore,
    redflags: athlete.redflags || athlete.specialtyMetrics?.redflags || {},
    maturity:
      athlete.age && athlete.heightMeasured
        ? { ageYears: athlete.age, heightCm: athlete.heightCm, sex: athlete.sex }
        : null,
    cmjDropPct: athlete.specialtyMetrics?.cmjDropPct ?? null,
    rjtDropPct: athlete.specialtyMetrics?.rjtDropPct ?? null,
    rjtMdcExceeded: Boolean(athlete.specialtyMetrics?.rjtMdcExceeded),
    hooperInput: hooper?.complete
      ? {
          sleepNeg: hooper.sleep,
          fatigue: hooper.fatigue,
          doms: hooper.doms,
          stress: hooper.stress,
          scaleMax: 5,
        }
      : null,
    threeTrackEwma,
  });

  // 沒有近期回報也沒有可判讀的 HRV 時，舊分數會停在 100；改標示為沒有依據，畫面顯示「—」
  const hasEvidence =
    hasRecentReport(athlete.trainingLog, endDate) || Boolean(hrv.hrvStatus && hrv.hrvStatus !== 'pending');
  if (!hasEvidence && !baseReadinessEval.isAlert) {
    baseReadinessEval.verdictLabel = noReportText(athlete, endDate);
    baseReadinessEval.verdictStatus = 'normal';
  }
  baseReadinessEval.hasEvidence = hasEvidence;
  baseReadinessEval.scoreText = hasEvidence ? String(baseReadinessEval.readinessScore) : '—';

  // BUG-P1-1：五大局部骨骼／生長板紅旗硬覆寫直接接通全站 readinessEval
  const readinessEval = orchestratedReadiness.isHardOverride
    ? {
        ...baseReadinessEval,
        isAlert: true,
        isHardOverride: true,
        overrideAction: orchestratedReadiness.overrideAction,
        verdictStatus: 'red',
        verdictLabel: '骨頭或生長板有警訊：暫停跑跳，請專業人員評估',
        suggestedReadiness: 'fatigued',
        hasRed: true,
        alerts: [
          ...(orchestratedReadiness.localRedFlags?.hardTriggers || []).map((msg) => ({
            level: 'red',
            source: '疼痛警示',
            message: msg,
          })),
          ...(orchestratedReadiness.localRedFlags?.medicalDisclaimer
            ? [
                {
                  level: 'red',
                  source: '安全轉介警語',
                  message: orchestratedReadiness.localRedFlags.medicalDisclaimer,
                },
              ]
            : []),
          ...baseReadinessEval.alerts,
        ],
      }
    : {
        ...baseReadinessEval,
        isHardOverride: false,
        overrideAction: orchestratedReadiness.overrideAction,
      };

  const result = {
    athlete,
    sessions,
    hasWearableData,
    hooper,
    srpeDistribution,
    hrMax,
    hrMaxSource,
    karvonen,
    pmc,
    threeTrackEwma,
    orchestratedReadiness,
    ef,
    gap,
    heat,
    hrv,
    biomechanics,
    subjective,
    vdot: {
      primary: vdotPrimary,
      vdot800,
      vdot1500,
      gapBetween800And1500: Number((vdot800Val - vdot1500Val).toFixed(1)),
    },
    readinessEval,
  };
  // E1／B3：收斂成每天一個行動建議，並附資料可信度
  result.dailyAction = decideDailyAction(result, { todayKey: endDate });
  return result;
}
