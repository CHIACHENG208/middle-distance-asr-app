import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Flag, Trash2 } from 'lucide-react';
import {
  TEAM_EVENT_TYPE_MAP,
  buildMonthCalendarGrid,
  parseYearMonth,
  shiftYearMonth,
} from '../../features/calendar/calendarModel';
import { LEAVE_TYPE_OPTIONS } from '../../features/calendar/leaveModel';
import {
  cancelLeaveLog,
  createLeaveLog,
  isLeaveWaiting,
  useLeaveLogs,
} from '../../services/leaveService';
import { todayTaipei } from '../../utils/taipeiDate';
import { rangeText, weekdayText } from '../../features/coach-home/dateText';
import { confirmAction } from '../common/ConfirmDialog';

const WEEKDAYS = ['一', '二', '三', '四', '五', '六', '日'];

export default function AthleteMonthCalendarPanel({
  athlete,
  appConfig,
  defaultLeaveOpen = false,
  showToast,
}) {
  const todayIso = useMemo(() => todayTaipei(), []);
  const initYm = useMemo(() => parseYearMonth(todayIso), [todayIso]);

  const [year, setYear] = useState(initYm.year);
  const [month, setMonth] = useState(initYm.month);
  const [selectedDate, setSelectedDate] = useState(todayIso);
  const [leaveOpen, setLeaveOpen] = useState(Boolean(defaultLeaveOpen));
  const [leaveType, setLeaveType] = useState('personal');
  const [leaveStart, setLeaveStart] = useState(todayIso);
  const [leaveEnd, setLeaveEnd] = useState(todayIso);
  const [leaveReason, setLeaveReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const { leaves, reload } = useLeaveLogs({ athleteId: athlete?.id });

  const completedDates = useMemo(() => {
    const set = new Set();
    for (const log of athlete?.trainingLog || []) {
      if (log?.date) set.add(String(log.date).slice(0, 10));
    }
    return set;
  }, [athlete?.trainingLog]);

  const grid = useMemo(
    () =>
      buildMonthCalendarGrid({
        year,
        month,
        todayIso,
        competitions: appConfig?.competitions || [],
        examWeeks: appConfig?.exam_weeks || [],
        teamEvents: appConfig?.team_calendar_events || [],
        leaveLogs: leaves,
        periodSettings: appConfig?.period_settings,
        groupId: athlete?.groupId || 'all',
        athleteId: athlete?.id,
        completedDates,
      }),
    [year, month, todayIso, appConfig, leaves, athlete?.groupId, athlete?.id, completedDates]
  );

  const selectedCell = useMemo(() => {
    for (const wk of grid.weeks) {
      for (const d of wk.days) {
        if (d.dateIso === selectedDate) return d;
      }
    }
    return null;
  }, [grid, selectedDate]);

  const leaveLast = leaveEnd >= leaveStart ? leaveEnd : leaveStart;
  const leavePast = Boolean(leaveLast) && leaveLast < todayIso;
  const leaveDates = !leaveStart ? '' : leaveLast === leaveStart ? `${rangeText(leaveStart)}（${weekdayText(leaveStart)}）` : rangeText(leaveStart, leaveLast);

  const handleShift = (delta) => {
    const next = shiftYearMonth(year, month, delta);
    setYear(next.year);
    setMonth(next.month);
  };

  const handleSelectDate = (dateIso) => {
    setSelectedDate(dateIso);
    // 月曆頭尾會露出上、下個月的日子，點了就翻到那個月，才不會把 11/30 當成 12/30
    const ym = parseYearMonth(dateIso);
    setYear(ym.year);
    setMonth(ym.month);
    setLeaveStart(dateIso);
    setLeaveEnd(dateIso);
  };

  const handleSubmitLeave = async (e) => {
    e.preventDefault();
    if (!athlete?.id || submitting) return;
    if (leavePast) {
      const sure = await confirmAction({ title: `${leaveDates}已經過了，要補請假嗎？`, detail: '如果是選錯日期，按取消回去改。', confirmLabel: '補請假', danger: false });
      if (!sure) return;
    }
    setSubmitting(true);
    try {
      const { synced, errorMessage } = await createLeaveLog({
        athleteId: athlete.id,
        leaveType,
        startDate: leaveStart,
        endDate: leaveEnd >= leaveStart ? leaveEnd : leaveStart,
        reason: leaveReason.trim(),
        createdBy: 'athlete',
        status: 'pending',
      });
      await reload();
      setLeaveReason('');
      setLeaveOpen(false);
      showToast?.(
        synced
          ? '送出了，等教練確認'
          : errorMessage || '還沒上傳。先存在手機，連上網路會自動傳',
        synced ? 'info' : 'error'
      );
    } catch (err) {
      showToast?.(err?.message || '沒有送出去，再試一次', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancel = async (id) => {
    const ok = await confirmAction({
      title: '要取消這次請假嗎？',
      confirmLabel: '取消請假',
    });
    if (!ok) return;
    const saved = await cancelLeaveLog(id).catch(() => false);
    await reload();
    showToast?.(saved ? '請假取消了' : '沒有取消成功，連上網路再按一次', saved ? undefined : 'error');
  };

  const activeLeaves = useMemo(
    () => leaves.filter((l) => l.status !== 'cancelled'),
    [leaves]
  );

  return (
    <div className="space-y-4 text-sm">
      {/* 月份切換與我要請假按鈕 */}
      <div data-guide="month" className="field-sheet p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => handleShift(-1)}
              aria-label="上個月"
              className="inline-flex h-11 w-11 items-center justify-center rounded-xs border border-line bg-paper text-ink"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="text-base font-black text-ink">
              {year} 年 {month} 月
            </span>
            <button
              type="button"
              onClick={() => handleShift(1)}
              aria-label="下個月"
              className="inline-flex h-11 w-11 items-center justify-center rounded-xs border border-line bg-paper text-ink"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <button data-guide="leave"
            type="button"
            onClick={() => setLeaveOpen((v) => !v)}
            className="inline-flex h-11 items-center gap-1.5 rounded-xs bg-track px-4 font-bold text-white hover:bg-track-dark"
          >
            {leaveOpen ? '收起來' : '我要請假'}
          </button>
        </div>

        {/* 請假單 */}
        {leaveOpen && (
          <form
            onSubmit={handleSubmitLeave}
            className="space-y-2.5 border-t border-line pt-3"
          >
            <label className="block font-bold text-muted">
              假別
              <select
                value={leaveType}
                onChange={(e) => setLeaveType(e.target.value)}
                className="mt-1 h-11 w-full rounded-xs border border-line bg-surface px-2 font-bold text-ink"
              >
                {LEAVE_TYPE_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label className="block font-bold text-muted">
                開始日
                <input
                  type="date"
                  value={leaveStart}
                  onChange={(e) => {
                    setLeaveStart(e.target.value);
                    if (leaveEnd < e.target.value) setLeaveEnd(e.target.value);
                  }}
                  className="mt-1 h-11 w-full rounded-xs border border-line bg-surface px-2 font-mono font-bold text-ink"
                />
              </label>
              <label className="block font-bold text-muted">
                結束日
                <input
                  type="date"
                  min={leaveStart}
                  value={leaveEnd}
                  onChange={(e) => setLeaveEnd(e.target.value)}
                  className="mt-1 h-11 w-full rounded-xs border border-line bg-surface px-2 font-mono font-bold text-ink"
                />
              </label>
            </div>
            <label className="block font-bold text-muted">
              原因（可以不寫）
              <input
                type="text"
                value={leaveReason}
                onChange={(e) => setLeaveReason(e.target.value)}
                placeholder="例：班級比賽、感冒"
                className="mt-1 h-11 w-full rounded-xs border border-line bg-surface px-2 font-normal text-ink"
              />
            </label>
            {leavePast && <p role="status" className="font-bold text-track">{leaveDates}已經過了，看一下是不是選錯月份</p>}
            <button
              type="submit"
              disabled={submitting || !leaveStart}
              className="min-h-11 w-full rounded-xs bg-track font-bold text-white disabled:opacity-50"
            >
              {submitting ? '送出中…' : `送出 ${leaveDates}的請假`}
            </button>
          </form>
        )}

        {/* 7 欄月曆 */}
        <div>
          <div className="grid grid-cols-7 border-b border-line pb-1 text-center text-xs font-bold text-muted">
            {WEEKDAYS.map((w) => (
              <div key={w}>{w}</div>
            ))}
          </div>
          <div className="mt-1 space-y-1">
            {grid.weeks.map((wk) => (
              <div key={wk.weekStart} className="grid grid-cols-7 gap-1">
                {wk.days.map((d) => {
                  const isSel = d.dateIso === selectedDate;
                  const hasMeet = d.meets.length > 0;
                  const hasLeave = d.leaves.length > 0;
                  const hasStopOrExam = d.isStopPractice || d.exams.length > 0;
                  return (
                    <button
                      key={d.dateIso}
                      type="button"
                      onClick={() => handleSelectDate(d.dateIso)}
                      aria-pressed={isSel} className={`flex min-h-[54px] flex-col items-center justify-between rounded-xs border p-1 transition ${
                        isSel
                          ? 'border-track bg-track-tint text-ink ring-1 ring-track'
                          : d.inCurrentMonth
                            ? 'border-line bg-surface text-ink'
                            : 'border-line/50 bg-paper/60 text-muted'
                      }`}
                    >
                      <span
                        className={`inline-flex h-5 min-w-5 items-center justify-center rounded-xs px-1 text-sm font-bold ${
                          d.isToday ? 'bg-track text-white' : ''
                        }`}
                      >
                        {d.dayOfMonth}
                      </span>
                      <div className="flex flex-wrap items-center justify-center gap-0.5">
                        {hasMeet && (
                          <span className="pt-race rounded-xs bg-track px-1 text-xs font-bold text-white">
                            賽
                          </span>
                        )}
                        {hasLeave && (
                          <span className="rounded-xs bg-sand-tint px-1 text-xs font-bold text-sand">
                            假
                          </span>
                        )}
                        {!hasMeet && !hasLeave && hasStopOrExam && (
                          <span className={`${d.isStopPractice ? 'pt-slash' : 'pt-line'} rounded-xs bg-subtle px-1 text-xs font-bold text-muted`}>
                            {d.isStopPractice ? '停' : '考'}
                          </span>
                        )}
                        {!hasMeet && !hasLeave && d.isCompleted && (
                          <span className="inline-block h-1.5 w-1.5 rounded-full bg-turf" />
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 選取日行程明細 */}
      {selectedCell && (
        <div data-guide="picked" className="field-sheet p-4 space-y-2">
          <h2 className="text-base font-black text-ink">{`${Number(selectedCell.dateIso.slice(5, 7))}/${Number(selectedCell.dateIso.slice(8))}`}</h2>
          {selectedCell.meets.length === 0 &&
            selectedCell.exams.length === 0 &&
            selectedCell.events.length === 0 &&
            selectedCell.leaves.length === 0 && (
              <div className="text-muted">
                {selectedCell.isCompleted ? '這天填過回報了' : '照平常練習'}
              </div>
            )}
          {selectedCell.meets.map((m) => (
            <div
              key={m.id || m.name}
              className="flex items-center gap-1.5 rounded-xs bg-track-tint px-2.5 py-1.5 font-bold text-track"
            >
              <Flag className="h-3.5 w-3.5 shrink-0" />
              <span>
                {m.name}
                {m.location ? `（${m.location}）` : ''}
              </span>
            </div>
          ))}
          {selectedCell.exams.map((ex) => (
            <div
              key={`${ex.start}-${ex.label}`}
              className="rounded-xs bg-sand-tint px-2.5 py-1.5 font-bold text-sand"
            >
              {ex.label}，課表會減量
            </div>
          ))}
          {selectedCell.events.map((ev) => (
            <div
              key={ev.id}
              className="rounded-xs border border-line bg-paper px-2.5 py-1.5 font-bold text-ink"
            >
              [{TEAM_EVENT_TYPE_MAP[ev.type]?.short || '隊務'}] {ev.title}
              {ev.note ? ` · ${ev.note}` : ''}
            </div>
          ))}
          {selectedCell.leaves.map((lv) => (
            <div
              key={lv.id}
              className="flex items-center justify-between rounded-xs border border-sand/45 bg-sand-tint px-2.5 py-1.5"
            >
              <span className="font-bold text-sand">
                {isLeaveWaiting(lv) ? '請假，還沒上傳' : lv.status === 'pending' ? '請假，等教練確認' : '請假'}：{lv.meta.label}
                {lv.reason ? `（${lv.reason}）` : ''}
              </span>
              <button
                type="button"
                onClick={() => handleCancel(lv.id)}
                className="link-text inline-flex h-11 shrink-0 items-center gap-1 px-2 font-bold text-muted hover:text-track"
              >
                <Trash2 className="h-3.5 w-3.5" />
                取消
              </button>
            </div>
          ))}
        </div>
      )}

      {/* 我的近期請假紀錄 */}
      {activeLeaves.length > 0 && (
        <div data-guide="myleave" className="field-sheet p-4 space-y-2">
          <h2 className="text-base font-black text-ink">我的請假</h2>
          <div className="divide-y divide-line">
            {activeLeaves.slice(0, 6).map((lv) => (
              <div key={lv.id} className="flex items-center justify-between py-2">
                <div>
                  <span className="font-bold text-ink">
                    {LEAVE_TYPE_OPTIONS.find((o) => o.id === lv.leaveType)?.label || lv.leaveType}
                  </span>
                  <span className="ml-2 font-mono text-muted">
                    {lv.startDate === lv.endDate ? lv.startDate : `${lv.startDate} 到 ${lv.endDate}`}
                  </span>
                  {(lv.reason || lv.status === 'pending' || isLeaveWaiting(lv)) && <div className="text-muted">{[isLeaveWaiting(lv) ? '還沒上傳，教練還看不到' : lv.status === 'pending' ? '等教練確認' : '', lv.reason].filter(Boolean).join('　')}</div>}
                </div>
                <button
                  type="button"
                  onClick={() => handleCancel(lv.id)}
                  className="h-11 shrink-0 rounded-xs border border-line bg-surface px-4 font-bold text-ink hover:border-ink"
                >
                  取消
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
