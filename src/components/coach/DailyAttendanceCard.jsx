import { useMemo } from 'react';
import { copyTextToClipboard } from '../../utils/clipboardFormatter';
import { getWeekStartMonday } from '../../utils/weeklySheetsEngine';
import { todayTaipei } from '../../utils/taipeiDate';
import { reportStatusOf } from '../../features/checkin/reportedLog';

const DAY_KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

/**
 * 計算全隊今日回報、完訓點名與帶傷名單摘要 (純函式便於測試)
 */
export function buildDailyAttendanceSummary(
  teamSnapshots = [],
  completedSessions = {},
  todayStr = todayTaipei(),
  leaveIds = null
) {
  const todayDayKey = DAY_KEYS[new Date(`${todayStr}T12:00:00`).getDay()] || 'mon';
  const curWeek = getWeekStartMonday(todayStr);

  // 今天完成打勾的選手，先整理一次，不要每個人都從頭找
  const doneIds = new Set();
  const mark = `:${curWeek}:${todayDayKey}:`;
  for (const [k, v] of Object.entries(completedSessions || {})) {
    const at = k.indexOf(mark);
    if (at > 0 && (typeof v === 'object' ? v?.completed : v)) doneIds.add(k.slice(0, at));
  }

  const checkedIn = [];
  let postCount = 0;
  let onLeave = 0;
  const missingCheckin = [];
  const completedWorkout = [];
  const injuredOrRedFlag = [];
  const tightList = [];

  for (const snap of teamSnapshots) {
    const ath = snap.athlete;
    // 練前或練後填一種就算；手錶自動同步的不算。名單、選手頁、回報追蹤都用同一個判斷
    const status = reportStatusOf(ath, todayStr);
    if (status !== 'missing') {
      checkedIn.push(ath);
      if (status === 'done') postCount += 1;
    } else if (leaveIds?.has(ath.id)) {
      onLeave += 1; // 請假的人不催
    } else {
      missingCheckin.push(ath);
    }

    if (doneIds.has(String(ath.id))) completedWorkout.push(ath);

    // BUG-P0-5：僅在有真實疼痛部位 (level === 'pain' 或純文字傷勢標記) 或五大紅旗硬覆寫時才計入傷病／紅旗，排除預設 level: 'normal'
    const injuryArr = Array.isArray(ath.injuryStatus) ? ath.injuryStatus : [];
    const hasPain = injuryArr.some(
      (i) =>
        (typeof i === 'string' && i.trim().length > 0) ||
        (i && typeof i === 'object' && i.level === 'pain')
    );
    const hasTight = injuryArr.some((i) => i && typeof i === 'object' && i.level === 'tight');
    const hasInjury = hasPain || Boolean(snap.phys?.orchestratedReadiness?.isHardOverride);
    if (hasInjury) injuredOrRedFlag.push(ath);
    else if (hasTight) tightList.push(ath);
  }

  return {
    todayStr,
    todayDayKey,
    total: teamSnapshots.length,
    onLeave,
    checkedIn,
    postCount,
    preOnlyCount: checkedIn.length - postCount,
    missingCheckin,
    completedWorkout,
    injuredOrRedFlag,
    tightList,
    checkinRatePct:
      teamSnapshots.length > onLeave ? Math.round((checkedIn.length / (teamSnapshots.length - onLeave)) * 100) : 0,
  };
}

/** 今天回報到哪裡。沒回報的人在下面名單用「沒回報」篩選，這裡不再列一次 */
export default function DailyAttendanceCard({ teamSnapshots = [], completedSessions = {}, trainingGroups = [], leaveIds = null, missingOnly = false, onToggleMissing, showToast }) {
  const summary = useMemo(() => buildDailyAttendanceSummary(teamSnapshots, completedSessions, undefined, leaveIds), [teamSnapshots, completedSessions, leaveIds]);
  const groupMap = useMemo(() => new Map(trainingGroups.map((g) => [g.id, g.short_name])), [trainingGroups]);
  const missing = summary.missingCheckin.length;

  const copyMissing = async () => {
    const byGroup = new Map();
    for (const a of summary.missingCheckin) {
      const name = groupMap.get(a.groupId || 'distance') || '未分組';
      byGroup.set(name, [...(byGroup.get(name) || []), a.name]);
    }
    const text = [
      `${Number(summary.todayStr.slice(5, 7))}/${Number(summary.todayStr.slice(8, 10))} 還沒回報（${missing} 人）`,
      ...[...byGroup].map(([name, names]) => `${name}：${names.join('、')}`),
      `請到這裡填：${window.location.origin}`,
    ].join('\n');
    const ok = await copyTextToClipboard(text).catch(() => false);
    showToast?.(ok === false ? '瀏覽器不讓系統複製，請按「看沒回報的」查看名單' : '已複製，可以貼到 LINE', ok === false ? 'error' : undefined);
  };

  return (
    <section data-guide="attendance" className="field-sheet flex flex-wrap items-center gap-x-6 gap-y-3 p-4">
      <div className="min-w-[12rem] flex-1">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-sm font-bold text-ink">今天回報</h2>
          <span className="text-sm tabular-nums text-muted"><strong className="text-lg text-ink">{summary.checkedIn.length}</strong> / {summary.total - summary.onLeave} 人</span>
        </div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-subtle"><div className="h-full bg-turf" style={{ width: `${summary.checkinRatePct}%` }} /></div>
        <p className="mt-2 text-xs text-muted">
          {[`練後 ${summary.postCount} 人`, summary.preOnlyCount && `只填練前 ${summary.preOnlyCount} 人`, `課表打勾 ${summary.completedWorkout.length} 人`, summary.onLeave && `請假 ${summary.onLeave} 人`, summary.injuredOrRedFlag.length && `會痛 ${summary.injuredOrRedFlag.length} 人`, summary.tightList.length && `緊繃 ${summary.tightList.length} 人`].filter(Boolean).join('　')}
        </p>
      </div>
      {missing > 0 && (
        <div className="flex w-full gap-2 sm:w-auto">
          <button type="button" aria-pressed={missingOnly} onClick={onToggleMissing} className={`h-11 flex-auto whitespace-nowrap rounded-xs border px-2 sm:px-4 text-sm font-bold ${missingOnly ? 'border-ink bg-ink text-white' : 'border-line bg-surface text-ink hover:border-ink'}`}>看沒回報的 {missing} 人</button>
          <button type="button" onClick={copyMissing} className="inline-flex h-11 flex-auto items-center justify-center gap-1.5 whitespace-nowrap rounded-xs border border-line bg-surface px-2 sm:px-4 text-sm font-bold text-ink hover:border-ink">複製名單</button>
        </div>
      )}
    </section>
  );
}
