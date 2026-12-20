import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Download,
  Flag,
  Layers,
  Plus,
  Search,
  Trash2,
  UserCheck,
  UserMinus,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { TrackMasthead } from '../../components/ui/TrackPrimitives';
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
import { LEAVE_TYPE_OPTIONS } from '../../features/calendar/leaveModel';
import {
  cancelLeaveLog,
  createLeaveLog,
  updateLeaveStatus,
  useLeaveLogs,
} from '../../services/leaveService';
import { getMondayDateKey, todayTaipei } from '../../utils/taipeiDate';

const WEEKDAY_HEADERS = ['週一', '週二', '週三', '週四', '週五', '週六', '週日'];

const PHASE_BADGE_TONE = {
  turf: 'border-turf/45 bg-turf-tint text-turf',
  sand: 'border-sand/45 bg-sand-tint text-sand',
  track: 'border-track/45 bg-track-tint text-track',
};

const INPUT_CLS =
  'mt-1 h-9 w-full rounded-xs border border-line bg-surface px-2 text-xs font-bold text-ink';

export default function CoachCalendarPage() {
  const {
    athletes,
    weeklySheets,
    appConfig,
    updateAppConfig,
    setActiveWeekStart,
    showToast,
  } = useApp();
  const navigate = useNavigate();

  const todayIso = useMemo(() => todayTaipei(), []);
  const initialYm = useMemo(() => parseYearMonth(todayIso), [todayIso]);

  const [viewMode, setViewMode] = useState('month'); // 'month' | 'gantt'
  const [year, setYear] = useState(initialYm.year);
  const [month, setMonth] = useState(initialYm.month);
  const [groupId, setGroupId] = useState('all');
  const [selectedDate, setSelectedDate] = useState(todayIso);
  const [blocksModalOpen, setBlocksModalOpen] = useState(false);
  const [actionTab, setActionTab] = useState('event'); // 'event' | 'meet' | 'leave'

  // 個別選手選取工作列（支援多選或單人檢視，直接連動週期、目標賽事、事務與批次請假）
  const [selectedAthleteIds, setSelectedAthleteIds] = useState([]);
  const [athletePickerOpen, setAthletePickerOpen] = useState(false);
  const [athleteSearch, setAthleteSearch] = useState('');

  // 新增行程／停練／段考／個別事務表單
  const [evCategory, setEvCategory] = useState('stop_practice');
  const [evTitle, setEvTitle] = useState('');
  const [evEndDate, setEvEndDate] = useState(todayIso);
  const [evNote, setEvNote] = useState('');

  // 新增賽事表單
  const [meetName, setMeetName] = useState('');
  const [meetPriority, setMeetPriority] = useState('A');
  const [meetLocation, setMeetLocation] = useState('');

  // 教練登記選手請假表單
  const [leaveAthleteId, setLeaveAthleteId] = useState('');
  const [leaveType, setLeaveType] = useState('official');
  const [leaveEndDate, setLeaveEndDate] = useState(todayIso);
  const [leaveReason, setLeaveReason] = useState('');

  const { leaves: leaveLogs, reload: reloadLeaves } = useLeaveLogs();

  const competitions = appConfig?.competitions || [];
  const examWeeks = appConfig?.exam_weeks || [];
  const teamEvents = appConfig?.team_calendar_events || [];
  const periodSettings = useMemo(
    () => normalizePeriodSettings(appConfig?.period_settings),
    [appConfig?.period_settings]
  );

  const athleteMap = useMemo(
    () => new Map((athletes || []).map((a) => [String(a.id), a])),
    [athletes]
  );

  const selectedSet = useMemo(
    () => new Set(selectedAthleteIds.map(String)),
    [selectedAthleteIds]
  );

  const filteredPickerAthletes = useMemo(() => {
    const q = athleteSearch.trim().toLowerCase();
    return (athletes || []).filter((a) => {
      if (groupId !== 'all' && (a.groupId || 'distance') !== groupId) return false;
      if (!q) return true;
      return `${a.name || ''} ${a.grade || ''} ${a.mainEvent || ''}`.toLowerCase().includes(q);
    });
  }, [athletes, groupId, athleteSearch]);

  const toggleAthleteId = (id) => {
    const strId = String(id);
    setSelectedAthleteIds((prev) =>
      prev.includes(strId) ? prev.filter((x) => x !== strId) : [...prev, strId]
    );
  };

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

  const scopeBadgeText = useMemo(() => {
    if (selectedAthleteIds.length > 0) {
      const names = selectedAthleteIds
        .slice(0, 3)
        .map((id) => athleteMap.get(id)?.name || '選手');
      return `已選 ${selectedAthleteIds.length} 人：${names.join('、')}${
        selectedAthleteIds.length > 3 ? '…' : ''
      }`;
    }
    return BLOCK_GROUP_OPTIONS.find((g) => g.id === groupId)?.label || '全隊通用';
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
    showToast?.('已匯出 .ics 行事曆，可直接匯入 iPhone 或 Google 行事曆');
  };

  const handleAddEventOrExam = async (e) => {
    e.preventDefault();
    const start = selectedDate;
    const end = evEndDate >= start ? evEndDate : start;
    if (evCategory === 'exam_week') {
      const label = evTitle.trim() || '段考週';
      const nextExams = [...examWeeks, { start, end, label }];
      await updateAppConfig({ exam_weeks: nextExams });
      showToast?.(`已新增「${label}」，該週排課總量將自動調降為 70%`);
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
          ? `已標記停練日「${title}」（${scopeBadgeText}），週課表將自動避開`
          : `已新增行事曆事務「${title}」（${scopeBadgeText}）`
      );
    }
    setEvTitle('');
    setEvNote('');
  };

  const handleDeleteTeamEvent = async (eventId) => {
    await updateAppConfig({
      team_calendar_events: teamEvents.filter((ev) => ev.id !== eventId),
    });
    showToast?.('已移除行事曆事件');
  };

  const handleDeleteExam = async (startIso, label) => {
    await updateAppConfig({
      exam_weeks: examWeeks.filter((ex) => !(ex.start === startIso && ex.label === label)),
    });
    showToast?.('已移除考試週標記');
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
    showToast?.(`已新增 ${meetPriority} 級賽事（${scopeBadgeText}）並連動週期與倒數`);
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
    showToast?.(`已將賽事適用對象更新為「${scopeBadgeText}」`);
  };

  const handleDeleteMeet = async (meetId) => {
    await updateAppConfig({
      competitions: competitions.filter((c) => c.id !== meetId),
    });
    showToast?.('已移除賽事');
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
        ? `已批次登記 ${targetIds.length} 位選手請假（自動扣除完成率分母與免催填）`
        : `已登記 ${athleteMap.get(String(targetIds[0]))?.name || '選手'} 請假`
    );
  };

  const handleApproveLeave = async (leaveId) => {
    await updateLeaveStatus(leaveId, 'approved');
    await reloadLeaves();
    showToast?.('已核准請假申請');
  };

  const handleCancelLeave = async (leaveId) => {
    await cancelLeaveLog(leaveId);
    await reloadLeaves();
    showToast?.('已撤銷請假紀錄');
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
      <TrackMasthead
        eyebrow={`賽季行事曆 · ${formatYearMonth(year, month)}`}
        title="全隊賽季行事曆與週期規劃"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xs border border-ink bg-paper p-0.5 text-xs font-bold">
              <button
                type="button"
                onClick={() => setViewMode('month')}
                className={`px-2.5 py-1 rounded-xs transition ${
                  viewMode === 'month' ? 'bg-ink text-white' : 'text-ink hover:bg-subtle'
                }`}
              >
                月曆總覽
              </button>
              <button
                type="button"
                onClick={() => setViewMode('gantt')}
                className={`px-2.5 py-1 rounded-xs transition ${
                  viewMode === 'gantt' ? 'bg-ink text-white' : 'text-ink hover:bg-subtle'
                }`}
              >
                32 週大週期甘特圖
              </button>
            </div>

            <select
              aria-label="篩選組別行事曆"
              value={groupId}
              onChange={(e) => setGroupId(e.target.value)}
              className="h-9 rounded-xs border border-line bg-surface px-2.5 text-xs font-bold text-ink"
            >
              {BLOCK_GROUP_OPTIONS.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.label}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setBlocksModalOpen(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-xs border border-track bg-track-tint px-3 text-xs font-bold text-track hover:bg-track hover:text-white"
            >
              <Layers className="h-3.5 w-3.5" />
              {selectedAthleteIds.length > 0
                ? `設定所選 ${selectedAthleteIds.length} 人週期`
                : '管理年度週期區塊'}
            </button>

            <button
              type="button"
              onClick={handleExportIcs}
              className="inline-flex h-9 items-center gap-1.5 rounded-xs border border-line bg-surface px-3 text-xs font-bold text-ink hover:bg-subtle"
            >
              <Download className="h-3.5 w-3.5 text-track" />
              匯出 .ics
            </button>
          </div>
        }
      />

      {/* 選取選手工作列：支援勾選 1～多位選手，直接套用於週期、目標賽事、個別事務與批次請假 */}
      <section className="field-sheet p-3 text-xs space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 font-extrabold text-ink">
              <Users className="h-4 w-4 text-track" />
              目前檢視與操作對象：
            </span>
            <span
              className={`rounded-xs border px-2 py-0.5 font-bold ${
                selectedAthleteIds.length > 0
                  ? 'border-track/45 bg-track-tint text-track'
                  : 'border-line bg-paper text-ink'
              }`}
            >
              {scopeBadgeText}
            </span>
            {selectedAthleteIds.length > 0 && (
              <button
                type="button"
                onClick={() => setSelectedAthleteIds([])}
                className="inline-flex items-center gap-0.5 rounded-xs border border-line bg-paper px-2 py-0.5 font-bold text-muted hover:text-ink"
              >
                <X className="h-3 w-3" />
                切回全隊
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setAthletePickerOpen((v) => !v)}
              className="inline-flex h-8 items-center gap-1 rounded-xs border border-ink bg-surface px-2.5 font-bold text-ink hover:bg-subtle"
            >
              <UserCheck className="h-3.5 w-3.5 text-track" />
              {athletePickerOpen ? '收合選手名單' : '選取指定選手（改個人週期／賽事／事務）'}
            </button>
          </div>
        </div>

        {athletePickerOpen && (
          <div className="space-y-2 border-t border-line pt-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-muted" />
                <input
                  type="text"
                  value={athleteSearch}
                  onChange={(e) => setAthleteSearch(e.target.value)}
                  placeholder="搜尋選手姓名、年級或主項..."
                  className="h-8 w-full rounded-xs border border-line bg-paper pl-8 pr-2.5 text-xs text-ink"
                />
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    setSelectedAthleteIds(filteredPickerAthletes.map((a) => String(a.id)))
                  }
                  className="h-8 rounded-xs border border-line bg-paper px-2.5 font-bold text-ink hover:bg-subtle"
                >
                  全選目前列表 ({filteredPickerAthletes.length})
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedAthleteIds([])}
                  className="h-8 rounded-xs border border-line bg-paper px-2.5 font-bold text-muted hover:text-ink"
                >
                  全部取消
                </button>
              </div>
            </div>

            <div className="flex max-h-36 flex-wrap gap-1.5 overflow-y-auto py-1">
              {filteredPickerAthletes.map((a) => {
                const active = selectedSet.has(String(a.id));
                return (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => toggleAthleteId(a.id)}
                    className={`rounded-xs border px-2.5 py-1 text-xs font-bold transition ${
                      active
                        ? 'border-track bg-track text-white'
                        : 'border-line bg-paper text-ink hover:border-ink'
                    }`}
                  >
                    {a.name}
                    <span className={`ml-1 font-mono text-[0.625rem] ${active ? 'text-white/80' : 'text-muted'}`}>
                      {a.grade || a.mainEvent || ''}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {viewMode === 'gantt' ? (
        <section className="field-sheet space-y-4 p-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
            <div>
              <h2 className="text-sm font-extrabold text-ink">
                全學年 32 週週期總覽（對象：{scopeBadgeText}）
              </h2>
              <p className="text-[0.6875rem] text-muted">
                模式：
                <strong className="text-ink">
                  {periodSettings.phaseMode === 'custom'
                    ? '自訂週期區塊優先（個人專屬 > 組別 > 全隊）'
                    : '依適用目標賽事自動倒推（雙高峰不退 GPP）'}
                </strong>
                ｜點擊任一週直接進入該週排課
              </p>
            </div>
            <button
              type="button"
              onClick={() => setBlocksModalOpen(true)}
              className="inline-flex h-8 items-center gap-1 rounded-xs border border-ink bg-paper px-3 font-bold text-ink hover:bg-subtle"
            >
              <Layers className="h-3.5 w-3.5 text-track" />
              {selectedAthleteIds.length > 0 ? '編輯所選選手專屬週期' : '編輯自訂週期'}
            </button>
          </div>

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
                  className={`flex min-h-[92px] flex-col justify-between rounded-xs border p-2.5 text-left transition hover:opacity-95 ${toneCls} ${
                    wk.isCurrentActive ? 'ring-2 ring-ink ring-offset-2 ring-offset-paper' : ''
                  }`}
                >
                  <div className="flex items-center justify-between font-mono text-[0.6875rem] font-bold">
                    <span>{wk.shortDate} 週</span>
                    {wk.isCurrentActive && (
                      <span className="rounded-xs bg-ink px-1 py-0.5 text-[0.5625rem] text-split">
                        本週
                      </span>
                    )}
                  </div>

                  <div className="my-1">
                    <div className="truncate text-xs font-extrabold">
                      {wk.meets.length > 0 ? wk.meets[0].name : wk.shortLabel}
                    </div>
                    {wk.customBlock?.block?.athleteIds?.length > 0 && (
                      <div className="text-[0.625rem] font-bold opacity-90">個人專屬週期</div>
                    )}
                    {wk.isLightWeek && wk.meets.length === 0 && (
                      <div className="text-[0.625rem] font-bold opacity-85">減量週</div>
                    )}
                  </div>

                  <div className="flex items-center justify-between border-t border-current/20 pt-1 font-mono text-[0.625rem]">
                    <span>{sheetCount > 0 ? `課表 ${sheetCount} 份` : '尚未排課'}</span>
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
          <section className="field-sheet overflow-hidden xl:col-span-8">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-surface px-4 py-2.5">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleShiftMonth(-1)}
                  aria-label="上個月"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-xs border border-line bg-paper text-ink hover:bg-subtle"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <h2 className="font-mono text-base font-extrabold text-ink">
                  {year} 年 {month} 月
                </h2>
                <button
                  type="button"
                  onClick={() => handleShiftMonth(1)}
                  aria-label="下個月"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-xs border border-line bg-paper text-ink hover:bg-subtle"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={handleJumpToday}
                  className="h-8 rounded-xs border border-line bg-paper px-2.5 text-xs font-bold text-ink hover:bg-subtle"
                >
                  回到今天
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-[0.6875rem] text-muted">
                <span className="inline-flex items-center gap-1">
                  <span className="inline-block h-2.5 w-2.5 rounded-xs bg-track" /> 賽事／高峰
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="inline-block h-2.5 w-2.5 rounded-xs bg-sand" /> 停練／考試／專項
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="inline-block h-2.5 w-2.5 rounded-xs bg-turf" /> 基礎／集訓／防護
                </span>
              </div>
            </div>

            <div className="overflow-x-auto">
              <div className="min-w-[680px]">
                <div className="grid grid-cols-8 border-b border-line bg-paper text-[0.6875rem] font-extrabold text-muted">
                  <div className="border-r border-line px-2 py-2">週期／課表</div>
                  {WEEKDAY_HEADERS.map((w) => (
                    <div key={w} className="px-2 py-2 text-center">
                      {w}
                    </div>
                  ))}
                </div>

                <div className="divide-y divide-line">
                  {grid.weeks.map((wk) => {
                    const phaseTone =
                      PHASE_BADGE_TONE[wk.phaseInfo.tone] || PHASE_BADGE_TONE.sand;
                    return (
                      <div key={wk.weekStart} className="grid grid-cols-8">
                        <button
                          type="button"
                          onClick={() => handleOpenWeeklyPlanner(wk.weekStart)}
                          title="點擊直接開啟此週課表排程"
                          className="flex flex-col justify-between border-r border-line bg-paper p-2 text-left transition hover:bg-subtle"
                        >
                          <div>
                            <span
                              className={`inline-block rounded-xs border px-1.5 py-0.5 text-[0.625rem] font-extrabold ${phaseTone}`}
                            >
                              {wk.phaseInfo.shortLabel}
                            </span>
                            {wk.phaseInfo.isAthleteSpecific && (
                              <div className="mt-0.5 text-[0.5625rem] font-extrabold text-track">
                                ★ 個人專屬
                              </div>
                            )}
                            <div className="mt-1 font-mono text-[0.625rem] text-muted">
                              {wk.weekStart.slice(5)} 起
                            </div>
                          </div>
                          <div className="mt-2 inline-flex items-center gap-0.5 text-[0.625rem] font-bold text-track">
                            <span>
                              {wk.sheetCount > 0 ? `${wk.sheetCount} 份課表` : '去排課'}
                            </span>
                            <ArrowRight className="h-3 w-3" />
                          </div>
                        </button>

                        {wk.days.map((d) => {
                          const isSelected = d.dateIso === selectedDate;
                          return (
                            <button
                              key={d.dateIso}
                              type="button"
                              onClick={() => handleSelectDay(d.dateIso)}
                              className={`flex min-h-[96px] flex-col items-stretch border-r border-line p-1.5 text-left transition last:border-r-0 ${
                                isSelected
                                  ? 'bg-track-tint/60 ring-2 ring-inset ring-track'
                                  : d.inCurrentMonth
                                    ? 'bg-surface hover:bg-paper'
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
                                  <span className="rounded-xs bg-subtle px-1 py-0.5 font-mono text-[0.5625rem] font-bold text-ink">
                                    假{d.leaves.length}
                                  </span>
                                )}
                              </div>

                              <div className="mt-1 space-y-0.5 overflow-hidden">
                                {d.meets.map((m) => (
                                  <div
                                    key={m.id || m.name}
                                    className="truncate rounded-xs bg-track px-1 py-0.5 text-[0.625rem] font-bold text-white"
                                  >
                                    [{m.priority || 'A'}] {m.name}
                                    {m.athleteIds?.length > 0 ? `(${m.athleteIds.length}人)` : ''}
                                  </div>
                                ))}
                                {d.exams.map((ex) => (
                                  <div
                                    key={`${ex.start}-${ex.label}`}
                                    className="truncate rounded-xs border border-sand/45 bg-sand-tint px-1 py-0.5 text-[0.625rem] font-bold text-sand"
                                  >
                                    {ex.label}
                                  </div>
                                ))}
                                {d.events.map((ev) => (
                                  <div
                                    key={ev.id}
                                    className={`truncate rounded-xs border px-1 py-0.5 text-[0.625rem] font-bold ${
                                      ev.type === 'stop_practice'
                                        ? 'border-sand/50 bg-sand-tint text-sand'
                                        : ev.type === 'camp' || ev.type === 'physio'
                                          ? 'border-turf/45 bg-turf-tint text-turf'
                                          : 'border-line bg-paper text-ink'
                                    }`}
                                  >
                                    {ev.title}
                                  </div>
                                ))}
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
          <aside className="field-sheet space-y-4 p-4 text-xs xl:col-span-4">
            {selectedCell && (
              <>
                <div className="flex items-start justify-between gap-2 border-b border-line pb-3">
                  <div>
                    <div className="font-mono text-[0.6875rem] font-bold text-muted">
                      選取日期 · {selectedCell.weekRow.phaseInfo.shortLabel}
                    </div>
                    <h3 className="font-mono text-lg font-extrabold text-ink">
                      {selectedCell.dateIso}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleOpenWeeklyPlanner(selectedCell.weekStart)}
                    className="inline-flex h-8 items-center gap-1 rounded-xs bg-ink px-3 font-bold text-white hover:opacity-90"
                  >
                    <CalendarDays className="h-3.5 w-3.5 text-split" />
                    開啟此週課表
                  </button>
                </div>

                {/* 當日已安排項目清單 */}
                <div className="space-y-1.5">
                  <div className="font-extrabold text-ink">當日行程、目標賽與請假動態</div>
                  {selectedCell.meets.length === 0 &&
                    selectedCell.exams.length === 0 &&
                    selectedCell.events.length === 0 &&
                    selectedCell.leaves.length === 0 && (
                      <p className="rounded-xs border border-dashed border-line bg-paper p-3 text-muted">
                        此日尚無特殊賽事、事務或請假紀錄。
                      </p>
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
                            [{m.priority || 'A'}級賽] {m.name}
                            {m.location ? ` · ${m.location}` : ''}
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
                            對象：{scopeTag || '全隊通用'}
                          </span>
                          {m.id && (
                            <button
                              type="button"
                              onClick={() => handleAssignMeetToSelected(m.id)}
                              className="rounded-xs border border-track/40 bg-surface px-2 py-0.5 font-bold text-track hover:bg-track hover:text-white"
                            >
                              改套用為「{selectedAthleteIds.length > 0 ? `已選 ${selectedAthleteIds.length} 人` : scopeBadgeText}」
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
                        [學業降量 70%] {ex.label}（{ex.start} ~ {ex.end}）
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
                            [{TEAM_EVENT_TYPE_MAP[ev.type]?.short || '行程'}] {ev.title}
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
                        className="flex items-center justify-between rounded-xs border border-line bg-subtle px-2.5 py-2"
                      >
                        <div>
                          <span className="font-extrabold text-ink">
                            {ath?.name || '選手'}
                          </span>
                          <span className="ml-1.5 rounded-xs bg-surface px-1.5 py-0.5 text-[0.625rem] font-bold text-track">
                            {lv.meta.label}
                          </span>
                          {lv.status === 'pending' && (
                            <span className="ml-1 rounded-xs bg-sand-tint px-1.5 py-0.5 text-[0.625rem] font-bold text-sand">
                              待核准
                            </span>
                          )}
                          <div className="mt-0.5 text-[0.6875rem] text-muted">
                            {lv.startDate} ~ {lv.endDate}
                            {lv.reason ? ` · ${lv.reason}` : ''}
                          </div>
                        </div>
                        <div className="flex items-center gap-1">
                          {lv.status === 'pending' && (
                            <button
                              type="button"
                              onClick={() => handleApproveLeave(lv.id)}
                              className="rounded-xs bg-turf px-2 py-1 text-[0.6875rem] font-bold text-white hover:opacity-90"
                            >
                              核准
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleCancelLeave(lv.id)}
                            className="rounded-xs border border-line bg-surface px-2 py-1 text-[0.6875rem] font-bold text-muted hover:border-track hover:text-track"
                          >
                            {lv.status === 'pending' ? '駁回' : '撤銷'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* 新增動作切換列 */}
                <div className="space-y-3 border-t border-line pt-3">
                  <div className="rounded-xs border border-line bg-paper px-2.5 py-1.5 text-[0.6875rem] font-bold text-muted">
                    新增項目將套用至：<strong className="text-track">{scopeBadgeText}</strong>
                  </div>

                  <div className="grid grid-cols-3 gap-1 rounded-xs border border-line bg-paper p-0.5 font-bold">
                    <button
                      type="button"
                      onClick={() => setActionTab('event')}
                      className={`py-1.5 rounded-xs ${
                        actionTab === 'event' ? 'bg-ink text-white' : 'text-ink'
                      }`}
                    >
                      事務／停練
                    </button>
                    <button
                      type="button"
                      onClick={() => setActionTab('meet')}
                      className={`py-1.5 rounded-xs ${
                        actionTab === 'meet' ? 'bg-ink text-white' : 'text-ink'
                      }`}
                    >
                      目標賽事
                    </button>
                    <button
                      type="button"
                      onClick={() => setActionTab('leave')}
                      className={`py-1.5 rounded-xs ${
                        actionTab === 'leave' ? 'bg-ink text-white' : 'text-ink'
                      }`}
                    >
                      登記請假
                    </button>
                  </div>

                  {actionTab === 'event' && (
                    <form onSubmit={handleAddEventOrExam} className="space-y-2">
                      <label className="block font-bold text-muted">
                        事務／行程類型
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
                          <option value="exam_week">段考／會考週（課表自動降量 70%）</option>
                        </select>
                      </label>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <label className="min-w-0 block font-bold text-muted">
                          名稱
                          <input
                            type="text"
                            value={evTitle}
                            onChange={(e) => setEvTitle(e.target.value)}
                            placeholder="例：物理治療、移訓、測驗"
                            className={INPUT_CLS}
                          />
                        </label>
                        <label className="block font-bold text-muted">
                          結束日期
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
                          備註（選填）
                          <input
                            type="text"
                            value={evNote}
                            onChange={(e) => setEvNote(e.target.value)}
                            placeholder="集合時間、防護重點或補充說明"
                            className={INPUT_CLS}
                          />
                        </label>
                      )}
                      <button
                        type="submit"
                        className="inline-flex min-h-9 w-full items-center justify-center gap-1 rounded-xs bg-track px-3 font-bold text-white hover:bg-track-dark"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        加入行事曆（{selectedAthleteIds.length > 0 ? `已選 ${selectedAthleteIds.length} 人` : scopeBadgeText}）
                      </button>
                    </form>
                  )}

                  {actionTab === 'meet' && (
                    <form onSubmit={handleAddMeet} className="space-y-2">
                      <label className="block font-bold text-muted">
                        賽事名稱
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
                          賽事等級
                          <select
                            value={meetPriority}
                            onChange={(e) => setMeetPriority(e.target.value)}
                            className={INPUT_CLS}
                          >
                            <option value="A">A 級目標主賽（雙週減量）</option>
                            <option value="B">B 級以賽代練（48h 避峰）</option>
                            <option value="C">C 級測驗／熱身賽</option>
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
                        className="inline-flex min-h-9 w-full items-center justify-center gap-1 rounded-xs bg-track px-3 font-bold text-white hover:bg-track-dark"
                      >
                        <Flag className="h-3.5 w-3.5" />
                        設為目標賽事（{selectedAthleteIds.length > 0 ? `已選 ${selectedAthleteIds.length} 人` : scopeBadgeText}）
                      </button>
                    </form>
                  )}

                  {actionTab === 'leave' && (
                    <form onSubmit={handleCreateLeave} className="space-y-2">
                      {selectedAthleteIds.length > 0 ? (
                        <div className="rounded-xs border border-track/40 bg-track-tint px-2.5 py-2 font-bold text-ink">
                          將批次為已選 <strong className="text-track">{selectedAthleteIds.length} 位選手</strong>登記請假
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
                          結束日期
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
                        事由／傷病部位（選填）
                        <input
                          type="text"
                          value={leaveReason}
                          onChange={(e) => setLeaveReason(e.target.value)}
                          placeholder="例：外縣市參賽公假、右腳踝扭傷復健"
                          className={INPUT_CLS}
                        />
                      </label>
                      <button
                        type="submit"
                        className="inline-flex min-h-9 w-full items-center justify-center gap-1 rounded-xs bg-ink px-3 font-bold text-white hover:opacity-90"
                      >
                        <UserMinus className="h-3.5 w-3.5 text-split" />
                        {selectedAthleteIds.length > 1
                          ? `批次登記 ${selectedAthleteIds.length} 人請假`
                          : '登記請假（自動連動點名與合規分母）'}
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
                ? `已更新所選 ${selectedAthleteIds.length} 位選手之專屬週期並同步至行事曆與排課`
                : '已更新年度週期區塊並同步至行事曆與排課'
            );
          }}
        />
      )}
    </div>
  );
}
