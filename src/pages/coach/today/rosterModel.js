// 「今天」頁的資料模型（純函式）。
// 「需要留意」只定義一次，全隊 KPI、留意名單、表格篩選都用這一個函式。
import { computeWeeklyCompliance } from '../../../engine/analyticsEngine';
import { evaluateQualifyingGap } from '../../../engine/seasonEngine';
import { scoreStatus } from '../../../engine/core/statusScore';
import { buildStatusInput } from '../../../engine/core/statusScoreInput';
import { applyPainToAction, coachAttentionReasons } from '../../../features/pain/painModel';
import {
  buildActiveLeaveByAthlete,
  evaluateReturnToLoadBuffer,
  leaveDayKeysInWeek,
} from '../../../features/calendar/leaveModel';
import { hasPostReport, reportStatusOf } from '../../../features/checkin/reportedLog';
import { dayTitle } from '../../../features/workouts/dayTitles';
import { addDaysToDateKey, getTaipeiDayKey } from '../../../utils/taipeiDate';

// E1：以「每天一個行動建議」為準；轉介、改課表、減量才列入需要留意（「留意狀況」不列，避免警示疲勞）
const ATTENTION_ACTIONS = new Set(['refer', 'confirm', 'modify', 'reduce']);

/** 痛點存在獨立的表，引擎算建議時看不到；在這裡併進今日建議，避免有痛的選手仍顯示「照課表」 */
export function withPain(snapshots, painByAthlete) {
  return snapshots.map((snap) => {
    const entries = painByAthlete.get(snap.athlete.id);
    if (!entries?.length || !snap.phys.dailyAction) return snap;
    const dailyAction = applyPainToAction(snap.phys.dailyAction, entries);
    return { ...snap, phys: { ...snap.phys, dailyAction } };
  });
}

export function needsAttention(snap) {
  const da = snap.phys.dailyAction;
  if (da) return ATTENTION_ACTIONS.has(da.action);
  const e = snap.phys.readinessEval;
  return Boolean(e.isHardOverride || e.hasRed || e.isAlert || e.suggestedReadiness === 'fatigued');
}

/** 需要留意 = 生理指標需要留意，或今天的痛點符合教練留意條件（兩者同一定義，KPI 與名單共用） */
export function isAttentionRow(snap, painEntries = []) {
  return needsAttention(snap) || coachAttentionReasons(painEntries).length > 0;
}

export function attentionReason(snap, painEntries = []) {
  const da = snap.phys.dailyAction;
  if (da && needsAttention(snap)) return [da.label, da.reasons[0]].filter(Boolean).join('：');
  const e = snap.phys.readinessEval;
  if (!da && e.isHardOverride) return '身體不適提醒';
  if (!da && needsAttention(snap)) return '疲勞偏高';
  return coachAttentionReasons(painEntries)[0] || null;
}

/** 今天有沒有送出練後回報（手錶自動同步的不算，補上感覺的才算） */
export const hasCheckedInToday = hasPostReport;

export function summarizeRoster(rawSnapshots, today, painByAthlete = new Map(), leaveLogs = []) {
  const snapshots = withPain(rawSnapshots, painByAthlete);
  const leaveMap = buildActiveLeaveByAthlete(leaveLogs, today);
  const total = snapshots.length;
  // 沒有近期回報的人不列入平均，否則沒資料會以 100 分拉高全隊
  const scored = snapshots.filter((s) => s.phys.readinessEval.hasEvidence !== false);
  const sumReadiness = scored.reduce((sum, s) => sum + s.phys.readinessEval.readinessScore, 0);
  const onLeaveCount = snapshots.filter((s) => leaveMap.has(s.athlete.id)).length;
  return {
    total,
    onLeaveCount,
    expectedToday: Math.max(0, total - onLeaveCount),
    alertCount: snapshots.filter((s) => isAttentionRow(s, painByAthlete.get(s.athlete.id) || [])).length,
    avgReadiness: scored.length ? Math.round(sumReadiness / scored.length) : null,
    scoredCount: scored.length,
    boundGarmin: snapshots.filter((s) => Boolean(s.athlete.hasGarminKey || s.athlete.intervalsApiKey)).length,
    checkedInCount: snapshots.filter((s) => reportStatusOf(s.athlete, today) !== 'missing').length,
  };
}

/** 排序：需要留意的排前面，其次依號碼布，沒有號碼布就依準備度 */
function compareRows(a, b) {
  if (a.attention !== b.attention) return a.attention ? -1 : 1;
  const seatA = String(a.athlete.classSeat || '');
  const seatB = String(b.athlete.classSeat || '');
  if (seatA && seatB) return seatA.localeCompare(seatB);
  return a.phys.readinessEval.readinessScore - b.phys.readinessEval.readinessScore;
}

/**
 * 組出名單列。options: { today, weekStart, workouts, getSheet, competitionResults, standards }
 */
export function buildRosterRows(snapshots, options) {
  const { today, weekStart, workouts, getSheet, competitionResults, standards, painByAthlete = new Map(), painLoaded = true, leaveLogs = [] } = options;
  const leaveMap = buildActiveLeaveByAthlete(leaveLogs, today);
  const askingMap = buildActiveLeaveByAthlete(leaveLogs.filter((l) => l.status === 'pending'), today, { includePending: true });
  const workoutMap = new Map((workouts || []).map((w) => [w.id, w]));
  const dayKey = getTaipeiDayKey(new Date(`${today}T12:00:00+08:00`));

  const resultsByAthlete = new Map();
  for (const r of competitionResults || []) {
    const aid = r.athlete_id || r.athleteId;
    if (!aid) continue;
    resultsByAthlete.set(aid, [...(resultsByAthlete.get(aid) || []), r]);
  }

  return withPain(snapshots, painByAthlete)
    .map((snap) => {
      const { athlete } = snap;
      const sheet = getSheet?.(athlete.id, weekStart) || null;
      const ownResults = [
        ...(resultsByAthlete.get(athlete.id) || []),
        ...(athlete.specialtyMetrics?.competitionResults || []),
      ];
      const painEntries = painByAthlete.get(athlete.id) || [];
      const status = buildStatusInput({
        athlete,
        painEntries,
        painLoaded,
        redFlag: Boolean(snap.phys.orchestratedReadiness?.isHardOverride),
        today,
      });
      const leaveInfo = leaveMap.get(athlete.id) || null;
      const returnBuffer = evaluateReturnToLoadBuffer(leaveLogs, athlete.id, today);
      const leaveDayKeys = leaveDayKeysInWeek(leaveLogs, athlete.id, weekStart);
      const baseAttention = isAttentionRow(snap, painEntries);
      const baseReason = attentionReason(snap, painEntries);
      return {
        ...snap,
        // 試行分數：只顯示給教練，不影響 attention、排序或課表
        trial: { ...status, result: scoreStatus(status.input) },
        painEntries,
        leaveInfo,
        leaveAsking: leaveInfo ? null : askingMap.get(athlete.id) || null,
        hasSheet: Boolean(sheet?.payload?.days?.length),
        todayPlan: dayTitle(sheet?.payload?.days?.find((d) => d.dayKey === dayKey), workoutMap),
        returnBuffer,
        attention: baseAttention || Boolean(returnBuffer),
        reason: baseReason || returnBuffer?.headline || null,
        reportStatus: reportStatusOf(athlete, today),
        recentDays: buildRecentDays(athlete, today, leaveLogs),
        compliance: computeWeeklyCompliance(sheet, athlete.trainingLog, athlete, workouts, weekStart, { leaveDayKeys }),
        qualGap: evaluateQualifyingGap({
          athlete,
          event: athlete.mainEvent,
          results: ownResults,
          standards,
        }),
      };
    })
    .sort(compareRows);
}

/** 依組別、年級、是否只看需要留意的人做篩選 */
export function filterRows(rows, { groupFilter = 'all', gradeFilter = 'all', alertOnly = false, missingOnly = false }) {
  return rows.filter(
    (r) =>
      (groupFilter === 'all' || (r.athlete.groupId || 'distance') === groupFilter) &&
      (gradeFilter === 'all' || (r.athlete.grade || '') === gradeFilter) &&
      (!alertOnly || r.attention) &&
      (!missingOnly || (r.reportStatus === 'missing' && !r.leaveInfo))
  );
}

/**
 * 近 7 天的練習紀錄（參考 TrainingPeaks 教練首頁的完成度圓點）：
 * done = 那天有任何訓練紀錄或回報（minutes 是當天合計幾分鐘，沒填是 0）；leave = 請假；today = 今天還沒紀錄；none = 沒有紀錄
 */
export function buildRecentDays(athlete, today, leaveLogs = [], days = 7) {
  const logDates = new Map();
  for (const l of athlete.trainingLog || []) logDates.set(l.date, (logDates.get(l.date) || 0) + (Number(l.durationMin) || 0));
  const out = [];
  for (let i = days - 1; i >= 0; i -= 1) {
    const date = addDaysToDateKey(today, -i);
    let status = 'none';
    if (logDates.has(date)) status = 'done';
    else if (buildActiveLeaveByAthlete(leaveLogs, date).has(athlete.id)) status = 'leave';
    else if (i === 0) status = 'today';
    out.push({ date, status, minutes: logDates.get(date) || 0 });
  }
  return out;
}
