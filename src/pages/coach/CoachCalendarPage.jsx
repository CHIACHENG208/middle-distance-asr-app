import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, ChevronLeft, ChevronRight, Flag, Trash2 } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import CalendarScopeBar from '../../features/calendar/CalendarScopeBar';
import { buildDayPlans } from '../../features/calendar/dayPlans';
import { buildSeasonMacrocycle } from '../../engine/seasonEngine';
import { normalizePeriodSettings } from '../../engine/core/periodization/periodSettings';
import {
  BLOCK_GROUP_OPTIONS,
  filterCompetitionsForScope,
  resolveCustomBlockForWeek,
} from '../../features/periodization/customPeriodBlocks';
import PeriodBlockManagerModal from '../../features/periodization/PeriodBlockManagerModal';
import {
  TEAM_EVENT_TYPE_MAP,
  TEAM_EVENT_TYPE_OPTIONS,
  buildMonthCalendarGrid,
  formatYearMonth,
  parseYearMonth,
  shiftYearMonth,
} from '../../features/calendar/calendarModel';
import { buildSeasonIcs, downloadIcsFile } from '../../features/calendar/icsExporter';
import { rangeText } from '../../features/coach-home/dateText';
import { LEAVE_TYPE_OPTIONS } from '../../features/calendar/leaveModel';
import {
  cancelLeaveLog,
  createLeaveLog,
  updateLeaveStatus,
  useLeaveLogs,
} from '../../services/leaveService';
import { phasePattern } from '../../theme/patterns';
import { getMondayDateKey, todayTaipei } from '../../utils/taipeiDate';

const WEEKDAY_HEADERS = ['週一', '週二', '週三', '週四', '週五', '週六', '週日'];

const PHASE_BADGE_TONE = {
  turf: 'border-turf/45 bg-turf-tint text-turf',
  sand: 'border-sand/45 bg-sand-tint text-sand',
  track: 'border-track/45 bg-track-tint text-track',
};

const LEAVES_IN_CELL = 2; // 起始值，再多點那一天看

const INPUT_CLS =
  'mt-1 h-11 w-full rounded-xs border border-line bg-surface px-3 text-sm font-medium text-ink';

export default function CoachCalendarPage() {
  const {
    athletes,
    weeklySheets,
    weeklyAssignments,
    workouts,
    trainingGroups,
    appConfig,
    updateAppConfig,
    setActiveWeekStart,
    showToast,
  } = useApp();
  const navigate = useNavigate();

  const todayIso = useMemo(() => todayTaipei(), []);
  // 從首頁點某一天進來會帶日期
  const [params] = useSearchParams();
  const [startIso] = useState(() => (/^\d{4}-\d{2}-\d{2}$/.test(params.get('date') || '') ? params.get('date') : todayIso));
  const initialYm = useMemo(() => parseYearMonth(startIso), [startIso]);

  const [viewMode, setViewMode] = useState('month'); // 'month' | 'gantt'
  const [year, setYear] = useState(initialYm.year);
  const [month, setMonth] = useState(initialYm.month);
  const [groupId, setGroupId] = useState('all');
  const [selectedDate, setSelectedDate] = useState(startIso);
  const [blocksModalOpen, setBlocksModalOpen] = useState(false);
  const [actionTab, setActionTab] = useState(params.get('add') === 'leave' ? 'leave' : 'event'); // 'event' | 'meet' | 'leave'

  // 個別選手選取工作列（支援多選或單人檢視，直接連動週期、目標賽事、事務與批次請假）
  const [selectedAthleteIds, setSelectedAthleteIds] = useState([]);

  // 新增行程／停練／段考／個別事務表單
  const [evCategory, setEvCategory] = useState('stop_practice');
  const [evTitle, setEvTitle] = useState('');
  const [evEndDate, setEvEndDate] = useState(startIso);
  const [evNote, setEvNote] = useState('');

  // 新增賽事表單
  const [meetName, setMeetName] = useState('');
  const [meetPriority, setMeetPriority] = useState('A');
  const [meetLocation, setMeetLocation] = useState('');

  // 教練登記選手請假表單
  const [leaveAthleteId, setLeaveAthleteId] = useState('');
  const [leaveType, setLeaveType] = useState('official');
  const [leaveEndDate, setLeaveEndDate] = useState(startIso);
  const [leaveReason, setLeaveReason] = useState('');

  const { leaves: leaveLogs, reload: reloadLeaves } = useLeaveLogs();

  const competitions = useMemo(() => appConfig?.competitions || [], [appConfig?.competitions]);
  const examWeeks = useMemo(() => appConfig?.exam_weeks || [], [appConfig?.exam_weeks]);
  const teamEvents = useMemo(() => appConfig?.team_calendar_events || [], [appConfig?.team_calendar_events]);
  const periodSettings = useMemo(
    () => normalizePeriodSettings(appConfig?.period_settings),
    [appConfig?.period_settings]
  );

  const athleteMap = useMemo(
    () => new Map((athletes || []).map((a) => [String(a.id), a])),
    [athletes]
  );

  const scopedCompetitions = useMemo(
    () =>
      filterCompetitionsForScope(competitions, {
        groupId,
        athleteIds: selectedAthleteIds,
      }),
    [competitions, groupId, selectedAthleteIds]
  );

  const grid = useMemo(
    () =>
      buildMonthCalendarGrid({
        year,
        month,
        todayIso,
        competitions,
        examWeeks,
        teamEvents,
        weeklySheets,
        leaveLogs,
        periodSettings,
        groupId,
        athleteIds: selectedAthleteIds,
      }),
    [
      year,
      month,
      todayIso,
      competitions,
      examWeeks,
      teamEvents,
      weeklySheets,
      leaveLogs,
      periodSettings,
      groupId,
      selectedAthleteIds,
    ]
  );

  const dayPlans = useMemo(
    () => buildDayPlans({ sheets: weeklySheets || [], assignments: weeklyAssignments || [], athletes: athletes || [], groups: trainingGroups, workouts, weekStarts: grid.weeks.map((w) => w.weekStart), groupId, athleteIds: selectedAthleteIds }),
    [weeklySheets, weeklyAssignments, athletes, trainingGroups, workouts, grid, groupId, selectedAthleteIds]
  );

  const customResolver = useMemo(
    () =>
      periodSettings.phaseMode === 'custom'
        ? (wkIso) =>
            resolveCustomBlockForWeek(wkIso, periodSettings.customBlocks, {
              groupId,
              athleteIds: selectedAthleteIds,
            })
        : null,
    [periodSettings, groupId, selectedAthleteIds]
  );

  const ganttMacro = useMemo(
    () =>
      buildSeasonMacrocycle(todayIso, scopedCompetitions, 32, {
        leadBackWeeks: 4,
        resolveCustomBlock: customResolver,
      }),
    [todayIso, scopedCompetitions, customResolver]
  );

  const selectedCell = useMemo(() => {
    for (const wk of grid.weeks) {
      for (const d of wk.days) {
        if (d.dateIso === selectedDate) return { ...d, weekRow: wk };
      }
    }
    return grid.weeks[0]?.days[0] ? { ...grid.weeks[0].days[0], weekRow: grid.weeks[0] } : null;
  }, [grid, selectedDate]);

  const selectedDayIndex = selectedCell ? selectedCell.weekRow.days.findIndex((d) => d.dateIso === selectedCell.dateIso) : -1;
  const selectedPlans = selectedCell ? (dayPlans.get(selectedCell.weekRow.weekStart) || []).filter((x) => x.titles[selectedDayIndex]) : [];

  const scopeBadgeText = useMemo(() => {
    if (selectedAthleteIds.length > 0) {
      const names = selectedAthleteIds
        .slice(0, 3)
        .map((id) => athleteMap.get(id)?.name || '選手');
      return `已選 ${selectedAthleteIds.length} 人：${names.join('、')}${
        selectedAthleteIds.length > 3 ? '…' : ''
      }`;
    }
    return BLOCK_GROUP_OPTIONS.find((g) => g.id === groupId)?.label || '全隊';
  }, [selectedAthleteIds, athleteMap, groupId]);

  const formatTargetScopeTag = (item) => {
    const ids = Array.isArray(item?.athleteIds) ? item.athleteIds : [];
    if (ids.length > 0) {
      const names = ids.slice(0, 2).map((id) => athleteMap.get(String(id))?.name || '選手');
      return `限 ${ids.length} 人（${names.join('、')}${ids.length > 2 ? '…' : ''}）`;
    }
    if (item?.groupId && item.groupId !== 'all') {
      return BLOCK_GROUP_OPTIONS.find((g) => g.id === item.groupId)?.label || item.groupId;
    }
    return '';
  };

  const handleSelectDay = (dateIso) => {
    setSelectedDate(dateIso);
    setEvEndDate(dateIso);
    setLeaveEndDate(dateIso);
  };

  const handleShiftMonth = (delta) => {
    const next = shiftYearMonth(year, month, delta);
    setYear(next.year);
    setMonth(next.month);
  };

  const handleJumpToday = () => {
    const ym = parseYearMonth(todayIso);
    setYear(ym.year);
    setMonth(ym.month);
    handleSelectDay(todayIso);
  };

  const handleOpenWeeklyPlanner = (weekStartIso) => {
    setActiveWeekStart(getMondayDateKey(weekStartIso));
    navigate('/coach/weekly');
  };

  const handleExportIcs = () => {
    const ics = buildSeasonIcs({
      calendarName: appConfig?.site_brand?.title || '明德田徑賽季行事曆',
      competitions: scopedCompetitions,
      examWeeks,
      teamEvents,
      stampIso: todayIso,
    });
    downloadIcsFile(ics, `mdjh-season-${formatYearMonth(year, month)}.ics`);
    showToast?.('已匯出，用手機打開檔案就會加進行事曆');
  };

  const handleAddEventOrExam = async (e) => {
    e.preventDefault();
    const start = selectedDate;
    const end = evEndDate >= start ? evEndDate : start;
    if (evCategory === 'exam_week') {
      const label = evTitle.trim() || '段考週';
      const nextExams = [...examWeeks, { start, end, label }];
      await updateAppConfig({ exam_weeks: nextExams });
      showToast?.(`已新增「${label}」，那週的量會自動減三成`);
    } else {
      const meta = TEAM_EVENT_TYPE_MAP[evCategory] || TEAM_EVENT_TYPE_MAP.note;
      const title = evTitle.trim() || meta.label;
      const nextEvents = [
        ...teamEvents,
        {
          id: `cev-${Date.now().toString(36)}`,
          type: evCategory,
          title,
          startDate: start,
          endDate: end,
          groupId: selectedAthleteIds.length > 0 ? 'all' : groupId,
          athleteIds: selectedAthleteIds,
          note: evNote.trim(),
        },
      ];
      await updateAppConfig({ team_calendar_events: nextEvents });
      showToast?.(
        evCategory === 'stop_practice'
          ? `已加入停練「${title}」（${scopeBadgeText}），排課會避開`
          : `已加入「${title}」（${scopeBadgeText}）`
      );
    }
    setEvTitle('');
    setEvNote('');
  };

  const handleDeleteTeamEvent = async (eventId) => {
    await updateAppConfig({
      team_calendar_events: teamEvents.filter((ev) => ev.id !== eventId),
    });
    showToast?.('已刪除');
  };

  const handleDeleteExam = async (startIso, label) => {
    await updateAppConfig({
      exam_weeks: examWeeks.filter((ex) => !(ex.start === startIso && ex.label === label)),
    });
    showToast?.('已刪除');
  };

  const handleAddMeet = async (e) => {
    e.preventDefault();
    if (!meetName.trim()) return;
    const nextComps = [
      ...competitions,
      {
        id: `meet-${Date.now().toString(36)}`,
        name: meetName.trim(),
        date: selectedDate,
        priority: meetPriority,
        location: meetLocation.trim(),
        groupId: selectedAthleteIds.length > 0 ? 'all' : groupId,
        athleteIds: selectedAthleteIds,
      },
    ];
    await updateAppConfig({ competitions: nextComps });
    setMeetName('');
    setMeetLocation('');
    showToast?.(`已加入比賽（${scopeBadgeText}），週期和倒數會跟著改`);
  };

  const handleAssignMeetToSelected = async (meetId) => {
    const nextComps = competitions.map((c) =>
      c.id === meetId
        ? {
            ...c,
            groupId: selectedAthleteIds.length > 0 ? 'all' : groupId,
            athleteIds: selectedAthleteIds,
          }
        : c
    );
    await updateAppConfig({ competitions: nextComps });
    showToast?.(`改成給 ${scopeBadgeText}`);
  };

  const handleDeleteMeet = async (meetId) => {
    await updateAppConfig({
      competitions: competitions.filter((c) => c.id !== meetId),
    });
    showToast?.('已刪除');
  };

  const handleCreateLeave = async (e) => {
    e.preventDefault();
    const targetIds =
      selectedAthleteIds.length > 0
        ? selectedAthleteIds
        : [leaveAthleteId || athletes?.[0]?.id].filter(Boolean);
    if (targetIds.length === 0) return;

    for (const aid of targetIds) {
      await createLeaveLog({
        athleteId: aid,
        leaveType,
        startDate: selectedDate,
        endDate: leaveEndDate >= selectedDate ? leaveEndDate : selectedDate,
        reason: leaveReason.trim(),
        createdBy: 'coach',
        status: 'approved',
      });
    }
    await reloadLeaves();
    setLeaveReason('');
    showToast?.(
      targetIds.length > 1
        ? `已登記 ${targetIds.length} 人請假`
        : `已登記 ${athleteMap.get(String(targetIds[0]))?.name || '選手'} 請假`
    );
  };

  const handleApproveLeave = async (leaveId) => {
    const saved = await updateLeaveStatus(leaveId, 'approved').catch(() => false);
    await reloadLeaves();
    showToast?.(saved ? '已同意請假' : '沒有存到，連上網路再按一次', saved ? undefined : 'error');
  };

  const handleCancelLeave = async (leaveId) => {
    const saved = await cancelLeaveLog(leaveId).catch(() => false);
    await reloadLeaves();
    showToast?.(saved ? '已取消請假' : '沒有存到，連上網路再按一次', saved ? undefined : 'error');
  };

  const sheetsByWeek = useMemo(() => {
    const map = new Map();
    for (const sh of weeklySheets || []) {
      if (sh?.weekStart) map.set(sh.weekStart, (map.get(sh.weekStart) || 0) + 1);
    }
    return map;
  }, [weeklySheets]);

  return (
    <div className="space-y-4">
      <CalendarScopeBar view={viewMode} onView={setViewMode} groups={BLOCK_GROUP_OPTIONS} groupId={groupId} onGroup={setGroupId} athletes={athletes || []} picked={selectedAthleteIds} onPick={setSelectedAthleteIds} onOpenBlocks={() => setBlocksModalOpen(true)} onExport={handleExportIcs} />

      {viewMode === 'gantt' ? (
        <section data-guide="gantt" className="field-sheet space-y-4 p-4 text-xs">
          <p className="text-sm text-muted">32 週，{periodSettings.phaseMode === 'custom' ? '照你設定的週期' : '照比賽日期往回推'}。點一週去排課。</p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-8">
            {ganttMacro.weeks.map((wk) => {
              const sheetCount = sheetsByWeek.get(wk.weekStart) || 0;
              const toneCls =
                wk.meets.length > 0
                  ? 'border-track bg-track text-white'
                  : PHASE_BADGE_TONE[wk.tone] || PHASE_BADGE_TONE.sand;
              return (
                <button
                  key={wk.weekStart}
                  type="button"
                  onClick={() => handleOpenWeeklyPlanner(wk.weekStart)}
                  className={`flex min-h-[92px] flex-col justify-between rounded-xs border p-2.5 text-left transition hover:opacity-95 ${phasePattern(wk.phaseCode, wk.meets.length > 0)} ${toneCls} ${
                    wk.isCurrentActive ? 'ring-2 ring-ink ring-offset-2 ring-offset-paper' : ''
                  }`}
                >
                  <div className="flex items-center justify-between font-mono text-[0.6875rem] font-bold">
                    <span>{wk.shortDate} 週</span>
                    {wk.isCurrentActive && (
                      <span className="rounded-xs bg-ink px-1 py-0.5 text-[0.625rem] text-white">
                        本週
                      </span>
                    )}
                  </div>

                  <div className="my-1">
                    <div className="truncate text-xs font-extrabold">
                      {wk.meets.length > 0 ? wk.meets[0].name : wk.shortLabel}
                    </div>
                    {wk.customBlock?.block?.athleteIds?.length > 0 && (
                      <div className="text-[0.625rem] font-bold opacity-90">個人週期</div>
                    )}
                    {wk.isLightWeek && wk.meets.length === 0 && (
                      <div className="text-[0.625rem] font-bold opacity-85">減量週</div>
                    )}
                  </div>

                  <div className="flex items-center justify-between border-t border-current/20 pt-1 font-mono text-[0.625rem]">
                    <span>{sheetCount > 0 ? `${sheetCount} 份課表` : '還沒排'}</span>
                    <ArrowRight className="h-3 w-3" />
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      ) : (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
          {/* 左側：月曆矩陣 */}
          <section data-guide="month" className="field-sheet overflow-hidden xl:col-span-8">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line card-band px-4 py-2.5">
              <div className="flex w-full items-center justify-between gap-1 sm:w-auto sm:gap-2">
                <button
                  type="button"
                  onClick={() => handleShiftMonth(-1)}
                  aria-label="上個月"
                  className="inline-flex h-11 w-9 shrink-0 items-center justify-center rounded-full text-ink hover:bg-ink/5 sm:w-11"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <h2 className="whitespace-nowrap text-center sm:min-w-[8.5rem] text-base font-bold tabular-nums text-ink">
                  {year} 年 {month} 月
                </h2>
                <button
                  type="button"
                  onClick={() => handleShiftMonth(1)}
                  aria-label="下個月"
                  className="inline-flex h-11 w-9 shrink-0 items-center justify-center rounded-full text-ink hover:bg-ink/5 sm:w-11"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={handleJumpToday}
                  className="link-text h-11 shrink-0 whitespace-nowrap px-1 text-sm font-bold text-track sm:px-3"
                >
                  今天
                </button>
              </div>

            </div>

            <div className="overflow-x-auto">
              <div className="sm:min-w-[680px]">
                <div className="grid grid-cols-7 border-b border-line bg-paper text-xs text-muted sm:grid-cols-8">
                  <div className="hidden border-r border-line px-2 py-2 sm:block">週期</div>
                  {WEEKDAY_HEADERS.map((w) => (
                    <div key={w} className="px-2 py-2 text-center">
                      <span className="hidden sm:inline">週</span>{w.slice(1)}
                    </div>
                  ))}
                </div>

                <div className="divide-y divide-line">
                  {grid.weeks.map((wk) => {
                    const phaseTone =
                      PHASE_BADGE_TONE[wk.phaseInfo.tone] || PHASE_BADGE_TONE.sand;
                    return (
                      <div key={wk.weekStart} className="grid grid-cols-7 sm:grid-cols-8">
                        <button
                          type="button"
                          onClick={() => handleOpenWeeklyPlanner(wk.weekStart)}
                          title="去排這週的課"
                          className="hidden flex-col justify-between border-r border-line bg-paper p-2 text-left transition hover:bg-subtle sm:flex"
                        >
                          <div>
                            <span
                              className={`inline-block rounded-xs border px-1.5 py-0.5 text-[0.6875rem] font-bold ${phasePattern(wk.phaseInfo.code)} ${phaseTone}`}
                            >
                              {wk.phaseInfo.shortLabel}
                            </span>
                            {wk.phaseInfo.isAthleteSpecific && (
                              <div className="mt-0.5 text-[0.5625rem] font-extrabold text-track">
                                個人週期
                              </div>
                            )}
                          </div>
                          <div className="mt-2 inline-flex items-center gap-0.5 text-xs font-bold text-ink">
                            <span>
                              {wk.sheetCount > 0 ? '看課表' : '去排課'}
                            </span>
                            <ArrowRight className="h-3 w-3" />
                          </div>
                        </button>

                        {wk.days.map((d, dayIndex) => {
                          const plans = (dayPlans.get(wk.weekStart) || []).filter((x) => x.titles[dayIndex]);
                          const isSelected = d.dateIso === selectedDate;
                          return (
                            <button
                              key={d.dateIso}
                              type="button"
                              onClick={() => handleSelectDay(d.dateIso)}
                              className={`flex min-h-[64px] min-w-0 flex-col items-stretch border-r border-line p-1 text-left transition last:border-r-0 sm:min-h-[104px] sm:p-1.5 ${
                                isSelected
                                  ? 'bg-track-tint/60 ring-2 ring-inset ring-track'
                                  : d.inCurrentMonth
                                    ? 'bg-surface/50 hover:bg-surface'
                                    : 'bg-paper/60 text-muted hover:bg-subtle'
                              }`}
                            >
                              <div className="flex items-center justify-between">
                                <span
                                  className={`inline-flex h-5 min-w-5 items-center justify-center rounded-xs px-1 font-mono text-xs font-extrabold ${
                                    d.isToday
                                      ? 'bg-track text-white'
                                      : d.inCurrentMonth
                                        ? 'text-ink'
                                        : 'text-muted'
                                  }`}
                                >
                                  {d.dayOfMonth}
                                </span>
                                {d.leaves.length > 0 && (
                                  <span className="rounded-xs bg-sand-tint px-1 py-0.5 text-[0.6875rem] font-bold tabular-nums text-sand sm:hidden">
                                    假{d.leaves.length}
                                  </span>
                                )}
                              </div>

                              <div className="mt-1 space-y-0.5 overflow-hidden">
                                {d.meets.map((m) => (
                                  <div
                                    key={m.id || m.name}
                                    className="pt-race truncate rounded-xs bg-track px-1 py-0.5 text-[0.6875rem] font-bold text-white"
                                  >
                                    {m.name}
                                    {m.athleteIds?.length > 0 ? `(${m.athleteIds.length}人)` : ''}
                                  </div>
                                ))}
                                {d.exams.map((ex) => (
                                  <div
                                    key={`${ex.start}-${ex.label}`}
                                    className="pt-line truncate rounded-xs border border-sand/45 bg-sand-tint px-1 py-0.5 text-[0.6875rem] font-bold text-sand"
                                  >
                                    {ex.label}
                                  </div>
                                ))}
                                {d.events.map((ev) => (
                                  <div
                                    key={ev.id}
                                    className={`truncate rounded-xs border px-1 py-0.5 text-[0.6875rem] font-bold ${
                                      ev.type === 'stop_practice'
                                        ? 'pt-slash border-sand/50 bg-sand-tint text-sand'
                                        : ev.type === 'camp' || ev.type === 'physio'
                                          ? 'border-turf/45 bg-turf-tint text-turf'
                                          : `${ev.type === 'time_trial' ? 'pt-solid ' : ''}border-line bg-paper text-ink`
                                    }`}
                                  >
                                    {ev.title}
                                  </div>
                                ))}
                                {d.leaves.slice(0, LEAVES_IN_CELL).map((lv) => (
                                  <div key={lv.id} className="hidden truncate rounded-xs border border-sand/45 bg-sand-tint px-1 py-0.5 text-[0.6875rem] font-bold text-sand sm:block">
                                    {lv.status === 'pending' ? '要請假' : '假'} {athleteMap.get(String(lv.athleteId))?.name || '選手'}
                                  </div>
                                ))}
                                {d.leaves.length > LEAVES_IN_CELL && <div className="hidden text-xs font-bold text-sand sm:block">還有 {d.leaves.length - LEAVES_IN_CELL} 人請假</div>}
                                {plans.length > 0 && <span className="mx-auto mt-1 block h-1.5 w-1.5 rounded-full bg-mark/40 sm:hidden" />}
                                {plans.slice(0, 2).map((x) => (
                                  <div key={x.id} className="hidden text-xs leading-snug text-ink sm:line-clamp-2">{plans.length > 1 && <span className="text-muted">{x.label} </span>}{x.titles[dayIndex]}</div>
                                ))}
                                {plans.length > 2 && <div className="hidden text-xs text-muted sm:block">還有 {plans.length - 2} 份</div>}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>

          {/* 右側：選取日詳情、新增事件／目標賽事、批次請假與排課直通車 */}
          <aside data-guide="day" className="field-sheet space-y-4 p-4 text-xs xl:col-span-4" id="calendar-day">
            {selectedCell && (
              <>
                <div className="flex items-center justify-between gap-2 border-b border-line pb-3">
                  <h3 className="text-lg font-bold tabular-nums text-ink">{Number(selectedCell.dateIso.slice(5, 7))}/{Number(selectedCell.dateIso.slice(8, 10))}（{WEEKDAY_HEADERS[selectedCell.weekRow.days.findIndex((d) => d.dateIso === selectedCell.dateIso)]?.slice(1)}）<span className="ml-2 text-sm font-normal text-muted">{selectedCell.weekRow.phaseInfo.shortLabel}</span></h3>
                  <button type="button" onClick={() => handleOpenWeeklyPlanner(selectedCell.weekRow.weekStart)} className="h-11 rounded-xs border border-line bg-surface px-3.5 text-sm font-bold text-ink hover:border-ink">排這週的課</button>
                </div>

                {/* 當日已安排項目清單 */}
                <div className="space-y-1.5">
                  {selectedPlans.map((x) => <p key={x.id} className="text-sm text-ink">{selectedPlans.length > 1 && <span className="mr-2 text-muted">{x.label}</span>}{x.titles[selectedDayIndex]}</p>)}
                  {selectedCell.meets.length === 0 &&
                    selectedCell.exams.length === 0 &&
                    selectedCell.events.length === 0 &&
                    selectedCell.leaves.length === 0 && selectedPlans.length === 0 && (
                      <p className="text-sm text-muted">這天沒有安排</p>
                    )}

                  {selectedCell.meets.map((m) => {
                    const scopeTag = formatTargetScopeTag(m);
                    return (
                      <div
                        key={m.id || m.name}
                        className="space-y-1.5 rounded-xs border border-track/45 bg-track-tint px-2.5 py-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="flex items-center gap-1.5 font-bold text-track">
                            <Flag className="h-3.5 w-3.5 shrink-0" />
                            {m.name}
                            {m.location ? `　${m.location}` : ''}
                            <span className="font-normal text-muted">{m.priority || 'A'} 級</span>
                          </span>
                          {m.id && (
                            <button
                              type="button"
                              onClick={() => handleDeleteMeet(m.id)}
                              aria-label={`刪除賽事 ${m.name}`}
                              className="p-1 text-muted hover:text-track"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-1 text-[0.6875rem]">
                          <span className="text-ink">
                            {scopeTag || '全隊'}
                          </span>
                          {m.id && (
                            <button
                              type="button"
                              onClick={() => handleAssignMeetToSelected(m.id)}
                              className="link-btn rounded-xs border border-track/40 bg-surface px-2 py-0.5 font-bold text-track hover:bg-track hover:text-white"
                            >
                              改成給 {selectedAthleteIds.length > 0 ? `已選的 ${selectedAthleteIds.length} 人` : scopeBadgeText}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}

                  {selectedCell.exams.map((ex) => (
                    <div
                      key={`${ex.start}-${ex.label}`}
                      className="flex items-center justify-between rounded-xs border border-sand/45 bg-sand-tint px-2.5 py-2"
                    >
                      <span className="font-bold text-sand">
                        {ex.label}，{ex.start.slice(5).replace('-', '/')} 到 {ex.end.slice(5).replace('-', '/')}，量減三成
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDeleteExam(ex.start, ex.label)}
                        aria-label={`刪除考試週 ${ex.label}`}
                        className="p-1 text-muted hover:text-track"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}

                  {selectedCell.events.map((ev) => {
                    const scopeTag = formatTargetScopeTag(ev);
                    return (
                      <div
                        key={ev.id}
                        className="flex items-center justify-between rounded-xs border border-line bg-paper px-2.5 py-2"
                      >
                        <div>
                          <div className="font-bold text-ink">
                            {ev.title}<span className="ml-2 font-normal text-muted">{TEAM_EVENT_TYPE_MAP[ev.type]?.short || '行程'}</span>
                          </div>
                          {scopeTag && (
                            <div className="text-[0.6875rem] font-bold text-track">{scopeTag}</div>
                          )}
                          {ev.note && <div className="text-[0.6875rem] text-muted">{ev.note}</div>}
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteTeamEvent(ev.id)}
                          aria-label={`刪除事件 ${ev.title}`}
                          className="p-1 text-muted hover:text-track"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    );
                  })}

                  {selectedCell.leaves.map((lv) => {
                    const ath = athleteMap.get(String(lv.athleteId));
                    return (
                      <div
                        key={lv.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xs border border-sand/45 bg-sand-tint px-2.5 py-2"
                      >
                        <div>
                          <span className="text-base font-bold text-ink">
                            {ath?.name || '選手'}
                          </span>
                          <span className="ml-2 text-sm font-bold text-ink">
                            {lv.meta.label}
                          </span>
                          {lv.status === 'pending' && (
                            <span className="ml-2 text-sm font-bold text-alert">
                              等你同意
                            </span>
                          )}
                          <div className="mt-0.5 text-sm text-ink">
                            {rangeText(lv.startDate, lv.endDate, todayIso)}{lv.reason ? `　${lv.reason}` : ''}
                          </div>
                        </div>
                        <div className="flex items-center gap-1">
                          {lv.status === 'pending' && (
                            <button
                              type="button"
                              onClick={() => handleApproveLeave(lv.id)}
                              className="h-11 rounded-xs bg-ink px-3.5 text-sm font-bold text-white hover:opacity-90"
                            >
                              同意
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleCancelLeave(lv.id)}
                            className="h-11 rounded-xs border border-line bg-surface px-3.5 text-sm font-bold text-ink hover:border-ink"
                          >
                            {lv.status === 'pending' ? '不同意' : '取消'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* 新增動作切換列 */}
                <div className="space-y-3 border-t border-line pt-3">
                  <h4 className="text-sm font-bold text-ink">加到這天<span className="ml-2 font-normal text-muted">給 {scopeBadgeText}</span></h4>

                  <div className="wk-seg grid grid-cols-3 rounded-full p-1 font-bold">
                    <button
                      type="button"
                      onClick={() => setActionTab('event')}
                      className={`min-h-10 rounded-full text-sm ${
                        actionTab === 'event' ? 'wk-seg-on text-ink' : 'text-muted'
                      }`}
                    >
                      停練和行程
                    </button>
                    <button
                      type="button"
                      onClick={() => setActionTab('meet')}
                      className={`min-h-10 rounded-full text-sm ${
                        actionTab === 'meet' ? 'wk-seg-on text-ink' : 'text-muted'
                      }`}
                    >
                      比賽
                    </button>
                    <button
                      type="button"
                      onClick={() => setActionTab('leave')}
                      className={`min-h-10 rounded-full text-sm ${
                        actionTab === 'leave' ? 'wk-seg-on text-ink' : 'text-muted'
                      }`}
                    >
                      請假
                    </button>
                  </div>

                  {actionTab === 'event' && (
                    <form onSubmit={handleAddEventOrExam} className="space-y-2">
                      <label className="block font-bold text-muted">
                        種類
                        <select
                          value={evCategory}
                          onChange={(e) => setEvCategory(e.target.value)}
                          className={INPUT_CLS}
                        >
                          {TEAM_EVENT_TYPE_OPTIONS.map((opt) => (
                            <option key={opt.id} value={opt.id}>
                              {opt.label}
                            </option>
                          ))}
                          <option value="exam_week">考試週（量自動減三成）</option>
                        </select>
                      </label>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <label className="min-w-0 block font-bold text-muted">
                          名稱
                          <input
                            type="text"
                            value={evTitle}
                            onChange={(e) => setEvTitle(e.target.value)}
                            placeholder="例：移地訓練"
                            className={INPUT_CLS}
                          />
                        </label>
                        <label className="block font-bold text-muted">
                          到哪一天
                          <input
                            type="date"
                            min={selectedDate}
                            value={evEndDate}
                            onChange={(e) => setEvEndDate(e.target.value)}
                            className={`${INPUT_CLS} font-mono`}
                          />
                        </label>
                      </div>
                      {evCategory !== 'exam_week' && (
                        <label className="block font-bold text-muted">
                          說明，可以不填
                          <input
                            type="text"
                            value={evNote}
                            onChange={(e) => setEvNote(e.target.value)}
                            placeholder="例：7:00 校門口集合"
                            className={INPUT_CLS}
                          />
                          <span className="mt-1 block text-xs font-normal">不要寫姓名和受傷原因，請假的原因請填在「請假」</span>
                        </label>
                      )}
                      <button
                        type="submit"
                        className="inline-flex min-h-11 w-full items-center justify-center gap-1 rounded-xs bg-track px-3 font-bold text-white hover:bg-track-dark"
                      >
                        加入行事曆
                      </button>
                    </form>
                  )}

                  {actionTab === 'meet' && (
                    <form onSubmit={handleAddMeet} className="space-y-2">
                      <label className="block font-bold text-muted">
                        比賽名稱
                        <input
                          type="text"
                          required
                          value={meetName}
                          onChange={(e) => setMeetName(e.target.value)}
                          placeholder="例：116年全中運 / 分齡賽"
                          className={INPUT_CLS}
                        />
                      </label>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <label className="min-w-0 block font-bold text-muted">
                          重要程度
                          <select
                            value={meetPriority}
                            onChange={(e) => setMeetPriority(e.target.value)}
                            className={INPUT_CLS}
                          >
                            <option value="A">A 最重要，賽前兩週減量</option>
                            <option value="B">B 練習性質，前兩天不排重的</option>
                            <option value="C">C 測驗或熱身賽</option>
                          </select>
                        </label>
                        <label className="block font-bold text-muted">
                          地點
                          <input
                            type="text"
                            value={meetLocation}
                            onChange={(e) => setMeetLocation(e.target.value)}
                            placeholder="例：台北田徑場"
                            className={INPUT_CLS}
                          />
                        </label>
                      </div>
                      <button
                        type="submit"
                        className="inline-flex min-h-11 w-full items-center justify-center gap-1 rounded-xs bg-track px-3 font-bold text-white hover:bg-track-dark"
                      >
                        <Flag className="h-3.5 w-3.5" />
                        加入比賽
                      </button>
                    </form>
                  )}

                  {actionTab === 'leave' && (
                    <form onSubmit={handleCreateLeave} className="space-y-2">
                      {selectedAthleteIds.length > 0 ? (
                        <div className="rounded-xs border border-track/40 bg-track-tint px-2.5 py-2 font-bold text-ink">
                          幫已選的 {selectedAthleteIds.length} 位選手一起登記
                        </div>
                      ) : (
                        <label className="block font-bold text-muted">
                          請假選手
                          <select
                            value={leaveAthleteId || athletes?.[0]?.id || ''}
                            onChange={(e) => setLeaveAthleteId(e.target.value)}
                            className={INPUT_CLS}
                          >
                            {(athletes || []).map((a) => (
                              <option key={a.id} value={a.id}>
                                {a.name}（{a.grade || a.mainEvent || '隊員'}）
                              </option>
                            ))}
                          </select>
                        </label>
                      )}
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <label className="min-w-0 block font-bold text-muted">
                          假別
                          <select
                            value={leaveType}
                            onChange={(e) => setLeaveType(e.target.value)}
                            className={INPUT_CLS}
                          >
                            {LEAVE_TYPE_OPTIONS.map((opt) => (
                              <option key={opt.id} value={opt.id}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="block font-bold text-muted">
                          到哪一天
                          <input
                            type="date"
                            min={selectedDate}
                            value={leaveEndDate}
                            onChange={(e) => setLeaveEndDate(e.target.value)}
                            className={`${INPUT_CLS} font-mono`}
                          />
                        </label>
                      </div>
                      <label className="block font-bold text-muted">
                        原因，可以不填
                        <input
                          type="text"
                          value={leaveReason}
                          onChange={(e) => setLeaveReason(e.target.value)}
                          placeholder="例：外縣市比賽"
                          className={INPUT_CLS}
                        />
                      </label>
                      <button
                        type="submit"
                        className="inline-flex min-h-11 w-full items-center justify-center gap-1 rounded-xs bg-ink px-3 font-bold text-white hover:opacity-90"
                      >
                        {selectedAthleteIds.length > 1
                          ? `登記 ${selectedAthleteIds.length} 人請假`
                          : '登記請假'}
                      </button>
                    </form>
                  )}
                </div>
              </>
            )}
          </aside>
        </div>
      )}

      {blocksModalOpen && (
        <PeriodBlockManagerModal
          settings={periodSettings}
          weekStart={getMondayDateKey(selectedDate)}
          competitions={scopedCompetitions}
          athletes={athletes}
          defaultGroupId={groupId}
          defaultAthleteIds={selectedAthleteIds}
          onClose={() => setBlocksModalOpen(false)}
          onSave={async (patch) => {
            await updateAppConfig({
              period_settings: { ...periodSettings, ...patch },
            });
            setBlocksModalOpen(false);
            showToast?.(
              selectedAthleteIds.length > 0
                ? `已更新這 ${selectedAthleteIds.length} 位選手的週期`
                : '已更新週期'
            );
          }}
        />
      )}
    </div>
  );
}
