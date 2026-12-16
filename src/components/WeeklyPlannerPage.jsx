import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { normalizeWeeklyPlan } from '../data/defaultWeeklyPlan';
import {
  buildSheetPayloadFromTemplate,
  createWeeklySheet,
  detectAssignmentConflicts,
  findPreviousWeekSheetForAthletes,
  getAthleteIdsForSheet,
  getWeekStartMonday,
} from '../utils/weeklySheetsEngine';
import WeeklyTargetSelector from './weekly/WeeklyTargetSelector';
import WeeklySheetList from './weekly/WeeklySheetList';
import WeeklyDayEditor from './weekly/WeeklyDayEditor';
import WeeklyAudiencePreview from './weekly/WeeklyAudiencePreview';
import SeasonMacrocycleBanner from './weekly/SeasonMacrocycleBanner';
import { TrackMasthead } from './ui/TrackPrimitives';
import { usePeriodPlanner } from '../features/periodization/usePeriodPlanner';
import PeriodSetupCard from '../features/periodization/PeriodSetupCard';
import AdvisorPanel from '../features/periodization/AdvisorPanel';
import { resolvePlanWorkout } from '../features/workouts/planBlocks';

export default function WeeklyPlannerPage({
  weekStart: propWeekStart,
  onChangeWeekStart,
  trainingGroups = [],
  athletes = [],
  workouts = [],
  weeklySheets = [],
  weeklyAssignments = [],
  competitions = [],
  onSaveSheetAndAssignments,
  onDeleteSheet,
  onSplitAthlete,
  onOpenNewAthlete,
  onOpenEditAthlete,
  onOpenWorkoutDetail,
  onOpenCreateCustomWorkout,
  onGoAnalytics,
  onGoSettings,
  appConfig = null,
  onUpdateConfig,
  onSaveWorkout,
  showToast,
}) {
  const [activeDayIdx, setActiveDayIdx] = useState(0);
  const [localWeekStart, setLocalWeekStart] = useState(() => getWeekStartMonday());
  const weekStart = propWeekStart || localWeekStart;
  const setWeekStart = onChangeWeekStart || setLocalWeekStart;

  const weekSheets = useMemo(
    () => weeklySheets.filter((s) => s.weekStart === weekStart),
    [weeklySheets, weekStart]
  );

  const [activeSheetId, setActiveSheetId] = useState(null);
  const [isCreatingNew, setIsCreatingNew] = useState(false);
  const [selectedAthleteIds, setSelectedAthleteIds] = useState([]);
  const [draftPlan, setDraftPlan] = useState(() => buildSheetPayloadFromTemplate('clean_empty'));
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [conflictModal, setConflictModal] = useState(null); // { conflicts: [...] }

  // 切換週次時，自動選中該週第一張課表（若該週尚無課表則進入新建草稿模式）
  useEffect(() => {
    const sheetsInWeek = weeklySheets.filter((s) => s.weekStart === weekStart);
    if (sheetsInWeek.length > 0) {
      const first = sheetsInWeek[0];
      setActiveSheetId(first.id);
      setIsCreatingNew(false);
      setDraftPlan(normalizeWeeklyPlan(first.payload));
      setSelectedAthleteIds(getAthleteIdsForSheet(weeklyAssignments, first.id, weekStart));
      setHasUnsavedChanges(false);
    } else {
      setActiveSheetId(null);
      setIsCreatingNew(true);
      setDraftPlan(buildSheetPayloadFromTemplate('clean_empty'));
      setSelectedAthleteIds([]);
      setHasUnsavedChanges(false);
    }
    // 僅在切換週次時重設
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [weekStart]);

  const selectedAthletes = useMemo(
    () => athletes.filter((a) => selectedAthleteIds.includes(a.id)),
    [athletes, selectedAthleteIds]
  );

  const conflicts = useMemo(
    () =>
      detectAssignmentConflicts(
        weeklyAssignments,
        weekSheets,
        weekStart,
        isCreatingNew ? null : activeSheetId,
        selectedAthleteIds
      ),
    [weeklyAssignments, weekSheets, weekStart, isCreatingNew, activeSheetId, selectedAthleteIds]
  );

  const prevWeekSheet = useMemo(
    () =>
      findPreviousWeekSheetForAthletes(
        weeklySheets,
        weeklyAssignments,
        weekStart,
        selectedAthleteIds
      ),
    [weeklySheets, weeklyAssignments, weekStart, selectedAthleteIds]
  );

  const handleSelectExistingSheet = (sheet) => {
    setActiveSheetId(sheet.id);
    setIsCreatingNew(false);
    setDraftPlan(normalizeWeeklyPlan(sheet.payload));
    setSelectedAthleteIds(getAthleteIdsForSheet(weeklyAssignments, sheet.id, weekStart));
    setHasUnsavedChanges(false);
  };

  const handleStartNewSheet = () => {
    setActiveSheetId(null);
    setIsCreatingNew(true);
    // 保留目前未排課的人或維持使用者已勾選的人，讓流程零斷點
    setDraftPlan({
      ...buildSheetPayloadFromTemplate('clean_empty'),
      title: '新週訓練課表',
    });
    setHasUnsavedChanges(true);
    showToast?.('已開啟新課表草稿，請勾選對象並編排 7 天內容後發布');
  };

  const handleDraftChange = (nextPlan) => {
    setDraftPlan(nextPlan);
    setHasUnsavedChanges(true);
  };

  const planner = usePeriodPlanner({
    weekStart,
    plan: draftPlan,
    athletes: selectedAthletes,
    workouts,
    sheets: weeklySheets,
    assignments: weeklyAssignments,
    competitions,
    appConfig,
    onChangePlan: handleDraftChange,
  });

  /** 把週課表裡組合好的一堂存進課表庫，之後可以重複選 */
  const handleSaveContentAsWorkout = (blk) => {
    const workout = resolvePlanWorkout(blk, null);
    const phase = draftPlan.targetPhase || 'SPP';
    onSaveWorkout?.({
      ...workout,
      id: `custom-${Date.now()}`,
      code: String(workouts.length + 1).padStart(2, '0'),
      phases: [phase],
      groupIds: [...new Set(selectedAthletes.map((a) => a.groupId || 'distance'))],
      group_ids: [...new Set(selectedAthletes.map((a) => a.groupId || 'distance'))],
    });
  };

  const handleApplyTemplate = (templateId, label) => {
    const nextPayload = buildSheetPayloadFromTemplate(templateId);
    setDraftPlan(nextPayload);
    setHasUnsavedChanges(true);
    showToast?.(`已套用「${label}」至草稿`);
  };

  const handleCopyPreviousWeek = (prevSheet) => {
    // 內容沿用，階段與週次要依這一週重新算
    const { periodization: _old, ...cloned } = JSON.parse(JSON.stringify(normalizeWeeklyPlan(prevSheet.payload)));
    setDraftPlan({
      ...cloned,
      title: `${prevSheet.title}（延續微調）`,
    });
    setHasUnsavedChanges(true);
    showToast?.(`已複製上週課表《${prevSheet.title}》，請檢視後發布`);
  };

  const executePublish = async () => {
    const groupIds = Array.from(
      new Set(selectedAthletes.map((a) => a.groupId || 'distance'))
    );
    const inferredGroupId = groupIds.length === 1 ? groupIds[0] : null;
    const sheetPayload = createWeeklySheet({
      id: isCreatingNew ? null : activeSheetId,
      weekStart,
      title: draftPlan.title?.trim() || '本週訓練課表',
      groupId: inferredGroupId,
      targetPhase: draftPlan.targetPhase || 'SPP',
      phaseNote: draftPlan.phaseNote || '',
      payload: draftPlan,
    });

    const saved = await onSaveSheetAndAssignments?.({
      sheet: sheetPayload,
      athleteIds: selectedAthleteIds,
    });
    if (saved) {
      setActiveSheetId(saved.id);
      setIsCreatingNew(false);
      setHasUnsavedChanges(false);
    }
    setConflictModal(null);
  };

  const handlePublishClick = () => {
    if (selectedAthleteIds.length === 0) {
      showToast?.('請至少勾選 1 位選手作為排課對象', 'error');
      return;
    }
    if (conflicts.length > 0) {
      const athMap = new Map(athletes.map((a) => [a.id, a]));
      setConflictModal({
        conflicts: conflicts.map((c) => ({
          ...c,
          athleteName: athMap.get(c.athleteId)?.name || '選手',
        })),
      });
      return;
    }
    executePublish();
  };

  const handleSplitSingleAthlete = async (sheetId, athleteId) => {
    const newSheet = await onSplitAthlete?.(sheetId, athleteId);
    if (newSheet) {
      setActiveSheetId(newSheet.id);
      setIsCreatingNew(false);
      setDraftPlan(normalizeWeeklyPlan(newSheet.payload));
      setSelectedAthleteIds([athleteId]);
      setHasUnsavedChanges(false);
    }
  };

  const handleDeleteExistingSheet = async (sheetId) => {
    await onDeleteSheet?.(sheetId);
    if (activeSheetId === sheetId) {
      const remaining = weekSheets.filter((s) => s.id !== sheetId);
      if (remaining.length > 0) {
        handleSelectExistingSheet(remaining[0]);
      } else {
        handleStartNewSheet();
      }
    }
  };

  return (
    <div className="space-y-4">
      <TrackMasthead
        kicker={`WEEKLY DISPATCH // WEEK OF ${weekStart}`}
        title="週課表編排與多選指派"
        subtitle="四步動線：選週次與對象 → 編排 7 天課表 → 對照個人配速／配重 → 發布與週中同步／拆出微調"
        mark="track"
      />

      {/* 模組 5：年度／學期大週期甘特圖與賽前 2 週減量導引 */}
      <SeasonMacrocycleBanner
        weekStart={weekStart}
        competitions={competitions}
        onSelectWeekStart={setWeekStart}
        onGoSettings={onGoSettings}
      />

      {/* 步驟 1：週次切換 ＋ 全隊已排／未排總覽 ＋ 任意多選／組別快選對象 */}
      <WeeklyTargetSelector
        weekStart={weekStart}
        onChangeWeekStart={setWeekStart}
        trainingGroups={trainingGroups}
        athletes={athletes}
        weekSheets={weekSheets}
        assignments={weeklyAssignments}
        activeSheetId={isCreatingNew ? null : activeSheetId}
        selectedAthleteIds={selectedAthleteIds}
        onChangeSelectedAthleteIds={(ids) => {
          setSelectedAthleteIds(ids);
          setHasUnsavedChanges(true);
        }}
        onCreateNewSheet={handleStartNewSheet}
        onOpenNewAthlete={onOpenNewAthlete}
      />

      {/* 本週已建立課表切換列 ＋ 單人拆出獨立微調 */}
      <WeeklySheetList
        weekStart={weekStart}
        weekSheets={weekSheets}
        assignments={weeklyAssignments}
        athletes={athletes}
        activeSheetId={activeSheetId}
        isCreatingNew={isCreatingNew}
        onSelectSheet={handleSelectExistingSheet}
        onCreateNewSheet={handleStartNewSheet}
        onDeleteSheet={handleDeleteExistingSheet}
        onSplitAthlete={handleSplitSingleAthlete}
      />

      <PeriodSetupCard
        key={`${weekStart}-${activeSheetId || 'new'}`}
        planner={planner}
        athleteCount={selectedAthletes.length}
        hasSessions={planner.hasContent}
        onSaveSettings={(next) => onUpdateConfig?.({ period_settings: next }, { silent: true })}
        onAddMeet={(meet) =>
          onUpdateConfig?.({
            competitions: [...competitions, { id: `meet-${Date.now()}`, location: '', priority: 'A', ...meet }].sort((a, b) => String(a.date).localeCompare(String(b.date))),
          })
        }
        showToast={showToast}
      />

      <div className={planner.read.slots.length ? 'grid grid-cols-1 items-start gap-4 lg:grid-cols-[18.5rem_minmax(0,1fr)]' : ''}>
      <AdvisorPanel planner={planner} activeDay={activeDayIdx} onSelectDay={setActiveDayIdx} />
      {/* 步驟 2 + 步驟 4：為已勾選對象編排 7 天課表與發布 */}
      <WeeklyDayEditor
        draftPlan={draftPlan}
        onChangeDraftPlan={handleDraftChange}
        selectedAthletes={selectedAthletes}
        workouts={workouts}
        prevWeekSheet={prevWeekSheet}
        hasUnsavedChanges={hasUnsavedChanges}
        conflictCount={conflicts.length}
        onApplyTemplate={handleApplyTemplate}
        onCopyPreviousWeek={handleCopyPreviousWeek}
        onPublish={handlePublishClick}
        onOpenCreateCustomWorkout={onOpenCreateCustomWorkout}
        onSaveWorkout={handleSaveContentAsWorkout}
        activeDayIdx={activeDayIdx}
        onChangeActiveDay={setActiveDayIdx}
      />
      </div>

      {/* 步驟 3：即時對照所選選手群個人配速／1RM 配重 */}
      <WeeklyAudiencePreview
        draftPlan={draftPlan}
        selectedAthletes={selectedAthletes}
        workouts={workouts}
        onOpenWorkoutDetail={onOpenWorkoutDetail}
        onOpenEditAthlete={onOpenEditAthlete}
        onGoAnalytics={onGoAnalytics}
        showToast={showToast}
      />

      {/* 步驟 4 覆蓋提醒防呆彈窗 */}
      {conflictModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/65 p-4">
          <div className="w-full max-w-md field-sheet overflow-hidden">
            <div className="track-lane-bar" />
            <div className="px-5 py-3.5 bg-ink text-white flex items-center justify-between">
              <div className="flex items-center gap-2 font-bold text-sm">
                <AlertTriangle className="w-4 h-4 text-split" />
                <span>覆蓋既有週課表確認提醒</span>
              </div>
              <button
                type="button"
                onClick={() => setConflictModal(null)}
                className="p-1 rounded-xs hover:bg-white/15"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3 text-xs text-muted leading-relaxed bg-surface">
              <p className="font-semibold text-ink">
                以下選手本週已歸屬其他課表。每位選手同一週僅會生效一份課表，確定要改指派至
                <strong className="text-track">
                  《{draftPlan.title || '本週訓練課表'}》
                </strong>
                嗎？
              </p>
              <ul className="space-y-1.5 bg-sand-tint border border-sand/40 rounded-xs p-3">
                {conflictModal.conflicts.map((c) => (
                  <li key={c.athleteId} className="font-bold text-sand">
                    • {c.athleteName} 本週已歸屬《{c.currentSheetTitle}》
                  </li>
                ))}
              </ul>
            </div>

            <div className="px-5 py-3 bg-paper border-t border-line flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setConflictModal(null)}
                className="px-3.5 h-9 rounded-xs border border-line bg-surface text-xs font-bold text-ink hover:bg-subtle"
              >
                先返回調整勾選
              </button>
              <button
                type="button"
                onClick={executePublish}
                className="px-4 h-9 rounded-xs bg-track hover:bg-track-dark text-white text-xs font-bold"
              >
                確認改指派並發布
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
