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
  const leaveNames = [];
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
      leaveNames.push(ath.name);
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
    leaveNames,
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

const LEAVE_NAMES = 3; // 起始值
const NAMES_SHOWN = 6; // 起始值：再多就看下面的名單

/** 每一組回報了幾個人。請假的不算在應回報裡 */
export function groupProgress(summary, groups = []) {
  const count = (list, id) => list.filter((a) => (a.groupId || 'distance') === id).length;
  return groups
    .map((g) => ({ id: g.id, name: g.short_name || g.name, done: count(summary.checkedIn, g.id), missing: count(summary.missingCheckin, g.id) }))
    .filter((g) => g.done + g.missing > 0);
}

/** 今天回報到哪裡：這一頁唯一的深色大塊。還差幾人、哪一組差最多、提醒，都在這裡。note 是沒有人要留意時的那句話 */
export default function DailyAttendanceCard({ teamSnapshots = [], completedSessions = {}, trainingGroups = [], leaveIds = null, today = todayTaipei(), note = '', missingOnly = false, onToggleMissing, showToast }) {
  const summary = useMemo(() => buildDailyAttendanceSummary(teamSnapshots, completedSessions, today, leaveIds), [teamSnapshots, completedSessions, today, leaveIds]);
  const groupMap = useMemo(() => new Map(trainingGroups.map((g) => [g.id, g.short_name])), [trainingGroups]);
  const progress = useMemo(() => groupProgress(summary, trainingGroups), [summary, trainingGroups]);
  const [reminding, setReminding] = useState(false);
  const missing = summary.missingCheckin.length;
  const groupNameOf = (a) => groupMap.get(a.groupId || 'distance') || '未分組';
  const dateText = `${Number(today.slice(5, 7))}/${Number(today.slice(8, 10))}`;

  const copyMissing = async () => {
    const byGroup = new Map();
    for (const a of summary.missingCheckin) byGroup.set(groupNameOf(a), [...(byGroup.get(groupNameOf(a)) || []), a.name]);
    const text = [
      `${dateText} 還沒回報（${missing} 人）`,
      ...[...byGroup].map(([name, names]) => `${name}：${names.join('、')}`),
      `請到這裡填：${window.location.origin}`,
    ].join('\n');
    const ok = await copyTextToClipboard(text).catch(() => false);
    showToast?.(ok === false ? '瀏覽器不讓系統複製，請按「看沒回報的」查看名單' : '已複製，可以貼到 LINE', ok === false ? 'error' : undefined);
  };

  const details = [summary.onLeave && `請假：${summary.leaveNames.slice(0, LEAVE_NAMES).join('、')}${summary.onLeave > LEAVE_NAMES ? `等 ${summary.onLeave} 人` : ''}`, summary.preOnlyCount && `${summary.preOnlyCount} 人只填練前`].filter(Boolean);

  return (
    <section data-block="attendance" data-guide="attendance" className="hero-block flex flex-col justify-between gap-4 p-4 sm:p-5">
      <div className="flex flex-wrap items-center gap-x-8 gap-y-4">
        <div className="flex min-w-[17rem] flex-1 items-center gap-4 sm:gap-5">
          <AttendanceRing post={summary.postCount} pre={summary.preOnlyCount} missing={missing} />
          <div className="min-w-0 flex-1">
            <p className="whitespace-nowrap text-sm text-muted tabular-nums">今天 {dateText}（{'日一二三四五六'[new Date(`${today}T00:00:00Z`).getUTCDay()]}）</p>
            <h2 className="mt-1 text-[1.375rem] font-black leading-tight text-ink">
              {missing > 0 ? <><span className="inline-block">還有 {missing} 人</span><span className="inline-block">沒回報</span></> : summary.checkedIn.length ? '今天要回報的人都填了' : '今天沒有人要回報'}
            </h2>
            {details.length > 0 && <p className="mt-1 flex flex-wrap gap-x-3 text-sm text-muted">{details.map((d) => <span key={d} className="min-w-0">{d}</span>)}</p>}
          </div>
        </div>
        {progress.length > 1 && (
          <ul aria-label="各組回報" className="grid min-w-[14rem] flex-1 basis-full gap-1.5 text-sm hero-groups">
            {progress.map((g) => (
              <li key={g.id} className="grid grid-cols-[4rem_minmax(0,1fr)_3rem] items-center gap-2 text-ink">
                <span className="truncate">{g.name}</span>
                <span aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-[rgb(var(--hero-off))]"><span className="block h-full rounded-full bg-[rgb(var(--hero-accent))]" style={{ width: `${(g.done / (g.done + g.missing)) * 100}%` }} /></span>
                <span className="text-right text-muted tabular-nums">{g.done}/{g.done + g.missing}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
      {missing > 0 && missing <= NAMES_SHOWN && <p className="text-base leading-relaxed text-ink">{summary.missingCheckin.map((a, i) => <span key={a.id} className="inline-block">{a.name}{i < missing - 1 ? '、' : ''}</span>)}</p>}
      {note && <p className="text-sm leading-relaxed text-muted">{note}</p>}
      {missing > 0 && (
        <div className="flex gap-2">
          <button type="button" onClick={() => setReminding(true)} className="h-12 flex-1 whitespace-nowrap rounded-xs bg-track px-2 text-base font-bold text-white">提醒 {missing} 人</button>
          <button type="button" aria-pressed={missingOnly} onClick={onToggleMissing} className={`h-12 flex-1 whitespace-nowrap rounded-xs px-2 text-base font-bold tint-strong ${missingOnly ? 'underline underline-offset-4' : ''}`}>{missingOnly ? '看全部的人' : '看沒回報的'}</button>
        </div>
      )}
      {reminding && <RemindDialog people={summary.missingCheckin} groupNameOf={groupNameOf} onCopy={copyMissing} onClose={() => setReminding(false)} showToast={showToast} />}
    </section>
  );
}
