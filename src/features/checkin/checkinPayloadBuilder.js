import { parseTimeToSec } from '../../engine/physiology';
import { computeSessionLoad } from '../../engine/loadEngine';
import {
  calcTanakaHrMax,
  calcTrimp,
  normalizeAthleteTelemetry,
} from '../../engine/metricsEngine';
import { evaluateLocalRedFlags } from '../../engine/core/youthSafety';
import { applyCheckToAthlete } from './dailyChecks';
import { toNumberOrNull } from '../../utils/nullableNumber';
import { todayTaipei } from '../../utils/taipeiDate';
import {
  computeCheckinTriage,
  nextStoredHooper,
  readHooperFromPayload,
} from './checkinTriage';

/** 建立新隊員自助註冊草稿（未填寫之 PB 維持 NULL，不補假預設值） */
export function buildNewAthleteDraft({
  name,
  groupId = 'distance',
  grade = '國二',
  sex = 'male',
  age = 14,
  mainEvent = '1500m',
  pb1500m = '',
  pb3000m = '',
  specialtyMark = '',
}) {
  const trimmedName = String(name || '').trim();
  const parsed3000 = parseTimeToSec(pb3000m);
  const parsed1500 = parseTimeToSec(pb1500m);
  const masValue = parsed3000 > 300 ? parsed3000 : null;
  const target1500Sec = parsed1500 > 180 ? parsed1500 : null;
  const target800Sec = target1500Sec ? Math.round(target1500Sec * 0.52) : null;

  const personalBests = [];
  if (groupId === 'distance') {
    if (pb1500m.trim()) {
      personalBests.push({ id: `pb-reg-1500-${Date.now()}`, event: '1500m', mark: pb1500m.trim() });
    }
    if (pb3000m.trim()) {
      personalBests.push({ id: `pb-reg-3000-${Date.now()}`, event: '3000m', mark: pb3000m.trim() });
    }
  } else if (specialtyMark.trim()) {
    personalBests.push({
      id: `pb-reg-spec-${Date.now()}`,
      event: mainEvent,
      mark: specialtyMark.trim(),
    });
  }

  const specialtyMetrics = {};
  if (groupId === 'sprint' && specialtyMark.trim()) {
    if (mainEvent === '100m') specialtyMetrics.pb100 = specialtyMark.trim();
    else if (mainEvent === '200m') specialtyMetrics.pb200 = specialtyMark.trim();
  } else if (groupId === 'jumps' && specialtyMark.trim()) {
    if (mainEvent === '跳高') specialtyMetrics.pbHighJump = specialtyMark.trim();
    else specialtyMetrics.pbLongJump = specialtyMark.trim();
  }

  return normalizeAthleteTelemetry({
    id: `ath-${Date.now()}`,
    name: trimmedName,
    groupId,
    specialtyMetrics,
    grade,
    sex,
    age: Number(age) || (grade === '國一' ? 13 : grade === '國三' ? 15 : 14),
    mainEvent,
    masMethod: '3000m',
    masValue,
    mssMethod: '30m_fly',
    mssValue: null,
    mssStatus: 'estimated',
    target800Sec,
    target1500Sec,
    personalBests,
    notes: '新隊員自助註冊建立，Flying 30m 待補測。',
  });
}

/** 組合選手快速回報之訓練日誌、本地更新後選手狀態、紅旗負荷與生理快照（純函式） */
export function buildAthleteCheckinMutation(target, payload) {
  const distKm = Number(payload.distanceKm) || 0;
  const durationMin = Number(payload.durationMin) || 0;
  const avgHr = Number(payload.avgHr) > 50 ? Math.round(Number(payload.avgHr)) : 0;
  const cr10 = toNumberOrNull(payload.cr10);
  const borg = cr10 === null ? null : Math.min(20, Math.max(6, Math.round(6 + cr10 * 1.4)));

  const hrMax = target.hrMaxMeasured || calcTanakaHrMax(target.age);
  const load = computeSessionLoad(
    { durationMin, avgHr, cr10 },
    calcTrimp,
    { rhr: target.rhrBaseline || 52, hrMax, sex: target.sex || 'male', loadMode: 'auto' }
  );

  const logDate = payload.date || todayTaipei();
  const dailyId = target?.id ? `daily-${target.id}-${logDate}` : `checkin-${Date.now()}`;
  const prevLogs = Array.isArray(target.trainingLog) ? target.trainingLog : [];
  const mergedGarminLog = payload.mergeGarminLogId
    ? prevLogs.find((l) => l && l.id === payload.mergeGarminLogId && l.date === logDate)
    : null;
  const prevDailyLog = prevLogs.find(
    (l) => l && (l.id === dailyId || l.externalId === dailyId || (l.source === 'Manual' && l.date === logDate))
  );

  // 教練代填不問四題；選手當天自己答過的要留著，不能被空白蓋掉
  const own = payload.byCoach ? prevDailyLog || {} : {};
  const scoreOf = (value, before) => (Number(value) >= 1 ? Number(value) : Number(before) >= 1 ? Number(before) : undefined);
  const hooperSleep = scoreOf(payload.hooperSleep, own.hooperSleep);
  const hooperFatigue = scoreOf(payload.hooperFatigue, own.hooperFatigue);
  const hooperStress = scoreOf(payload.hooperStress, own.hooperStress);
  const doms = scoreOf(payload.doms, own.doms) ?? null;

  const effectiveDurationMin = mergedGarminLog
    ? Number(mergedGarminLog.durationMin) || durationMin
    : durationMin;
  const effectiveAvgHr = mergedGarminLog && Number(mergedGarminLog.avgHr) > 50
    ? Math.round(Number(mergedGarminLog.avgHr))
    : avgHr;
  const effectiveDistKm = mergedGarminLog && Number(mergedGarminLog.distanceKm) > 0
    ? Number(mergedGarminLog.distanceKm)
    : distKm;
  const mergedLoad = mergedGarminLog
    ? computeSessionLoad(
        { durationMin: effectiveDurationMin, avgHr: effectiveAvgHr, cr10 },
        calcTrimp,
        { rhr: target.rhrBaseline || 52, hrMax, sex: target.sex || 'male', loadMode: 'auto' }
      )
    : load;

  const newLog = {
    ...(mergedGarminLog || {}),
    id: mergedGarminLog
      ? mergedGarminLog.id
      : prevDailyLog?.id?.startsWith('daily-')
        ? prevDailyLog.id
        : dailyId,
    externalId: mergedGarminLog ? mergedGarminLog.externalId || dailyId : dailyId,
    date: logDate,
    source: mergedGarminLog ? mergedGarminLog.source || 'Garmin' : 'Manual',
    shoeId: payload.shoeId || mergedGarminLog?.shoeId || undefined,
    shoeName: payload.shoeName || mergedGarminLog?.shoeName || undefined,
    note: mergedGarminLog?.note || payload.title?.trim() || '選手回報訓練',
    distanceKm: effectiveDistKm > 0 ? effectiveDistKm : undefined,
    durationMin: effectiveDurationMin,
    avgHr: effectiveAvgHr,
    cr10,
    borg,
    doms,
    trimp: (mergedGarminLog?.trimp > 0 ? mergedGarminLog.trimp : mergedLoad.trimp) > 0
      ? (mergedGarminLog?.trimp > 0 ? mergedGarminLog.trimp : mergedLoad.trimp)
      : undefined,
    srpeLoad: mergedLoad.srpeLoad,
    effectiveLoad: mergedLoad.effectiveLoad,
    loadSource: mergedLoad.loadSource,
    hooperSleep,
    hooperFatigue,
    hooperStress,
    sessionResult: payload.sessionResult || undefined,
    plyoPvl: Number(payload.plyoPvl) > 0 ? Number(payload.plyoPvl) : undefined,
    sprintHssd90: Number(payload.sprintHssd90) > 0 ? Number(payload.sprintHssd90) : undefined,
    sprintSel: Number(payload.sprintSel) > 0 ? Number(payload.sprintSel) : undefined,
    hrvMs: Number(payload.hrvMs) > 10 ? Number(payload.hrvMs) : mergedGarminLog?.hrvMs || undefined,
    sleepHours: Number(payload.sleepHours) > 0 ? Number(payload.sleepHours) : mergedGarminLog?.sleepHours || undefined,
  };

  const nextGear = (target.gear || []).map((g) => {
    const matched =
      (payload.shoeId && g.id === payload.shoeId) ||
      (payload.shoeName && g.name === payload.shoeName);
    return matched && distKm > 0
      ? { ...g, distanceKm: Number((g.distanceKm + distKm).toFixed(1)) }
      : g;
  });

  const submittedHooper = readHooperFromPayload(payload);
  // 補寫前幾天的回報，不能改到今天的身體狀況
  const isToday = logDate === todayTaipei();
  const nextHooper = isToday ? nextStoredHooper(target.hooper, submittedHooper) : target.hooper;

  const hasRedflagsPayload = payload.redflags && typeof payload.redflags === 'object';
  const nextRedflags = hasRedflagsPayload
    ? { ...payload.redflags }
    : target.specialtyMetrics?.redflags || {};
  const redflagEval = evaluateLocalRedFlags(nextRedflags);
  const { triageLevel, hooperTotal } = computeCheckinTriage({
    hasHardOverride: redflagEval.hasHardOverride,
    hooper: submittedHooper,
  });

  // v6.0 每日一次回報：同一天再次送出或合併 Garmin 紀錄視為覆寫更新，不重複疊加訓練負荷
  const remainingLogs = prevLogs.filter(
    (l) =>
      !(
        l &&
        (l.id === newLog.id ||
          (mergedGarminLog && l.id === mergedGarminLog.id) ||
          l.externalId === dailyId ||
          (l.source === 'Manual' && l.date === logDate))
      )
  );

  const normalized = normalizeAthleteTelemetry({
    ...target,
    trainingLog: [...remainingLogs, newLog],
    gear: nextGear,
    hooper: nextHooper,
    hrv: {
      ...target.hrv,
      ...(isToday && (Number(payload.hrvMs) > 10 || Number(payload.rhrBpm) > 30) ? {
        todayRmssd: Number(payload.hrvMs) > 10 ? Number(payload.hrvMs) : target.hrv?.todayRmssd,
        todayRhr: Number(payload.rhrBpm) > 30 ? Number(payload.rhrBpm) : target.hrv?.todayRhr,
        measuredOn: logDate,
      } : {}),
    },
    sleep: {
      ...target.sleep,
      ...(isToday && Number(payload.sleepHours) > 0 ? { hours: Number(payload.sleepHours), measuredOn: logDate } : {}),
    },
    ...(isToday ? { subjective: { borg, cr10, durationMin, doms, avgHr } } : {}),
    injuryStatus: Array.isArray(payload.injuryStatus) ? payload.injuryStatus : target.injuryStatus,
    specialtyMetrics: {
      ...(target.specialtyMetrics || {}),
      ...(hasRedflagsPayload ? { redflags: nextRedflags } : {}),
    },
  });

  const redflagPayload = {
    logDate: newLog.date,
    hooperRaw: {
      timing: 'post',
      sleep: submittedHooper.sleep,
      fatigue: submittedHooper.fatigue,
      doms: submittedHooper.doms,
      stress: submittedHooper.stress,
      // 有沒有回答疼痛題要明確存下來；「沒答」和「不痛」是兩回事
      hasPain: typeof payload.hasPain === 'boolean' ? payload.hasPain : null,
    },
    hooperTotal,
    redflags: nextRedflags,
    triageLevel,
    overrideAction: redflagEval.overrideAction || null,
  };

  const updated = applyCheckToAthlete(normalized, redflagPayload);

  const wellnessSnapshot = {
    hrvMs: isToday && Number(payload.hrvMs) > 10 ? Number(payload.hrvMs) : null,
    rhrBpm: isToday && Number(payload.rhrBpm) > 30 ? Number(payload.rhrBpm) : null,
    sleepHours: isToday && Number(payload.sleepHours) > 0 ? Number(payload.sleepHours) : null,
  };

  return {
    newLog,
    trainingLogPayload: { ...newLog, externalId: newLog.id },
    updated,
    redflagEval,
    redflagPayload,
    wellnessSnapshot,
  };
}
