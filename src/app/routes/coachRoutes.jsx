// 教練端需要接資料的頁面：從 useApp() 拿資料，轉成頁面要的 props
import { useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useApp } from '../../contexts/AppContext';
import CoachEventBests from '../../features/athlete-progress/CoachEventBests';
import FocusBar from '../../features/team-first/FocusBar';
import { personPath, useFocusAthlete } from '../../features/team-first/useFocusAthlete';
import {
  AnalyticsPage,
  MetricsDashboard,
  MetricsGlossary,
  TeamAnalyticsPage,
  TeamMonitorPage,
  WeeklyPlannerPage,
} from '../lazyPages';

export function CoachWeeklyRoute() {
  const {
    trainingGroups,
    athletes,
    workouts,
    weeklySheets,
    weeklyAssignments,
    activeWeekStart,
    setActiveWeekStart,
    saveWeeklySheetAndAssignments,
    deleteWeeklySheet,
    splitAthleteFromWeeklySheet,
    setAthleteModalState,
    setDetailState,
    setWorkoutEditorState,
    appConfig,
    updateAppConfig,
    handleSaveWorkout,
    showToast,
  } = useApp();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();

  return (
    <WeeklyPlannerPage
      focusAthleteId={params.get('who') || ''}
      focusOnly={params.get('only') === '1'}
      focusSheetId={params.get('sheet') || ''}
      onFocusDone={() => setParams({}, { replace: true })}
      weekStart={activeWeekStart}
      onChangeWeekStart={setActiveWeekStart}
      trainingGroups={trainingGroups}
      athletes={athletes}
      workouts={workouts}
      weeklySheets={weeklySheets}
      weeklyAssignments={weeklyAssignments}
      competitions={appConfig?.competitions || []}
      onSaveSheetAndAssignments={saveWeeklySheetAndAssignments}
      onDeleteSheet={deleteWeeklySheet}
      onSplitAthlete={splitAthleteFromWeeklySheet}
      onOpenNewAthlete={() => setAthleteModalState({ open: true, athlete: null })}
      onOpenEditAthlete={(ath) => setAthleteModalState({ open: true, athlete: ath })}
      onOpenWorkoutDetail={(workoutId, readinessOverride) =>
        setDetailState({ workoutId, readinessOverride })
      }
      onOpenCreateCustomWorkout={(options = {}) => setWorkoutEditorState({ open: true, workout: null, ...options })}
      onGoAnalytics={() => navigate('/coach/analytics')}
      onGoSettings={() => navigate('/coach/calendar')}
      appConfig={appConfig}
      onUpdateConfig={updateAppConfig}
      onSaveWorkout={handleSaveWorkout}
      showToast={showToast}
    />
  );
}

export function CoachAnalyticsRoute() {
  const {
    weeklyPlan,
    weeklyHistory,
    weeklySheets,
    weeklyAssignments,
    appConfig,
    updateAppConfig,
    athletes,
    trainingGroups,
    workouts,
    handleSaveCurrentToHistory,
    handleDeleteHistoryItem,
    handleLoadHistoryToEditor,
    loadFullHistoryForAthlete,
  } = useApp();
  const navigate = useNavigate();
  const focus = useFocusAthlete();
  const selectedAthleteId = focus.athlete?.id;

  useEffect(() => {
    if (selectedAthleteId) loadFullHistoryForAthlete?.(selectedAthleteId);
  }, [selectedAthleteId, loadFullHistoryForAthlete]);

  if (!focus.athlete) return <TeamAnalyticsPage group={focus.group} onGroup={focus.setGroup} onOpen={focus.openAthlete} onGoWeekly={() => navigate('/coach/weekly')} />;
  if (!focus.ready) return null;

  return (
    <div className="space-y-3">
      <FocusBar athlete={focus.athlete} athletes={athletes} groups={trainingGroups} onBack={focus.backToTeam} onSwitch={focus.switchAthlete} />
    <AnalyticsPage
      currentWeeklyPlan={weeklyPlan}
      weeklyHistory={weeklyHistory}
      weeklySheets={weeklySheets}
      weeklyAssignments={weeklyAssignments}
      thresholds={appConfig.thresholds}
      chartPresets={appConfig.chart_presets}
      onUpdateChartPresets={(partial) =>
        updateAppConfig(
          { chart_presets: { ...(appConfig.chart_presets || {}), ...partial } },
          { silent: true }
        )
      }
      athletes={athletes}
      selectedAthleteId={selectedAthleteId}
      workouts={workouts}
      onSaveCurrentToHistory={handleSaveCurrentToHistory}
      onDeleteHistoryItem={handleDeleteHistoryItem}
      onLoadHistoryToEditor={(plan, label) => {
        handleLoadHistoryToEditor(plan, label);
        navigate('/coach/weekly');
      }}
      onGoToWeeklyEditor={() => navigate('/coach/weekly')}
    />
    </div>
  );
}

export function CoachMonitorRoute() {
  const {
    athletes,
    trainingGroups,
    currentAthlete,
    currentMetrics,
    appConfig,
    updateAppConfig,
    handleInlineUpdateAthlete,
    handleAddManualTrainingLog,
    handleDeleteTrainingLog,
    importAthleteCsvLogs,
    setReadiness,
    syncAthleteGarmin,
    syncingAthleteId,
    loadFullHistoryForAthlete,
    showToast,
  } = useApp();
  const navigate = useNavigate();
  const focus = useFocusAthlete();

  useEffect(() => {
    if (focus.athlete?.id) loadFullHistoryForAthlete?.(focus.athlete.id);
  }, [focus.athlete?.id, loadFullHistoryForAthlete]);

  if (!focus.athlete) return <TeamMonitorPage group={focus.group} onGroup={focus.setGroup} onOpen={focus.openAthlete} />;
  if (!focus.ready) return null;

  return (
    <div className="space-y-3">
      <FocusBar athlete={focus.athlete} athletes={athletes} groups={trainingGroups} onBack={focus.backToTeam} onSwitch={focus.switchAthlete} />
    <CoachEventBests athlete={focus.athlete} />
    <MetricsDashboard
      athlete={currentAthlete}
      masMetrics={currentMetrics}
      thresholds={appConfig.thresholds}
      uiMode={appConfig.ui_mode || 'simple'}
      chartPresets={appConfig.chart_presets}
      onUpdateChartPresets={(partial) =>
        updateAppConfig(
          { chart_presets: { ...(appConfig.chart_presets || {}), ...partial } },
          { silent: true }
        )
      }
      onUpdateAthlete={handleInlineUpdateAthlete}
      onAddTrainingLog={handleAddManualTrainingLog}
      onDeleteTrainingLog={handleDeleteTrainingLog}
      onImportCsvLogs={importAthleteCsvLogs}
      onApplyFatigued={() => {
        setReadiness('fatigued');
        navigate(personPath('/coach/workouts', currentAthlete.id));
        showToast('已改成減量課表');
      }}
      onSyncGarmin={() => syncAthleteGarmin(currentAthlete.id, 14)}
      isSyncing={syncingAthleteId === currentAthlete?.id}
      showToast={showToast}
    />
    </div>
  );
}

export function CoachGlossaryRoute() {
  const { currentAthlete, appConfig } = useApp();
  return <MetricsGlossary athlete={currentAthlete} thresholds={appConfig.thresholds} showScoreStandard showSessionRules />;
}
