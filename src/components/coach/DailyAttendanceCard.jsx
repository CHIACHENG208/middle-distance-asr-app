import { useMemo, useState } from 'react';
import AttendanceRing from './AttendanceRing';
import RemindDialog from './RemindDialog';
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

const NAMES_SHOWN = 6;

/** 今天回報到哪裡：這一頁唯一的深色大塊。人數、還差誰、提醒，都在這裡 */
export default function DailyAttendanceCard({ teamSnapshots = [], completedSessions = {}, trainingGroups = [], leaveIds = null, scopeName = '', missingOnly = false, onToggleMissing, showToast }) {
  const summary = useMemo(() => buildDailyAttendanceSummary(teamSnapshots, completedSessions, undefined, leaveIds), [teamSnapshots, completedSessions, leaveIds]);
  const groupMap = useMemo(() => new Map(trainingGroups.map((g) => [g.id, g.short_name])), [trainingGroups]);
  const [reminding, setReminding] = useState(false);
  const missing = summary.missingCheckin.length;
  const groupNameOf = (a) => groupMap.get(a.groupId || 'distance') || '未分組';

  const copyMissing = async () => {
    const byGroup = new Map();
    for (const a of summary.missingCheckin) byGroup.set(groupNameOf(a), [...(byGroup.get(groupNameOf(a)) || []), a.name]);
    const text = [
      `${Number(summary.todayStr.slice(5, 7))}/${Number(summary.todayStr.slice(8, 10))} 還沒回報（${missing} 人）`,
      ...[...byGroup].map(([name, names]) => `${name}：${names.join('、')}`),
      `請到這裡填：${window.location.origin}`,
    ].join('\n');
    const ok = await copyTextToClipboard(text).catch(() => false);
    showToast?.(ok === false ? '瀏覽器不讓系統複製，請按「看沒回報的」查看名單' : '已複製，可以貼到 LINE', ok === false ? 'error' : undefined);
  };

  const shown = summary.missingCheckin.slice(0, NAMES_SHOWN);
  const details = [`練後 ${summary.postCount} 人`, summary.preOnlyCount && `只填練前 ${summary.preOnlyCount} 人`, `課表打勾 ${summary.completedWorkout.length} 人`, summary.onLeave && `請假 ${summary.onLeave} 人`, summary.injuredOrRedFlag.length && `會痛 ${summary.injuredOrRedFlag.length} 人`, summary.tightList.length && `緊繃 ${summary.tightList.length} 人`].filter(Boolean);

  return (
    <section data-guide="attendance" className="hero-block p-4 sm:p-5">
      <div className="flex items-center gap-4 sm:gap-5">
        <AttendanceRing post={summary.postCount} pre={summary.preOnlyCount} missing={missing} />
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-black leading-snug text-ink">{scopeName}已回報 {summary.checkedIn.length} 人</h2>
          <p className="mt-1.5 flex flex-wrap gap-x-3 text-sm leading-relaxed text-muted">{details.map((d) => <span key={d} className="whitespace-nowrap">{d}</span>)}</p>
        </div>
      </div>
      <p className="mt-3 text-base leading-relaxed text-ink">
        {missing > 0 ? (
          <>
            <span className="mr-2 text-sm text-muted">還沒回報</span>
            {shown.map((a, i) => <span key={a.id} className="inline-block">{a.name}{i < shown.length - 1 ? '、' : ''}</span>)}
            {missing > NAMES_SHOWN ? ` 等 ${missing} 人` : ''}
          </>
        ) : summary.checkedIn.length ? '今天要回報的人都填了' : '今天沒有人要回報'}
      </p>
      {missing > 0 && (
        <div className="mt-3 flex gap-2">
          <button type="button" onClick={() => setReminding(true)} className="h-12 flex-1 whitespace-nowrap rounded-xs bg-track px-2 text-base font-bold text-white">提醒 {missing} 人</button>
          <button type="button" aria-pressed={missingOnly} onClick={onToggleMissing} className={`h-12 flex-1 whitespace-nowrap rounded-xs px-2 text-base font-bold tint-strong ${missingOnly ? 'underline underline-offset-4' : ''}`}>{missingOnly ? '看全部的人' : '看沒回報的'}</button>
        </div>
      )}
      {reminding && <RemindDialog people={summary.missingCheckin} groupNameOf={groupNameOf} onCopy={copyMissing} onClose={() => setReminding(false)} showToast={showToast} />}
    </section>
  );
}
