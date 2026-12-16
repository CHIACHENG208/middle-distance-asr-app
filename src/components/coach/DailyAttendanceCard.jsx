import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Copy,
  ShieldAlert,
} from 'lucide-react';
import { getWeekStartMonday } from '../../utils/weeklySheetsEngine';
import { todayTaipei } from '../../utils/taipeiDate';
import { hasCheckedInToday } from '../../pages/coach/today/rosterModel';

const DAY_KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

/**
 * 計算全隊今日回報、完訓點名與帶傷名單摘要 (純函式便於測試)
 */
export function buildDailyAttendanceSummary(
  teamSnapshots = [],
  completedSessions = {},
  todayStr = todayTaipei()
) {
  const todayDayKey = DAY_KEYS[new Date(`${todayStr}T12:00:00`).getDay()] || 'mon';
  const curWeek = getWeekStartMonday(todayStr);

  const checkedIn = [];
  const missingCheckin = [];
  const completedWorkout = [];
  const injuredOrRedFlag = [];
  const tightList = [];

  for (const snap of teamSnapshots) {
    const ath = snap.athlete;
    const logs = Array.isArray(ath.trainingLog) ? ath.trainingLog : [];
    // 手錶自動同步的紀錄不算回報，與名單表的「今日回報」同一定義
    const hasTodayLog = hasCheckedInToday(ath, todayStr);
    if (hasTodayLog) {
      checkedIn.push(ath);
    } else {
      missingCheckin.push(ath);
    }

    const prefix = `${ath.id}:${curWeek}:${todayDayKey}:`;
    const hasCompletedToday = Object.entries(completedSessions || {}).some(([k, v]) => {
      if (!k.startsWith(prefix)) return false;
      return typeof v === 'object' ? Boolean(v?.completed) : Boolean(v);
    });
    if (hasCompletedToday) completedWorkout.push(ath);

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
    checkedIn,
    missingCheckin,
    completedWorkout,
    injuredOrRedFlag,
    tightList,
    checkinRatePct:
      teamSnapshots.length > 0 ? Math.round((checkedIn.length / teamSnapshots.length) * 100) : 0,
  };
}

/**
 * 今日回報與完訓點名板（一鍵複製未回報名單貼 LINE 催交）(P0-2 + P1-2)
 */
export default function DailyAttendanceCard({
  teamSnapshots = [],
  completedSessions = {},
  trainingGroups = [],
  onSelectAthlete,
  showToast,
}) {
  const [expanded, setExpanded] = useState(false);

  const summary = useMemo(
    () => buildDailyAttendanceSummary(teamSnapshots, completedSessions),
    [teamSnapshots, completedSessions]
  );

  const groupMap = useMemo(
    () => new Map(trainingGroups.map((g) => [g.id, g.short_name])),
    [trainingGroups]
  );

  const copyMissingListForLine = async () => {
    if (summary.missingCheckin.length === 0) {
      showToast?.('今日全隊皆已完成回報！');
      return;
    }
    const grouped = new Map();
    for (const ath of summary.missingCheckin) {
      const gName = groupMap.get(ath.groupId || 'distance') || '未分組';
      const arr = grouped.get(gName) || [];
      arr.push(`${ath.name}${ath.classSeat ? `(${ath.classSeat})` : ''}`);
      grouped.set(gName, arr);
    }
    const lines = [
      `【明德田徑 ${summary.todayStr} 訓練日誌未回報提醒】`,
      `目前進度：${summary.checkedIn.length}/${summary.total} 人已回報（${summary.checkinRatePct}%）`,
      '',
      ...Array.from(grouped.entries()).map(([gName, names]) => `▸ ${gName}（${names.length}人）：${names.join('、')}`),
      '',
      `請至 ${typeof window !== 'undefined' ? window.location.origin : ''} 完成今日回報！`,
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      showToast?.(`已複製 ${summary.missingCheckin.length} 人未回報名單，可直接貼入 LINE 群組`);
    } catch {
      showToast?.('瀏覽器未授權剪貼簿，請手動展開名單檢視', 'error');
    }
  };

  return (
    <section className="field-sheet p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <ClipboardCheck className="w-4 h-4 text-track" />
          <h2 className="text-sm font-bold text-ink">
            今日回報與完訓點名板（{summary.todayStr}）
          </h2>
          <span className="px-2 py-0.5 rounded-xs bg-paper text-ink border border-line text-xs font-mono font-bold num-precision">
            日誌回報 {summary.checkedIn.length}/{summary.total} ({summary.checkinRatePct}%)
          </span>
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-xs bg-turf-tint text-turf border border-turf/30 text-xs font-mono font-bold num-precision">
            <CheckCircle2 className="w-3 h-3" />
            課表完訓 {summary.completedWorkout.length} 人
          </span>
          {summary.injuredOrRedFlag.length > 0 && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-xs bg-track-tint text-track border border-track/40 text-xs font-mono font-bold num-precision">
              <ShieldAlert className="w-3 h-3" />
              傷病／紅旗 {summary.injuredOrRedFlag.length} 人
            </span>
          )}
          {summary.tightList.length > 0 && (
            <span className="px-2 py-0.5 rounded-xs bg-sand-tint text-sand border border-sand/30 text-xs font-mono font-bold num-precision">
              緊繃觀察 {summary.tightList.length} 人
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={copyMissingListForLine}
            className="inline-flex items-center gap-1.5 px-3 h-8 rounded-xs bg-turf hover:bg-turf/90 text-white text-xs font-bold transition"
          >
            <Copy className="w-3.5 h-3.5" />
            複製未回報名單 ({summary.missingCheckin.length})
          </button>
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="inline-flex items-center gap-1 px-2.5 h-8 rounded-xs border border-line bg-paper hover:bg-subtle text-ink text-xs font-bold transition"
          >
            {expanded ? '收合名單' : '展開明細'}
            {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* 進度條 */}
      <div className="h-1.5 rounded-xs bg-subtle overflow-hidden">
        <div
          className="h-full bg-track transition-all"
          style={{ width: `${summary.checkinRatePct}%` }}
        />
      </div>

      {expanded && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1 text-xs">
          <div className="p-3 rounded-xs bg-sand-tint/60 border border-sand/30 space-y-1.5">
            <div className="font-bold text-sand">
              尚未回報今日訓練（{summary.missingCheckin.length} 人）
            </div>
            <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto">
              {summary.missingCheckin.map((ath) => (
                <button
                  key={ath.id}
                  type="button"
                  onClick={() => onSelectAthlete?.(ath.id)}
                  className="px-2 py-0.5 rounded-xs bg-surface border border-line text-ink font-medium hover:border-track"
                >
                  {ath.classSeat ? `${ath.classSeat} ` : ''}
                  {ath.name}
                </button>
              ))}
            </div>
          </div>

          <div className="p-3 rounded-xs bg-turf-tint/60 border border-turf/30 space-y-1.5">
            <div className="font-bold text-turf">
              已完成今日回報（{summary.checkedIn.length} 人）· 課表完訓（{summary.completedWorkout.length} 人）
            </div>
            <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto">
              {summary.checkedIn.length === 0 ? (
                <span className="text-muted">今日尚無選手送出訓練回報。</span>
              ) : (
                summary.checkedIn.map((ath) => (
                  <button
                    key={ath.id}
                    type="button"
                    onClick={() => onSelectAthlete?.(ath.id)}
                    className="px-2 py-0.5 rounded-xs bg-surface border border-turf/30 text-turf font-medium hover:border-ink"
                  >
                    {ath.name}
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
