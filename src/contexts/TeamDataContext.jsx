import React, { createContext, useContext, useEffect, useMemo, useRef } from 'react';
import { combinedStore } from '../services/combinedSessionService';
import { useWeeklySheets } from '../hooks/useWeeklySheets';
import { useGarminSync } from '../hooks/useGarminSync';
import { useAthleteCheckins } from '../hooks/useAthleteCheckins';
import { useTeamBackup } from '../hooks/useTeamBackup';
import { useTeamCrud } from '../hooks/useTeamCrud';
import { useUndoStack } from '../hooks/useUndoStack';
import { useTrashBin } from '../hooks/useTrashBin';
import { useCompetitionResults } from '../hooks/useCompetitionResults';
import { useConfig } from './ConfigContext';
import { useAuth } from './AuthContext';
import { useAthleteIdentity } from './team/useAthleteIdentity';
import { useAthleteSnapshots } from './team/useAthleteSnapshots';
import { useCloudSync } from './team/useCloudSync';
import { useLocalAutosave } from './team/useLocalAutosave';
import { useTeamState } from './team/useTeamState';
import { useTrainingLogActions } from './team/useTrainingLogActions';
import { useTrashHandlers } from './team/useTrashHandlers';
import { useWeeklyCloudState } from './team/useWeeklyCloudState';

const TeamDataContext = createContext(null);

/** 全隊資料的狀態都放在這裡；怎麼同步、存檔、計算，在 team/ 和 hooks/ */
export function TeamDataProvider({ initialState, children }) {
  const {
    appConfig,
    setAppConfig,
    cloudStatus,
    setCloudStatus,
    setCloudSyncing,
    setReadiness,
    setAthleteModalState,
    detailState,
    setDetailState,
    setWorkoutEditorState,
    showToast,
  } = useConfig();
  const { session, persistAthleteSession } = useAuth();

  const state = useTeamState(initialState);
  const {
    trainingGroups,
    hasGroupsSchema,
    athletes,
    workouts,
    setSelectedAthleteId,
    weeklyPlan,
    weeklyHistory,
    competitionResults,
    loginRoster,
    activeConsentMap,
    consentSchemaReady,
    pendingOfflineCount,
  } = state;

  const undoApi = useUndoStack({
    enabled: session?.role === 'coach',
    onNotify: showToast,
  });

  const weeklySheetsApiRef = useRef(null);
  const { handleRestoreTrashPayload, handlePermanentDeleteTrashPayload } = useTrashHandlers({
    ...state,
    cloudStatus,
    weeklySheetsApiRef,
  });

  const trashApi = useTrashBin({
    onRestorePayload: handleRestoreTrashPayload,
    onPermanentDeletePayload: handlePermanentDeleteTrashPayload,
    showToast,
  });

  const weeklySheetsApi = useWeeklySheets({
    ...state,
    initialSheets: initialState.weeklySheets,
    initialAssignments: initialState.weeklyAssignments,
    cloudStatus,
    isAthleteSession: session?.role === 'athlete',
    pushUndo: undoApi.pushUndo,
    addToTrash: trashApi.addToTrash,
    removeFromTrash: trashApi.removeFromTrash,
    showToast,
  });

  weeklySheetsApiRef.current = {
    restoreSheetSnapshot: (sheet, assignments) => {
      weeklySheetsApi.setWeeklySheets?.((prev) =>
        prev.some((s) => s.id === sheet.id) ? prev : [...prev, sheet]
      );
      weeklySheetsApi.setWeeklyAssignments?.((prev) => [...prev, ...assignments]);
    },
  };

  const { weeklySheets, weeklyAssignments, hydrateWeeklySheetsFromCloud, assignWorkoutToSheetOrAthletes } =
    weeklySheetsApi;

  const checkinsApi = useAthleteCheckins({
    ...state,
    initialCompletedSessions: initialState.completedSessions,
    cloudStatus,
    persistAthleteSession,
    onQueueChanged: state.refreshQueueCount,
    showToast,
    isAthleteSession: session?.role === 'athlete',
  });

  useLocalAutosave({
    ...state,
    weeklySheets,
    weeklyAssignments,
    appConfig,
    completedSessions: checkinsApi.completedSessions,
  });

  const { flushPendingOfflineMutations, refreshFromCloud, loadFullHistoryForAthlete } = useCloudSync({
    ...state,
    session,
    showToast,
    cloudStatus,
    setCloudStatus,
    setCloudSyncing,
    setAppConfig,
    setCompletedSessions: checkinsApi.setCompletedSessions,
    hydrateWeeklySheetsFromCloud,
  });

  const { effectiveAthleteId, currentAthlete, currentGroup, currentMetrics, fullPhysiology, teamSnapshots } = useAthleteSnapshots({
    ...state,
    session,
    thresholds: appConfig.thresholds,
  });

  const { setWeeklyPlan, persistWeeklyStateToCloud } = useWeeklyCloudState({
    ...state,
    cloudStatus,
    weeklySheets,
    weeklyAssignments,
  });

  const crudApi = useTeamCrud({
    ...state,
    setAthleteModalState,
    setWeeklyPlan,
    persistWeeklyStateToCloud,
    assignWorkoutToSheetOrAthletes,
    detailState,
    setDetailState,
    setWorkoutEditorState,
    cloudStatus,
    isAthleteSession: session?.role === 'athlete',
    pushUndo: undoApi.pushUndo,
    addToTrash: trashApi.addToTrash,
    removeFromTrash: trashApi.removeFromTrash,
    showToast,
  });

  const garminApi = useGarminSync({
    ...state,
    effectiveAthleteId,
    currentAthlete,
    appConfig,
    cloudStatus,
    handleInlineUpdateAthlete: crudApi.handleInlineUpdateAthlete,
    pushUndo: undoApi.pushUndo,
    addToTrash: trashApi.addToTrash,
    removeFromTrash: trashApi.removeFromTrash,
    showToast,
  });

  const backupApi = useTeamBackup({
    ...state,
    appConfig,
    setAppConfig,
    completedSessions: checkinsApi.completedSessions,
    setCompletedSessions: checkinsApi.setCompletedSessions,
    setReadiness,
    showToast,
  });

  const { handleAddManualTrainingLog, handleDeleteTrainingLog } = useTrainingLogActions({
    ...state,
    cloudStatus,
    undoApi,
    trashApi,
    showToast,
  });

  const { handleAddCompetitionResult, handleBatchImportCompetitionResults, handleDeleteCompetitionResult } = useCompetitionResults({
    ...state,
    sessionRole: session?.role,
    cloudStatus,
    trashApi,
    undoApi,
    showToast,
  });

  // 全能成績上次沒傳完的，教練一打開系統就補傳，不用等點進全能那一頁
  useEffect(() => {
    if (session?.role === 'coach' && cloudStatus === 'connected') combinedStore.start();
  }, [session?.role, cloudStatus]);

  const { claimAthleteIdentity, handleAthleteLifecycleChanged } = useAthleteIdentity({
    ...state,
    persistAthleteSession,
    refreshFromCloud,
    showToast,
  });

  const value = useMemo(
    () => ({
      trainingGroups,
      hasGroupsSchema,
      currentGroup,
      athletes,
      loginRoster,
      activeConsentMap,
      consentSchemaReady,
      handleAthleteLifecycleChanged,
      workouts,
      selectedAthleteId: effectiveAthleteId,
      setSelectedAthleteId,
      currentAthlete,
      currentMetrics,
      fullPhysiology,
      teamSnapshots,
      weeklyPlan,
      setWeeklyPlan,
      weeklyHistory,
      competitionResults,
      handleAddCompetitionResult,
      handleBatchImportCompetitionResults,
      handleDeleteCompetitionResult,
      pendingOfflineCount,
      flushPendingOfflineMutations,
      loadFullHistoryForAthlete,
      handleAddManualTrainingLog,
      handleDeleteTrainingLog,
      ...undoApi,
      ...trashApi,
      ...weeklySheetsApi,
      ...checkinsApi,
      ...crudApi,
      ...garminApi,
      ...backupApi,
      refreshFromCloud,
      claimAthleteIdentity,
    }),
    [
      trainingGroups,
      hasGroupsSchema,
      currentGroup,
      athletes,
      loginRoster,
      activeConsentMap,
      consentSchemaReady,
      handleAthleteLifecycleChanged,
      workouts,
      effectiveAthleteId,
      currentAthlete,
      currentMetrics,
      fullPhysiology,
      teamSnapshots,
      weeklyPlan,
      setWeeklyPlan,
      weeklyHistory,
      competitionResults,
      handleAddCompetitionResult,
      handleBatchImportCompetitionResults,
      handleDeleteCompetitionResult,
      pendingOfflineCount,
      flushPendingOfflineMutations,
      loadFullHistoryForAthlete,
      handleAddManualTrainingLog,
      handleDeleteTrainingLog,
      undoApi,
      trashApi,
      weeklySheetsApi,
      checkinsApi,
      crudApi,
      garminApi,
      backupApi,
      refreshFromCloud,
      claimAthleteIdentity,
    ]
  );

  return <TeamDataContext.Provider value={value}>{children}</TeamDataContext.Provider>;
}

export function useTeamData() {
  const ctx = useContext(TeamDataContext);
  if (!ctx) throw new Error('useTeamData 必須在 TeamDataProvider 內呼叫');
  return ctx;
}
