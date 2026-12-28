import React, { Suspense, lazy, useEffect, useMemo } from 'react';
import { nextWorkoutCode } from './features/workouts/nextCode';
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useNavigate,
  useSearchParams,
} from 'react-router-dom';
import { AlertTriangle, Check } from 'lucide-react';
import { AppProvider, useApp } from './contexts/AppContext';
import { calculateWorkoutPrescription } from './engine/paceCalculator';
import { applyFontPreset, loadSavedFontPreset } from './theme/fontPresets';
import AthleteLayout from './layouts/AthleteLayout';
import LoginPage from './pages/LoginPage';
import AthleteTodayPage from './pages/athlete/AthleteTodayPage';
import AthleteQuickCheckinPage from './pages/athlete/AthleteQuickCheckinPage';
import AthletePreCheckPage from './pages/athlete/AthletePreCheckPage';
import AthleteWeeklyPlanPage from './pages/athlete/AthleteWeeklyPlanPage';
import PwaInstallModal from './components/PwaInstallModal';
import WorkoutDetailModal from './components/WorkoutDetailModal';
import { ConfirmDialogHost } from './components/common/ConfirmDialog';
import FocusBar from './features/team-first/FocusBar';
import CoachEventBests from './features/athlete-progress/CoachEventBests';
import { personPath, useFocusAthlete } from './features/team-first/useFocusAthlete';
import { NO_ATHLETE } from './features/team-first/noAthlete';

// P2 路由與重型元件懶載入（大幅縮小學生手機端首次下載體積）
const CoachLayout = lazy(() => import('./layouts/CoachLayout'));
const TeamOverviewPage = lazy(() => import('./pages/coach/TeamOverviewPage'));
const CheckinTrackingPage = lazy(() => import('./features/checkin-tracking/CheckinTrackingPage'));
const JournalPage = lazy(() => import('./features/journal/JournalPage'));
const CoachCalendarPage = lazy(() => import('./pages/coach/CoachCalendarPage'));
const WorkoutManagerPage = lazy(() => import('./pages/coach/WorkoutManagerPage'));
const CoachWebSettingsPage = lazy(() => import('./pages/coach/CoachWebSettingsPage'));
const SiteCopyEditorPage = lazy(() => import('./features/site-copy/editor/SiteCopyEditorPage'));
const AthleteCopyEditorPage = lazy(() => import('./features/site-copy/editor/AthleteCopyEditorPage'));
const AthleteRecordsPage = lazy(() => import('./pages/athlete/AthleteRecordsPage'));
const AthleteRacePage = lazy(() => import('./pages/athlete/AthleteRacePage'));
const AthleteTeamBestsPage = lazy(() => import('./pages/athlete/AthleteTeamBestsPage'));
const BatchTestingPage = lazy(() => import('./pages/coach/BatchTestingPage'));
const TechnicalTrainingPage = lazy(() => import('./pages/coach/TechnicalTrainingPage'));
const CompetitionResultsPage = lazy(() => import('./pages/coach/CompetitionResultsPage'));
const CoachRaceRosterPage = lazy(() => import('./features/race-day/coach/CoachRaceRosterPage'));
const TeamMonitorPage = lazy(() => import('./features/team-first/TeamMonitorPage'));
const TeamAnalyticsPage = lazy(() => import('./features/team-first/TeamAnalyticsPage'));
const WeeklyPlannerPage = lazy(() => import('./components/WeeklyPlannerPage'));
const AnalyticsPage = lazy(() => import('./components/AnalyticsPage'));
const MetricsDashboard = lazy(() => import('./components/MetricsDashboard'));
const MetricsGlossary = lazy(() => import('./components/MetricsGlossary'));
const AthleteModal = lazy(() => import('./components/AthleteModal'));
const ConsentStatusModal = lazy(() => import('./components/ConsentStatusModal'));
const LegalPage = lazy(() => import('./pages/LegalPage'));
const WorkoutEditorModal = lazy(() => import('./components/WorkoutEditorModal'));
const SyncAuditDrawer = lazy(() => import('./components/SyncAuditDrawer'));
const LayoutStudioDrawer = lazy(() => import('./components/LayoutStudioDrawer'));

function RouteLoadingFallback() {
  return (
    <div className="min-h-[40vh] flex items-center justify-center text-xs font-bold text-muted">
      頁面載入中...
    </div>
  );
}

function CoachWeeklyRoute() {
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

function CoachAnalyticsRoute() {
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

function CoachMonitorRoute() {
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

function CoachGlossaryRoute() {
  const { currentAthlete, appConfig } = useApp();
  return <MetricsGlossary athlete={currentAthlete} thresholds={appConfig.thresholds} showScoreStandard showSessionRules />;
}

function AthleteAnalyticsRoute() {
  const { currentAthlete } = useApp();
  return <AthleteRecordsPage key={currentAthlete?.id} />;
}

function AthleteGlossaryRoute() {
  const { currentAthlete, appConfig } = useApp();
  return <MetricsGlossary athlete={currentAthlete} thresholds={appConfig.thresholds} />;
}

class AppErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <div className="min-h-screen bg-paper text-ink flex items-center justify-center p-6">
          <div className="w-full max-w-md field-sheet overflow-hidden">
            <div className="track-lane-bar" />
            <div className="p-6 space-y-4">
              <div className="text-[0.6875rem] font-bold text-track">
                系統異常復原
              </div>
              <h1 className="font-editorial-title text-xl font-bold text-ink">
                頁面發生暫時性渲染異常
              </h1>
              <p className="text-xs text-muted leading-relaxed">
                錯誤訊息：{String(this.state.error?.message || '未知錯誤')}
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => window.location.reload()}
                  className="px-4 h-10 rounded-xs bg-track hover:bg-track-dark text-white text-xs font-bold"
                >
                  立即重新整理
                </button>
                <button
                  type="button"
                  onClick={() => {
                    try {
                      window.localStorage.clear();
                      window.sessionStorage.clear();
                    } catch {
                      // ignore
                    }
                    window.location.href = '/login';
                  }}
                  className="px-4 h-10 rounded-xs border border-line bg-surface hover:bg-subtle text-ink text-xs font-bold"
                >
                  清除本機暫存並回登入頁
                </button>
              </div>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function AppShell() {
  const {
    session,
    coachProfile,
    authLoading,
    siteTitle,
    trainingGroups,
    athletes,
    workouts,
    currentAthlete,
    readiness,
    toast,
    showToast,
    pwa,
    athleteModalState,
    setAthleteModalState,
    consentModalAthlete,
    setConsentModalAthlete,
    handleAthleteLifecycleChanged,
    detailState,
    setDetailState,
    workoutEditorState,
    setWorkoutEditorState,
    pwaModalOpen,
    setPwaModalOpen,
    handleSaveAthlete,
    handleDeleteAthlete,
    handleCoachResetAthletePin,
    handleSaveWorkout,
    handleDeleteWorkout,
    appConfig,
    updateAppConfig,
    syncingAthleteId,
    syncAthleteGarmin,
    syncAuditDrawerOpen,
    setSyncAuditDrawerOpen,
    activeSyncAuditReport,
    setActiveSyncAuditReport,
    syncAuditHistory,
    handleRemoveAuditItems,
    handleEditAuditItem,
    handleForceImportAuditItem,
    layoutStudioOpen,
    setLayoutStudioOpen,
  } = useApp();

  const activePrescription = useMemo(() => {
    if (!detailState?.workoutId) return null;
    const found = workouts.find((w) => w.id === detailState.workoutId);
    if (!found) return null;
    return calculateWorkoutPrescription(
      detailState.team ? NO_ATHLETE : currentAthlete,
      found,
      detailState.readinessOverride || (detailState.team ? 'normal' : readiness)
    );
  }, [detailState, workouts, currentAthlete, readiness]);

  const nextCode = useMemo(() => nextWorkoutCode(workouts), [workouts]);

  // 啟動與雲端設定同步時即時套用 3 套田徑字體排印方案
  useEffect(() => {
    const cloudPreset = appConfig?.coach_ui_layout?.fontPreset;
    applyFontPreset(cloudPreset || loadSavedFontPreset());
  }, [appConfig?.coach_ui_layout?.fontPreset]);

  if (authLoading) {
    return (
      <div className="min-h-screen bg-ink text-white flex items-center justify-center text-sm font-bold">
        系統載入中...
      </div>
    );
  }

  return (
    <>
      {toast && (
        <div
          role={toast.type === 'error' ? 'alert' : 'status'}
          className={`no-print fixed w-max ${/^\/(coach|athlete)/.test(window.location.pathname) ? 'bottom-[calc(5.25rem+env(safe-area-inset-bottom,0px))]' : 'bottom-8'} max-w-[calc(100vw-2rem)] lg:bottom-5 left-1/2 -translate-x-1/2 z-[60] px-4 py-2.5 rounded-full shadow-lg text-sm font-bold flex items-center gap-2 ${
            toast.type === 'error'
              ? 'bg-track text-white'
              : 'bg-ink text-white'
          }`}
        >
          {toast.type === 'error' ? <AlertTriangle className="h-4 w-4 shrink-0" /> : <Check className="h-4 w-4 shrink-0 text-split" />}
          <span>{toast.msg}</span>
        </div>
      )}

      <Suspense fallback={<RouteLoadingFallback />}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/legal" element={<LegalPage />} />

          {/* 教練端全寬路由保護 (/coach/*) */}
          <Route
            path="/coach"
            element={
              !session ? (
                <Navigate to="/login" replace />
              ) : session.role === 'coach' ? (
                <CoachLayout />
              ) : (
                <Navigate to="/athlete/today" replace />
              )
            }
          >
            <Route index element={<Navigate to="/coach/overview" replace />} />
            <Route path="overview" element={<TeamOverviewPage />} />
            <Route path="tracking" element={<CheckinTrackingPage />} />
            <Route path="journal" element={<JournalPage />} />
            <Route path="calendar" element={<CoachCalendarPage />} />
            <Route path="workouts" element={<WorkoutManagerPage />} />
            <Route path="weekly" element={<CoachWeeklyRoute />} />
            <Route path="testing" element={<BatchTestingPage />} />
            <Route path="technical" element={<TechnicalTrainingPage />} />
            <Route path="results" element={<CompetitionResultsPage />} />
            <Route path="raceday" element={<CoachRaceRosterPage />} />
            <Route path="analytics" element={<CoachAnalyticsRoute />} />
            <Route path="monitor" element={<CoachMonitorRoute />} />
            <Route path="glossary" element={<CoachGlossaryRoute />} />
            <Route path="settings" element={<CoachWebSettingsPage />} />
            <Route path="copy" element={<SiteCopyEditorPage />} />
            <Route path="athlete-copy" element={<AthleteCopyEditorPage />} />
          </Route>

          {/* 選手端手機介面路由 (/athlete/*，5 大分頁，教練亦可使用預覽模式檢視) */}
          <Route
            path="/athlete"
            element={session ? <AthleteLayout /> : <Navigate to="/login" replace />}
          >
            <Route index element={<Navigate to="/athlete/today" replace />} />
            <Route path="today" element={<AthleteTodayPage />} />
            <Route path="plan" element={<AthleteWeeklyPlanPage />} />
            <Route path="checkin" element={<AthleteQuickCheckinPage />} />
            <Route path="precheck" element={<AthletePreCheckPage />} />
            <Route path="race" element={<AthleteRacePage />} />
            <Route path="team" element={<AthleteTeamBestsPage />} />
            <Route path="analytics" element={<AthleteAnalyticsRoute />} />
            <Route path="glossary" element={<AthleteGlossaryRoute />} />
          </Route>

          {/* 依登入角色自動導向預設首頁 */}
          <Route
            path="*"
            element={
              <Navigate
                to={
                  !session
                    ? '/login'
                    : session.role === 'coach'
                      ? '/coach/overview'
                      : '/athlete/today'
                }
                replace
              />
            }
          />
        </Routes>
      </Suspense>

      {/* 共用彈窗（選手資料、課表詳細、課表編輯、PWA 安裝引導） */}
      <Suspense fallback={null}>
        {athleteModalState.open && (
          <AthleteModal
            athlete={athleteModalState.athlete}
            trainingGroups={trainingGroups}
            canDelete={athletes.length > 1}
            onSave={handleSaveAthlete}
            onDelete={handleDeleteAthlete}
            onResetPin={handleCoachResetAthletePin}
            onOpenConsentModal={(ath) => setConsentModalAthlete(ath)}
            onClose={() => setAthleteModalState({ open: false, athlete: null })}
          />
        )}

        {consentModalAthlete && (
          <ConsentStatusModal
            open={Boolean(consentModalAthlete)}
            athlete={consentModalAthlete}
            coachProfile={coachProfile}
            onClose={() => setConsentModalAthlete(null)}
            onAthleteLifecycleChanged={handleAthleteLifecycleChanged}
            showToast={showToast}
          />
        )}

        {workoutEditorState.open && (
          <WorkoutEditorModal
            workout={workoutEditorState.workout}
            workouts={workouts}
            athletes={athletes}
            currentAthlete={currentAthlete}
            trainingGroups={trainingGroups}
            nextCode={nextCode}
            roles={workoutEditorState.roles}
            onSave={(saved) => {
              handleSaveWorkout(saved);
              workoutEditorState.onSaved?.(saved.id); // 從週課表進來的，存好直接放回那一格
            }}
            onClose={() => setWorkoutEditorState({ open: false, workout: null })}
          />
        )}

        {syncAuditDrawerOpen && (
          <SyncAuditDrawer
            open={syncAuditDrawerOpen}
            onClose={() => setSyncAuditDrawerOpen(false)}
            auditReport={activeSyncAuditReport}
            auditHistory={syncAuditHistory}
            onSelectAuditHistory={(hist) =>
              setActiveSyncAuditReport({
                id: hist.id,
                athleteId: hist.athlete_id || currentAthlete?.id,
                athleteName:
                  athletes.find((a) => a.id === hist.athlete_id)?.name || currentAthlete?.name,
                dateRange: hist.date_range,
                syncedAt: hist.synced_at,
                items: Array.isArray(hist.items) ? hist.items : [],
              })
            }
            onRemoveItems={handleRemoveAuditItems}
            onEditItem={handleEditAuditItem}
            onForceImportItem={handleForceImportAuditItem}
            onResync={
              activeSyncAuditReport?.athleteId || currentAthlete?.id
                ? () => syncAthleteGarmin(activeSyncAuditReport?.athleteId || currentAthlete.id)
                : undefined
            }
            syncing={Boolean(syncingAthleteId)}
          />
        )}

        {layoutStudioOpen && (
          <LayoutStudioDrawer
            open={layoutStudioOpen}
            onClose={() => setLayoutStudioOpen(false)}
            appConfig={appConfig}
            onUpdateConfig={(partial) => updateAppConfig(partial, { silent: true })}
          />
        )}
      </Suspense>

      {activePrescription && (
        <WorkoutDetailModal
          prescription={activePrescription}
          athletes={athletes}
          readiness={readiness}
          onClose={() => setDetailState(null)}
          onEdit={(w) => {
            setDetailState(null);
            setWorkoutEditorState({ open: true, workout: w });
          }}
          onClone={(w) => {
            setDetailState(null);
            const cloned = { ...w, id: undefined, code: undefined, name: `${w.name} (副本)` };
            setWorkoutEditorState({ open: true, workout: cloned });
          }}
          onDelete={handleDeleteWorkout}
          onSwitchToRecovery={() => setDetailState({ workoutId: 'w14' })}
        />
      )}

      {pwaModalOpen && (
        <PwaInstallModal
          siteTitle={siteTitle}
          isOnline={pwa.isOnline}
          isStandalone={pwa.isStandalone}
          offlineReady={pwa.offlineReady}
          isIos={pwa.isIos}
          canPromptInstall={pwa.canPromptInstall}
          onPromptInstall={async () => {
            const res = await pwa.promptNativeInstall();
            if (res.outcome === 'accepted') {
              setPwaModalOpen(false);
              showToast('已啟動桌面捷徑安裝');
            }
          }}
          onClose={() => setPwaModalOpen(false)}
        />
      )}
      <ConfirmDialogHost />
    </>
  );
}

export default function App() {
  return (
    <AppErrorBoundary>
      <AppProvider>
        <BrowserRouter>
          <AppShell />
        </BrowserRouter>
      </AppProvider>
    </AppErrorBoundary>
  );
}
