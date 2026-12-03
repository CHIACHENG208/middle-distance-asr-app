import React, { useMemo } from 'react';
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useNavigate,
} from 'react-router-dom';
import { Check } from 'lucide-react';
import { AppProvider, useApp } from './contexts/AppContext';
import { calculateWorkoutPrescription } from './engine/paceCalculator';
import CoachLayout from './layouts/CoachLayout';
import AthleteLayout from './layouts/AthleteLayout';
import LoginPage from './pages/LoginPage';
import TeamOverviewPage from './pages/coach/TeamOverviewPage';
import WorkoutManagerPage from './pages/coach/WorkoutManagerPage';
import CoachWebSettingsPage from './pages/coach/CoachWebSettingsPage';
import AthleteTodayPage from './pages/athlete/AthleteTodayPage';
import AthleteQuickCheckinPage from './pages/athlete/AthleteQuickCheckinPage';
import AthleteWeeklyPlanPage from './pages/athlete/AthleteWeeklyPlanPage';
import AnalyticsPage from './components/AnalyticsPage';
import AthleteModal from './components/AthleteModal';
import MetricsDashboard from './components/MetricsDashboard';
import MetricsGlossary from './components/MetricsGlossary';
import PwaInstallModal from './components/PwaInstallModal';
import SyncAuditDrawer from './components/SyncAuditDrawer';
import LayoutStudioDrawer from './components/LayoutStudioDrawer';
import WeeklyPlannerPage from './components/WeeklyPlannerPage';
import WorkoutDetailModal from './components/WorkoutDetailModal';
import WorkoutEditorModal from './components/WorkoutEditorModal';

function CoachWeeklyRoute() {
  const {
    weeklyPlan,
    setWeeklyPlan,
    athletes,
    selectedAthleteId,
    setSelectedAthleteId,
    setAthleteModalState,
    workouts,
    setDetailState,
    setWorkoutEditorState,
    handleSaveCurrentToHistory,
    showToast,
  } = useApp();
  const navigate = useNavigate();

  return (
    <WeeklyPlannerPage
      weeklyPlan={weeklyPlan}
      onChangeWeeklyPlan={setWeeklyPlan}
      athletes={athletes}
      selectedAthleteId={selectedAthleteId}
      onSelectAthlete={setSelectedAthleteId}
      onOpenNewAthlete={() => setAthleteModalState({ open: true, athlete: null })}
      onOpenEditAthlete={(ath) => setAthleteModalState({ open: true, athlete: ath })}
      workouts={workouts}
      onOpenWorkoutDetail={(workoutId, readinessOverride) =>
        setDetailState({ workoutId, readinessOverride })
      }
      onOpenCreateCustomWorkout={() => setWorkoutEditorState({ open: true, workout: null })}
      onArchiveAndGoAnalytics={() => {
        handleSaveCurrentToHistory();
        navigate('/coach/analytics');
      }}
      showToast={showToast}
    />
  );
}

function CoachAnalyticsRoute() {
  const {
    weeklyPlan,
    weeklyHistory,
    athletes,
    selectedAthleteId,
    setSelectedAthleteId,
    workouts,
    handleSaveCurrentToHistory,
    handleDeleteHistoryItem,
    handleLoadHistoryToEditor,
  } = useApp();
  const navigate = useNavigate();

  return (
    <AnalyticsPage
      currentWeeklyPlan={weeklyPlan}
      weeklyHistory={weeklyHistory}
      athletes={athletes}
      selectedAthleteId={selectedAthleteId}
      onSelectAthlete={setSelectedAthleteId}
      workouts={workouts}
      onSaveCurrentToHistory={handleSaveCurrentToHistory}
      onDeleteHistoryItem={handleDeleteHistoryItem}
      onLoadHistoryToEditor={(plan, label) => {
        handleLoadHistoryToEditor(plan, label);
        navigate('/coach/weekly');
      }}
      onGoToWeeklyEditor={() => navigate('/coach/weekly')}
    />
  );
}

function CoachMonitorRoute() {
  const {
    currentAthlete,
    currentMetrics,
    appConfig,
    handleInlineUpdateAthlete,
    setReadiness,
    syncAthleteGarmin,
    syncingAthleteId,
    showToast,
  } = useApp();
  const navigate = useNavigate();

  return (
    <MetricsDashboard
      athlete={currentAthlete}
      masMetrics={currentMetrics}
      thresholds={appConfig.thresholds}
      onUpdateAthlete={handleInlineUpdateAthlete}
      onApplyFatigued={() => {
        setReadiness('fatigued');
        navigate('/coach/workouts');
        showToast('已連動切換課表管理為「偏疲勞」減量模式');
      }}
      onSyncGarmin={() => syncAthleteGarmin(currentAthlete.id, 14)}
      isSyncing={syncingAthleteId === currentAthlete?.id}
      showToast={showToast}
    />
  );
}

function CoachGlossaryRoute() {
  const { currentAthlete } = useApp();
  return <MetricsGlossary athlete={currentAthlete} />;
}

function AthleteAnalyticsRoute() {
  const {
    currentAthlete,
    currentMetrics,
    appConfig,
    handleInlineUpdateAthlete,
    syncAthleteGarmin,
    syncingAthleteId,
    showToast,
  } = useApp();

  return (
    <MetricsDashboard
      athlete={currentAthlete}
      masMetrics={currentMetrics}
      thresholds={appConfig.thresholds}
      readOnlyCoachFields={true}
      onUpdateAthlete={handleInlineUpdateAthlete}
      onSyncGarmin={
        appConfig.athlete_ui?.allow_self_sync !== false
          ? () => syncAthleteGarmin(currentAthlete.id, 14)
          : undefined
      }
      isSyncing={syncingAthleteId === currentAthlete?.id}
      showToast={showToast}
    />
  );
}

function AthleteGlossaryRoute() {
  const { currentAthlete } = useApp();
  return <MetricsGlossary athlete={currentAthlete} />;
}

function AppShell() {
  const {
    session,
    authLoading,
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
    detailState,
    setDetailState,
    workoutEditorState,
    setWorkoutEditorState,
    pwaModalOpen,
    setPwaModalOpen,
    handleSaveAthlete,
    handleDeleteAthlete,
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
      currentAthlete,
      found,
      detailState.readinessOverride || readiness
    );
  }, [detailState, workouts, currentAthlete, readiness]);

  const nextWorkoutCode = String(workouts.length + 1).padStart(2, '0');

  if (authLoading) {
    return (
      <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center text-sm font-bold">
        系統載入中...
      </div>
    );
  }

  return (
    <>
      {toast && (
        <div
          className={`no-print fixed bottom-20 lg:bottom-5 left-1/2 -translate-x-1/2 z-[60] px-4 py-2.5 rounded-xl shadow-lg text-xs sm:text-sm font-bold flex items-center gap-2 ${
            toast.type === 'error' ? 'bg-rose-600 text-white' : 'bg-slate-900 text-white'
          }`}
        >
          <Check className="w-4 h-4 shrink-0" />
          <span>{toast.msg}</span>
        </div>
      )}

      <Routes>
        <Route path="/login" element={<LoginPage />} />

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
          <Route index element={<Navigate to="/coach/workouts" replace />} />
          <Route path="overview" element={<TeamOverviewPage />} />
          <Route path="workouts" element={<WorkoutManagerPage />} />
          <Route path="weekly" element={<CoachWeeklyRoute />} />
          <Route path="analytics" element={<CoachAnalyticsRoute />} />
          <Route path="monitor" element={<CoachMonitorRoute />} />
          <Route path="glossary" element={<CoachGlossaryRoute />} />
          <Route path="settings" element={<CoachWebSettingsPage />} />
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
                    ? '/coach/workouts'
                    : '/athlete/today'
              }
              replace
            />
          }
        />
      </Routes>

      {/* 共用彈窗（選手資料、課表詳細、課表編輯、PWA 安裝引導） */}
      {athleteModalState.open && (
        <AthleteModal
          athlete={athleteModalState.athlete}
          trainingGroups={trainingGroups}
          canDelete={athletes.length > 1}
          onSave={handleSaveAthlete}
          onDelete={handleDeleteAthlete}
          onClose={() => setAthleteModalState({ open: false, athlete: null })}
        />
      )}

      {activePrescription && (
        <WorkoutDetailModal
          prescription={activePrescription}
          onClose={() => setDetailState(null)}
          onEdit={(w) => {
            setDetailState(null);
            setWorkoutEditorState({ open: true, workout: w });
          }}
          onDelete={handleDeleteWorkout}
          onSwitchToRecovery={() => setDetailState({ workoutId: 'w14' })}
        />
      )}

      {workoutEditorState.open && (
        <WorkoutEditorModal
          workout={workoutEditorState.workout}
          trainingGroups={trainingGroups}
          nextCode={nextWorkoutCode}
          onSave={handleSaveWorkout}
          onClose={() => setWorkoutEditorState({ open: false, workout: null })}
        />
      )}

      {pwaModalOpen && (
        <PwaInstallModal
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

      <LayoutStudioDrawer
        open={layoutStudioOpen}
        onClose={() => setLayoutStudioOpen(false)}
        appConfig={appConfig}
        onUpdateConfig={(partial) => updateAppConfig(partial, { silent: true })}
      />
    </>
  );
}

export default function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <AppShell />
      </BrowserRouter>
    </AppProvider>
  );
}
