import { Suspense, useMemo } from 'react';
import { ConfirmDialogHost } from '../components/common/ConfirmDialog';
import PwaInstallModal from '../components/PwaInstallModal';
import WorkoutDetailModal from '../components/WorkoutDetailModal';
import { useApp } from '../contexts/AppContext';
import { calculateWorkoutPrescription } from '../engine/paceCalculator';
import { NO_ATHLETE } from '../features/team-first/noAthlete';
import { nextWorkoutCode } from '../features/workouts/nextCode';
import {
  AthleteModal,
  ConsentStatusModal,
  LayoutStudioDrawer,
  SyncAuditDrawer,
  WorkoutEditorModal,
} from './lazyPages';

/** 每一頁都能打開的彈窗。開關狀態在 useApp()。 */
export default function AppModals() {
  const {
    coachProfile,
    siteTitle,
    trainingGroups,
    athletes,
    workouts,
    currentAthlete,
    readiness,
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

  return (
    <>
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
            onSave={async (saved) => {
              if ((await handleSaveWorkout(saved)) === false) return;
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
