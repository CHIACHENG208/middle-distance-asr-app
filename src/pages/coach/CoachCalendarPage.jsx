import { useMemo, useState } from 'react';
import { useArrival } from '../../hooks/useArrival';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useApp } from '../../contexts/AppContext';
import CalendarScopeBar from '../../features/calendar/CalendarScopeBar';
import DayAddForms from '../../features/calendar/DayAddForms';
import DayAgenda from '../../features/calendar/DayAgenda';
import MonthGrid from '../../features/calendar/MonthGrid';
import SeasonGantt from '../../features/calendar/SeasonGantt';
import useCalendarActions from '../../features/calendar/useCalendarActions';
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
  buildMonthCalendarGrid,
  formatYearMonth,
  parseYearMonth,
  shiftYearMonth,
} from '../../features/calendar/calendarModel';
import { buildSeasonIcs, downloadIcsFile } from '../../features/calendar/icsExporter';
import { useLeaveLogs } from '../../services/leaveService';
import { getMondayDateKey, todayTaipei } from '../../utils/taipeiDate';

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

  const { form, set, actions } = useCalendarActions({
    startIso, selectedDate, groupId, selectedAthleteIds, scopeText: scopeBadgeText, athletes, athleteMap,
    competitions, examWeeks, teamEvents, updateAppConfig, reloadLeaves, showToast,
  });

  useArrival('calendar', ({ add, athleteId }) => {
    setViewMode('month');
    if (add) setActionTab(add);
    if (athleteId) {
      setSelectedAthleteIds([]); // 已經勾了別人的話，會變成幫那些人請假
      set({ leaveAthleteId: athleteId });
    }
  });

  const handleSelectDay = (dateIso) => {
    setSelectedDate(dateIso);
    set({ evEndDate: dateIso, leaveEndDate: dateIso });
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
        <SeasonGantt weeks={ganttMacro.weeks} custom={periodSettings.phaseMode === 'custom'} sheetsByWeek={sheetsByWeek} onOpenWeek={handleOpenWeeklyPlanner} />
      ) : (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
          <MonthGrid
            year={year}
            month={month}
            grid={grid}
            dayPlans={dayPlans}
            athleteMap={athleteMap}
            selectedDate={selectedDate}
            onShiftMonth={handleShiftMonth}
            onToday={handleJumpToday}
            onOpenWeek={handleOpenWeeklyPlanner}
            onSelectDay={handleSelectDay}
          />

          <aside data-guide="day" className="field-sheet space-y-4 p-4 text-xs xl:col-span-4" id="calendar-day">
            {selectedCell && (
              <>
                <DayAgenda
                  cell={selectedCell}
                  plans={selectedPlans}
                  dayIndex={selectedDayIndex}
                  athleteMap={athleteMap}
                  todayIso={todayIso}
                  pickedCount={selectedAthleteIds.length}
                  scopeText={scopeBadgeText}
                  actions={actions}
                  onOpenWeek={handleOpenWeeklyPlanner}
                />
                <DayAddForms
                  tab={actionTab}
                  onTab={setActionTab}
                  form={form}
                  set={set}
                  actions={actions}
                  athletes={athletes}
                  selectedDate={selectedDate}
                  pickedCount={selectedAthleteIds.length}
                  scopeText={scopeBadgeText}
                />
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
            const saved = await updateAppConfig({
              period_settings: { ...periodSettings, ...patch },
            });
            if (saved === false) return; // 沒存到：視窗留著，不用重填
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
