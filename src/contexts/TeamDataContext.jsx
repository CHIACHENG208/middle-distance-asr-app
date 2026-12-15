import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  DEFAULT_TRAINING_GROUPS,
  getWorkoutGroupIds,
  normalizeTrainingGroup,
} from '../data/defaultGroups';
import { ALL_DEFAULT_WORKOUTS } from '../data/defaultWorkouts';
import { normalizeWeeklyPlan } from '../data/defaultWeeklyPlan';
import { computeAthleteMetrics } from '../engine/physiology';
import { computeFullAthleteAnalytics, normalizeAthleteTelemetry } from '../engine/metricsEngine';
import {
  mergeJumpWorkoutsIntoList,
  normalizeAppConfig,
  saveAppState,
  stripDemoDataFromAthlete,
} from '../utils/storage';
import { todayTaipei } from '../utils/taipeiDate';
import {
  addTrainingLog,
  DEFAULT_TEAM_LOG_LOOKBACK_DAYS,
  fetchActiveConsentMap,
  fetchAppConfig,
  fetchAthleteFullTrainingLogs,
  fetchAthletes,
  fetchLoginRoster,
  fetchTrainingGroups,
  fetchWorkouts,
  isSchemaMissingError,
  isSupabaseConfigured,
  isUuid,
  maskDisplayName,
  saveDailyRedFlagLog,
  syncSheetAssignmentsDb,
  updateAppConfig as updateCloudAppConfig,
  upsertAthlete,
  upsertWorkout,
} from '../services/supabaseClient';
import {
  fetchCloudSessionCompletions,
  saveCloudSessionCompletion,
} from '../services/sessionCompletionService';
import {
  fetchCompetitionResults,
  loadLocalCompetitionResults,
  softDeleteCompetitionResultCloud,
  upsertCompetitionResultCloud,
  upsertCompetitionResultsBatchCloud,
} from '../services/competitionService';
import {
  formatAthleticMark,
  isFieldDistanceEvent,
  isHigherBetterEvent,
  isWindAffectedEvent,
  normalizeEventKey,
  parseAthleticMark,
} from '../engine/seasonEngine';
import { inferGroupIdForEvent } from '../features/results/meetResultPasteParser';
import {
  permanentDeleteAthleteCloud,
  permanentDeleteTrainingLogCloud,
  permanentDeleteWeeklySheetCloud,
  permanentDeleteWorkoutCloud,
  restoreAthleteCloud,
  restoreTrainingLogCloud,
  restoreWeeklySheetCloud,
  restoreWorkoutCloud,
  softDeleteTrainingLogCloud,
} from '../services/trashService';
import {
  flushOfflineQueue,
  mergePendingCheckinsIntoAthletes,
  readOfflineQueue,
} from '../utils/offlineQueue';
import { sanitizeAthletesForStudent } from '../utils/studentPrivacy';
import { useWeeklySheets } from '../hooks/useWeeklySheets';
import { useGarminSync } from '../hooks/useGarminSync';
import { useAthleteCheckins } from '../hooks/useAthleteCheckins';
import { useTeamBackup } from '../hooks/useTeamBackup';
import { useTeamCrud } from '../hooks/useTeamCrud';
import { useUndoStack } from '../hooks/useUndoStack';
import { useTrashBin } from '../hooks/useTrashBin';
import { useConfig } from './ConfigContext';
import { useAuth } from './AuthContext';

const TeamDataContext = createContext(null);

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

  const [trainingGroups, setTrainingGroups] = useState(initialState.trainingGroups);
  const [hasGroupsSchema, setHasGroupsSchema] = useState(false);
  const [athletes, setAthletes] = useState(initialState.athletes);
  const [workouts, setWorkouts] = useState(() =>
    initialState.workouts.map((w) => ({ ...w, groupIds: getWorkoutGroupIds(w) }))
  );
  const [selectedAthleteId, setSelectedAthleteId] = useState(initialState.selectedAthleteId);
  const [weeklyPlan, setWeeklyPlanState] = useState(initialState.weeklyPlan);
  const [weeklyHistory, setWeeklyHistory] = useState(initialState.weeklyHistory);
  const [competitionResults, setCompetitionResults] = useState(() => loadLocalCompetitionResults());
  const [loginRoster, setLoginRoster] = useState(() =>
    (initialState.athletes || []).map((a) => ({
      id: a.id,
      name: maskDisplayName(a.name),
      maskedName: maskDisplayName(a.name),
      groupId: a.groupId || 'distance',
      hasPin: Boolean(a.hasPin),
      hasConsent: false,
    }))
  );
  const [activeConsentMap, setActiveConsentMap] = useState({});
  const [consentSchemaReady, setConsentSchemaReady] = useState(false);
  const [pendingOfflineCount, setPendingOfflineCount] = useState(() => readOfflineQueue().length);
  const fullHistoryLoadedRef = useRef(new Set());

  const refreshQueueCount = useCallback(() => {
    setPendingOfflineCount(readOfflineQueue().length);
  }, []);

  const undoApi = useUndoStack({
    enabled: session?.role === 'coach',
    onNotify: showToast,
  });

  const handleRestoreTrashPayload = useCallback(
    async (entry) => {
      if (entry.type === 'athlete' && entry.payload) {
        const ath = normalizeAthleteTelemetry(entry.payload);
        setAthletes((prev) => (prev.some((a) => a.id === ath.id) ? prev : [...prev, ath]));
        if (isSupabaseConfigured && cloudStatus === 'connected') {
          await restoreAthleteCloud(ath).catch(() => {});
        }
      } else if (entry.type === 'workout' && entry.payload) {
        setWorkouts((prev) =>
          prev.some((w) => w.id === entry.payload.id) ? prev : [...prev, entry.payload]
        );
        if (isSupabaseConfigured && cloudStatus === 'connected') {
          await restoreWorkoutCloud(entry.payload).catch(() => {});
        }
      } else if (entry.type === 'weekly_sheet' && entry.payload?.sheet) {
        const { sheet, assignments = [] } = entry.payload;
        weeklySheetsApiRef.current?.restoreSheetSnapshot?.(sheet, assignments);
        if (isSupabaseConfigured && cloudStatus === 'connected') {
          await restoreWeeklySheetCloud(sheet).catch(() => {});
          await syncSheetAssignmentsDb(
            sheet.weekStart,
            sheet.id,
            assignments.map((a) => a.athleteId)
          ).catch(() => {});
        }
      } else if (entry.type === 'training_log' && entry.payload?.athleteId && entry.payload?.log) {
        const { athleteId, log } = entry.payload;
        setAthletes((prev) =>
          prev.map((a) =>
            a.id === athleteId
              ? normalizeAthleteTelemetry({
                  ...a,
                  trainingLog: [...(a.trainingLog || []), log].sort((x, y) =>
                    String(x.date || '').localeCompare(String(y.date || ''))
                  ),
                })
              : a
          )
        );
        if (isSupabaseConfigured && cloudStatus === 'connected') {
          await restoreTrainingLogCloud(athleteId, log).catch(() => {});
        }
      } else if (entry.type === 'competition_result' && entry.payload?.record) {
        const rec = entry.payload.record;
        setCompetitionResults((prev) => (prev.some((r) => r.id === rec.id) ? prev : [rec, ...prev]));
        await upsertCompetitionResultCloud(rec).catch(() => {});
      }
    },
    [cloudStatus]
  );

  const handlePermanentDeleteTrashPayload = useCallback(
    async (entry) => {
      if (!isSupabaseConfigured || cloudStatus !== 'connected') return;
      if (entry.type === 'athlete') {
        await permanentDeleteAthleteCloud(entry.id).catch(() => {});
      } else if (entry.type === 'workout') {
        await permanentDeleteWorkoutCloud(entry.id).catch(() => {});
      } else if (entry.type === 'weekly_sheet') {
        await permanentDeleteWeeklySheetCloud(entry.id).catch(() => {});
      } else if (entry.type === 'training_log' && entry.payload?.athleteId) {
        await permanentDeleteTrainingLogCloud(entry.payload.athleteId, entry.payload.log).catch(() => {});
      }
    },
    [cloudStatus]
  );

  const trashApi = useTrashBin({
    onRestorePayload: handleRestoreTrashPayload,
    onPermanentDeletePayload: handlePermanentDeleteTrashPayload,
    showToast,
  });

  const weeklySheetsApi = useWeeklySheets({
    initialSheets: initialState.weeklySheets,
    initialAssignments: initialState.weeklyAssignments,
    weeklyPlan,
    weeklyHistory,
    athletes,
    cloudStatus,
    pushUndo: undoApi.pushUndo,
    addToTrash: trashApi.addToTrash,
    removeFromTrash: trashApi.removeFromTrash,
    showToast,
  });

  const weeklySheetsApiRef = useRef(null);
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
    initialCompletedSessions: initialState.completedSessions,
    athletes,
    setAthletes,
    setSelectedAthleteId,
    cloudStatus,
    persistAthleteSession,
    onQueueChanged: refreshQueueCount,
    showToast,
    isAthleteSession: session?.role === 'athlete',
  });

  useEffect(() => {
    saveAppState({
      trainingGroups,
      athletes,
      workouts,
      selectedAthleteId,
      weeklyPlan,
      weeklyHistory,
      weeklySheets,
      weeklyAssignments,
      appConfig,
      completedSessions: checkinsApi.completedSessions,
    });
  }, [
    trainingGroups,
    athletes,
    workouts,
    selectedAthleteId,
    weeklyPlan,
    weeklyHistory,
    weeklySheets,
    weeklyAssignments,
    appConfig,
    checkinsApi.completedSessions,
  ]);

  const flushPendingOfflineMutations = useCallback(async () => {
    if (!isSupabaseConfigured) return { flushed: 0, remaining: 0 };
    const res = await flushOfflineQueue({
      checkin: async (item) => {
        if (!isUuid(item.athleteId)) return;
        try {
          await addTrainingLog(item.athleteId, item.log);
        } catch (err) {
          // 重送同一筆離線回報時唯一鍵會衝突，代表已寫入過，視為成功（不再重複寫入）
          if (err?.code !== '23505') throw err;
        }
        // 選手身分不寫 athletes 列；舊佇列項目也不再嘗試這一步，避免永遠卡在佇列裡
        if (item.athletePatch && session?.role !== 'athlete') {
          await upsertAthlete(item.athletePatch);
        }
        if (item.redflagLog) {
          await saveDailyRedFlagLog(item.athleteId, item.redflagLog).catch(() => null);
        }
      },
      completion: async (item) => {
        await saveCloudSessionCompletion({
          athleteId: item.athleteId,
          dayKey: item.dayKey,
          sessionId: item.sessionId,
          completed: item.completed,
          weekStart: item.weekStart,
        });
      },
    });
    setPendingOfflineCount(res.remaining);
    if (res.flushed > 0) {
      showToast(`已自動補送 ${res.flushed} 筆離線訓練紀錄至雲端`);
    }
    return res;
  }, [showToast, session?.role]);

  const refreshFromCloud = useCallback(
    async ({ silent = false } = {}) => {
      if (!isSupabaseConfigured) {
        setCloudStatus('offline');
        return false;
      }
      setCloudSyncing(true);
      try {
        // v4.0 零信任登入頁：未登入 (/login) 僅呼叫 get_login_roster() 取得遮罩姓名 (王○明)，絕不執行 athletes 全表 SELECT
        if (!session?.role) {
          const [rosterRes, cloudConfig, groupRes] = await Promise.all([
            fetchLoginRoster(),
            fetchAppConfig().catch(() => ({})),
            fetchTrainingGroups().catch(() => ({ groups: null, schemaReady: false })),
          ]);
          setCloudStatus('connected');
          setHasGroupsSchema(Boolean(groupRes.schemaReady));
          if (Array.isArray(groupRes.groups) && groupRes.groups.length > 0) {
            setTrainingGroups(groupRes.groups);
          } else if (Array.isArray(cloudConfig?.custom_groups) && cloudConfig.custom_groups.length > 0) {
            setTrainingGroups(cloudConfig.custom_groups.map((g, idx) => normalizeTrainingGroup(g, idx + 1)));
          }
          if (Array.isArray(rosterRes?.roster) && rosterRes.roster.length > 0) {
            setLoginRoster(rosterRes.roster);
          }
          if (cloudConfig && Object.keys(cloudConfig).length > 0) {
            setAppConfig((prev) => normalizeAppConfig({ ...prev, ...cloudConfig }));
          }
          return true;
        }

        await flushPendingOfflineMutations().catch(() => {});

        const isStudentMode = session?.role === 'athlete';
        const [cloudAthletes, cloudWorkouts, cloudConfig, groupRes, consentRes] = await Promise.all([
          fetchAthletes({
            logDays: DEFAULT_TEAM_LOG_LOOKBACK_DAYS,
            athleteIdOnly: isStudentMode && isUuid(session?.athleteId) ? session.athleteId : null,
          }),
          fetchWorkouts(),
          fetchAppConfig(),
          fetchTrainingGroups(),
          fetchActiveConsentMap(),
        ]);
        setCloudStatus('connected');
        setHasGroupsSchema(Boolean(groupRes.schemaReady));
        setConsentSchemaReady(Boolean(consentRes?.schemaReady));
        setActiveConsentMap(consentRes?.map || {});
        fullHistoryLoadedRef.current.clear();

        if (Array.isArray(groupRes.groups) && groupRes.groups.length > 0) {
          setTrainingGroups(groupRes.groups);
        } else if (Array.isArray(cloudConfig?.custom_groups) && cloudConfig.custom_groups.length > 0) {
          setTrainingGroups(cloudConfig.custom_groups.map((g, idx) => normalizeTrainingGroup(g, idx + 1)));
        }

        const rawLoaded =
          Array.isArray(cloudAthletes) && cloudAthletes.length > 0
            ? cloudAthletes.map(stripDemoDataFromAthlete).map(normalizeAthleteTelemetry)
            : [];

        const mergedPending = mergePendingCheckinsIntoAthletes(rawLoaded);
        const scopedAthletes = isStudentMode
          ? sanitizeAthletesForStudent(mergedPending, session?.athleteId)
          : mergedPending;

        if (scopedAthletes.length > 0) {
          setAthletes(scopedAthletes);
          setSelectedAthleteId((prev) =>
            scopedAthletes.some((a) => a.id === prev) ? prev : scopedAthletes[0].id
          );
        }

        if (Array.isArray(cloudWorkouts) && cloudWorkouts.length > 0) {
          setWorkouts(
            mergeJumpWorkoutsIntoList(cloudWorkouts).map((w) => ({
              ...w,
              groupIds: getWorkoutGroupIds(w),
            }))
          );
        } else {
          Promise.all(ALL_DEFAULT_WORKOUTS.map((w) => upsertWorkout(w))).catch(() => {});
        }

        if (cloudConfig && Object.keys(cloudConfig).length > 0) {
          setAppConfig((prev) => normalizeAppConfig({ ...prev, ...cloudConfig }));
          if (cloudConfig.weekly_plan_state?.weeklyPlan) {
            setWeeklyPlanState(normalizeWeeklyPlan(cloudConfig.weekly_plan_state.weeklyPlan));
          }
          if (Array.isArray(cloudConfig.weekly_plan_state?.weeklyHistory)) {
            setWeeklyHistory(
              cloudConfig.weekly_plan_state.weeklyHistory.map((h) => ({
                ...h,
                plan: normalizeWeeklyPlan(h.plan),
              }))
            );
          }
        }

        const compRes = await fetchCloudSessionCompletions(undefined, cloudConfig).catch(() => ({
          map: {},
        }));
        if (compRes?.map && Object.keys(compRes.map).length > 0) {
          checkinsApi.setCompletedSessions((prev) => ({ ...prev, ...compRes.map }));
        }

        await hydrateWeeklySheetsFromCloud({ cloudConfig, loadedAthletes: scopedAthletes });
        if (!silent) showToast('已同步 Supabase 雲端最新資料（近 30 天）');
        return true;
      } catch (err) {
        setCloudStatus(isSchemaMissingError(err) ? 'schema_missing' : 'offline');
        return false;
      } finally {
        setCloudSyncing(false);
      }
    },
    [
      session?.role,
      session?.athleteId,
      flushPendingOfflineMutations,
      setCloudStatus,
      setCloudSyncing,
      setAppConfig,
      showToast,
      hydrateWeeklySheetsFromCloud,
      checkinsApi.setCompletedSessions,
    ]
  );

  // 單一選手完整歷史延遲載入（突破 30 天總覽窗口，供監控／分析頁深度查閱）
  const loadFullHistoryForAthlete = useCallback(
    async (athleteId) => {
      if (!isSupabaseConfigured || cloudStatus !== 'connected' || !isUuid(athleteId)) return false;
      if (fullHistoryLoadedRef.current.has(athleteId)) return true;
      try {
        const logs = await fetchAthleteFullTrainingLogs(athleteId);
        fullHistoryLoadedRef.current.add(athleteId);
        if (Array.isArray(logs) && logs.length > 0) {
          setAthletes((prev) =>
            prev.map((a) =>
              a.id === athleteId ? normalizeAthleteTelemetry({ ...a, trainingLog: logs }) : a
            )
          );
        }
        return true;
      } catch {
        return false;
      }
    },
    [cloudStatus]
  );

  useEffect(() => {
    refreshFromCloud({ silent: true });
  }, [refreshFromCloud]);

  // 網路恢復自動補送離線佇列
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const onOnline = () => {
      flushPendingOfflineMutations().catch(() => {});
    };
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [flushPendingOfflineMutations]);

  const effectiveAthleteId = useMemo(() => {
    if (session?.role === 'athlete') {
      return athletes.some((a) => a.id === session.athleteId) ? session.athleteId : athletes[0]?.id;
    }
    return athletes.some((a) => a.id === selectedAthleteId) ? selectedAthleteId : athletes[0]?.id;
  }, [session, athletes, selectedAthleteId]);

  const currentAthlete = useMemo(
    () => athletes.find((a) => a.id === effectiveAthleteId) || athletes[0],
    [athletes, effectiveAthleteId]
  );
  const currentGroup = useMemo(
    () =>
      trainingGroups.find((g) => g.id === (currentAthlete?.groupId || 'distance')) ||
      trainingGroups[0] ||
      DEFAULT_TRAINING_GROUPS[0],
    [trainingGroups, currentAthlete]
  );
  const currentMetrics = useMemo(() => computeAthleteMetrics(currentAthlete), [currentAthlete]);
  const fullPhysiology = useMemo(
    () => computeFullAthleteAnalytics(currentAthlete, { thresholds: appConfig.thresholds }),
    [currentAthlete, appConfig.thresholds]
  );
  const teamSnapshots = useMemo(
    () =>
      athletes.map((ath) => ({
        athlete: ath,
        mas: computeAthleteMetrics(ath),
        phys: computeFullAthleteAnalytics(ath, { thresholds: appConfig.thresholds }),
      })),
    [athletes, appConfig.thresholds]
  );

  const claimAthleteIdentity = useCallback(
    (athlete) => {
      if (!athlete?.id) return;
      setSelectedAthleteId(athlete.id);
      persistAthleteSession(athlete);
      showToast(`歡迎回來，${athlete.name}`);
    },
    [persistAthleteSession, showToast]
  );

  const persistWeeklyStateToCloud = useCallback(
    (nextPlan, nextHistory) => {
      if (isSupabaseConfigured && cloudStatus === 'connected') {
        updateCloudAppConfig('weekly_plan_state', {
          weeklyPlan: nextPlan,
          weeklyHistory: nextHistory,
          sheets: weeklySheets,
          assignments: weeklyAssignments,
        }).catch(() => {});
      }
    },
    [cloudStatus, weeklySheets, weeklyAssignments]
  );

  const setWeeklyPlan = useCallback(
    (updater) => {
      setWeeklyPlanState((prev) => {
        const next = typeof updater === 'function' ? updater(prev) : updater;
        persistWeeklyStateToCloud(next, weeklyHistory);
        return next;
      });
    },
    [persistWeeklyStateToCloud, weeklyHistory]
  );

  const crudApi = useTeamCrud({
    athletes,
    setAthletes,
    selectedAthleteId,
    setSelectedAthleteId,
    setAthleteModalState,
    trainingGroups,
    setTrainingGroups,
    hasGroupsSchema,
    workouts,
    setWorkouts,
    weeklyPlan,
    setWeeklyPlan,
    setWeeklyPlanState,
    weeklyHistory,
    setWeeklyHistory,
    persistWeeklyStateToCloud,
    assignWorkoutToSheetOrAthletes,
    detailState,
    setDetailState,
    setWorkoutEditorState,
    cloudStatus,
    pushUndo: undoApi.pushUndo,
    addToTrash: trashApi.addToTrash,
    removeFromTrash: trashApi.removeFromTrash,
    showToast,
  });

  const garminApi = useGarminSync({
    athletes,
    setAthletes,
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
    athletes,
    setAthletes,
    workouts,
    setWorkouts,
    selectedAthleteId,
    setSelectedAthleteId,
    weeklyPlan,
    setWeeklyPlanState,
    weeklyHistory,
    setWeeklyHistory,
    appConfig,
    setAppConfig,
    completedSessions: checkinsApi.completedSessions,
    setCompletedSessions: checkinsApi.setCompletedSessions,
    setReadiness,
    showToast,
  });

  // BUG-P0-4：生理監控頁新增／刪除訓練紀錄直接同步 training_logs 表，並接入垃圾桶與 8 秒 Undo
  const handleAddManualTrainingLog = useCallback(
    async (athleteId, newLog, { updatedGear = null, updatedSubjective = null } = {}) => {
      const target = athletes.find((a) => a.id === athleteId);
      if (!target) return null;

      let persistedLog = newLog;
      if (isSupabaseConfigured && cloudStatus === 'connected' && isUuid(athleteId)) {
        try {
          const saved = await addTrainingLog(athleteId, newLog);
          if (saved) persistedLog = saved;
        } catch (err) {
          if (!isSchemaMissingError(err)) {
            showToast(`訓練紀錄雲端寫入異常：${err.message}`, 'error');
          }
        }
      }

      const updatedAthlete = normalizeAthleteTelemetry({
        ...target,
        trainingLog: [...(target.trainingLog || []), persistedLog].sort((a, b) =>
          String(a.date || '').localeCompare(String(b.date || ''))
        ),
        ...(updatedGear ? { gear: updatedGear } : {}),
        ...(updatedSubjective ? { subjective: updatedSubjective } : {}),
      });

      setAthletes((prev) => prev.map((a) => (a.id === athleteId ? updatedAthlete : a)));
      if (isSupabaseConfigured && cloudStatus === 'connected' && isUuid(athleteId)) {
        upsertAthlete(updatedAthlete).catch(() => {});
      }

      undoApi.pushUndo({
        label: `已新增訓練紀錄（${persistedLog.date} ${persistedLog.note || ''}）`,
        undoFn: async () => {
          setAthletes((prev) =>
            prev.map((a) =>
              a.id === athleteId
                ? normalizeAthleteTelemetry({
                    ...a,
                    trainingLog: (a.trainingLog || []).filter((l) => l.id !== persistedLog.id),
                  })
                : a
            )
          );
          if (isSupabaseConfigured && cloudStatus === 'connected' && isUuid(athleteId)) {
            await softDeleteTrainingLogCloud(athleteId, persistedLog).catch(() => {});
          }
        },
        redoFn: async () => {
          setAthletes((prev) =>
            prev.map((a) =>
              a.id === athleteId
                ? normalizeAthleteTelemetry({
                    ...a,
                    trainingLog: [...(a.trainingLog || []), persistedLog].sort((x, y) =>
                      String(x.date || '').localeCompare(String(y.date || ''))
                    ),
                  })
                : a
            )
          );
          if (isSupabaseConfigured && cloudStatus === 'connected' && isUuid(athleteId)) {
            await restoreTrainingLogCloud(athleteId, persistedLog).catch(() => {});
          }
        },
      });
      return persistedLog;
    },
    [athletes, cloudStatus, undoApi, showToast]
  );

  const handleDeleteTrainingLog = useCallback(
    async (athleteId, logId) => {
      const target = athletes.find((a) => a.id === athleteId);
      if (!target) return;
      const targetLog = (target.trainingLog || []).find((l) => l.id === logId);
      if (!targetLog) return;

      setAthletes((prev) =>
        prev.map((a) =>
          a.id === athleteId
            ? normalizeAthleteTelemetry({
                ...a,
                trainingLog: (a.trainingLog || []).filter((l) => l.id !== logId),
              })
            : a
        )
      );

      if (isSupabaseConfigured && cloudStatus === 'connected' && isUuid(athleteId)) {
        await softDeleteTrainingLogCloud(athleteId, targetLog).catch((err) => {
          if (!isSchemaMissingError(err)) {
            showToast(`刪除紀錄雲端同步異常：${err.message}`, 'error');
          }
        });
      }

      const trashEntry = trashApi.addToTrash({
        type: 'training_log',
        id: targetLog.id,
        label: `${target.name}・${targetLog.date || ''} ${targetLog.note || '訓練紀錄'}`,
        payload: { athleteId, log: targetLog },
      });

      undoApi.pushUndo({
        label: `已刪除訓練紀錄（${targetLog.date} ${targetLog.note || ''}）`,
        undoFn: async () => {
          setAthletes((prev) =>
            prev.map((a) =>
              a.id === athleteId
                ? normalizeAthleteTelemetry({
                    ...a,
                    trainingLog: [...(a.trainingLog || []), targetLog].sort((x, y) =>
                      String(x.date || '').localeCompare(String(y.date || ''))
                    ),
                  })
                : a
            )
          );
          if (trashEntry?.trashKey) trashApi.removeFromTrash(trashEntry.trashKey);
          if (isSupabaseConfigured && cloudStatus === 'connected' && isUuid(athleteId)) {
            await restoreTrainingLogCloud(athleteId, targetLog).catch(() => {});
          }
        },
        redoFn: async () => {
          setAthletes((prev) =>
            prev.map((a) =>
              a.id === athleteId
                ? normalizeAthleteTelemetry({
                    ...a,
                    trainingLog: (a.trainingLog || []).filter((l) => l.id !== logId),
                  })
                : a
            )
          );
          if (isSupabaseConfigured && cloudStatus === 'connected' && isUuid(athleteId)) {
            await softDeleteTrainingLogCloud(athleteId, targetLog).catch(() => {});
          }
        },
      });
    },
    [athletes, cloudStatus, trashApi, undoApi, showToast]
  );

  useEffect(() => {
    if (session?.role === 'coach') {
      fetchCompetitionResults()
        .then((rows) => {
          if (Array.isArray(rows) && rows.length > 0) setCompetitionResults(rows);
        })
        .catch(() => {});
    }
  }, [session?.role]);

  const handleAddCompetitionResult = useCallback(
    async (rawEntry) => {
      const targetAth = athletes.find((a) => a.id === rawEntry.athleteId);
      if (!targetAth) return null;
      const evt = normalizeEventKey(rawEntry.event || targetAth.mainEvent || '100m');
      const val = parseAthleticMark(rawEntry.markRaw, evt);
      if (!val) {
        showToast('成績格式無法解析，請輸入如 11.42、4:15.30 或 6.18', 'error');
        return null;
      }
      const windNum =
        rawEntry.wind !== '' && rawEntry.wind !== null && rawEntry.wind !== undefined
          ? Number(rawEntry.wind)
          : null;
      const id =
        rawEntry.id ||
        (typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `00000000-0000-4000-8000-${String(Date.now()).padStart(12, '0')}`);

      const record = {
        id,
        athlete_id: targetAth.id,
        athleteId: targetAth.id,
        meet_name: String(rawEntry.meetName || '正式賽會').trim(),
        meet_date: String(rawEntry.meetDate || todayTaipei()).slice(0, 10),
        event: evt,
        mark_raw: String(rawEntry.markRaw).trim(),
        mark_value: val,
        wind: Number.isFinite(windNum) ? windNum : null,
        place: String(rawEntry.place || '').trim(),
        round: String(rawEntry.round || '決賽').trim(),
        notes: String(rawEntry.notes || '').trim(),
      };

      setCompetitionResults((prev) => [record, ...prev.filter((r) => r.id !== record.id)]);
      await upsertCompetitionResultCloud(record).catch(() => {});

      // 同步寫入選手 specialtyMetrics.competitionResults，若為合規風速且破生涯 PB 自動刷新 personalBests
      const prevSpec = targetAth.specialtyMetrics || {};
      const prevCompList = Array.isArray(prevSpec.competitionResults) ? prevSpec.competitionResults : [];
      const nextCompList = [record, ...prevCompList.filter((r) => r.id !== record.id)].slice(0, 80);

      const windLegal = !isWindAffectedEvent(evt) || record.wind === null || record.wind <= 2.0;
      const isField = isFieldDistanceEvent(evt);
      const prevPbs = Array.isArray(targetAth.personalBests) ? [...targetAth.personalBests] : [];
      const pbIdx = prevPbs.findIndex((p) => normalizeEventKey(p.event) === evt);
      let brokePb = false;

      if (windLegal) {
        if (pbIdx === -1) {
          prevPbs.push({
            event: evt,
            mark: formatAthleticMark(val, evt),
            date: record.meet_date,
          });
          brokePb = true;
        } else {
          const oldVal = parseAthleticMark(prevPbs[pbIdx].mark, evt);
          if (!oldVal || (isField ? val > oldVal : val < oldVal)) {
            prevPbs[pbIdx] = {
              ...prevPbs[pbIdx],
              event: evt,
              mark: formatAthleticMark(val, evt),
              date: record.meet_date,
            };
            brokePb = true;
          }
        }
      }

      const updatedAth = normalizeAthleteTelemetry({
        ...targetAth,
        personalBests: prevPbs,
        specialtyMetrics: {
          ...prevSpec,
          competitionResults: nextCompList,
        },
      });

      setAthletes((prev) => prev.map((a) => (a.id === targetAth.id ? updatedAth : a)));
      if (isSupabaseConfigured && cloudStatus === 'connected' && isUuid(targetAth.id)) {
        await upsertAthlete(updatedAth).catch(() => {});
      }

      showToast(
        brokePb
          ? `已登錄 ${targetAth.name} ${evt} ${formatAthleticMark(val, evt)} — 恭喜刷新個人最佳 PB！`
          : `已登錄 ${targetAth.name} 官方賽事成績（${record.meet_name}）`
      );
      return record;
    },
    [athletes, cloudStatus, showToast]
  );

  const handleBatchImportCompetitionResults = useCallback(
    async (
      rawEntries = [],
      { meetName = '正式賽會', meetDate = todayTaipei(), autoCreateMissingAthletes = false } = {}
    ) => {
      const cleanMeetName = String(meetName || '正式賽會').trim();
      const cleanMeetDate = String(meetDate || todayTaipei()).slice(0, 10);
      const groupIds = trainingGroups.map((g) => g.id);

      const makeUuid = (idx) =>
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `00000000-0000-4000-8000-${String(Date.now() + idx).padStart(12, '0')}`;

      const athByName = new Map();
      const workingAthletes = new Map();
      for (const a of athletes) {
        workingAthletes.set(a.id, a);
        const nm = String(a?.name || '').trim();
        if (nm) athByName.set(nm, a);
      }

      const existingKeys = new Set(
        (competitionResults || [])
          .filter((r) => r && !r.deleted_at && !r.deletedAt)
          .map(
            (r) =>
              `${r.athlete_id || r.athleteId}::${String(r.meet_name || r.meetName || '').trim()}::${String(r.meet_date || r.meetDate || '').slice(0, 10)}::${normalizeEventKey(r.event)}::${String(r.round || '').trim()}::${String(r.mark_raw || r.markRaw || '').trim()}`
          )
      );

      const newlyCreatedAthletes = [];
      const newRecords = [];
      const touchedAthleteIds = new Set();
      let skippedDuplicateCount = 0;
      let unmatchedCount = 0;

      for (let i = 0; i < rawEntries.length; i += 1) {
        const item = rawEntries[i];
        if (!item || item.status === 'skipped') continue;

        const evt = normalizeEventKey(item.event || '');
        const val = parseAthleticMark(item.markRaw, evt);
        if (!evt || !val) continue;

        let targetAth =
          (item.matchedAthleteId && workingAthletes.get(item.matchedAthleteId)) ||
          (item.athleteId && workingAthletes.get(item.athleteId)) ||
          athByName.get(String(item.athleteName || '').trim()) ||
          null;

        if (!targetAth && autoCreateMissingAthletes && item.athleteName) {
          const newId = makeUuid(i);
          targetAth = normalizeAthleteTelemetry({
            id: newId,
            name: String(item.athleteName).trim(),
            sex: item.sex === 'female' ? 'female' : 'male',
            grade: '隊員',
            classSeat: '',
            groupId: inferGroupIdForEvent(evt, groupIds),
            mainEvent: evt,
            personalBests: [],
            specialtyMetrics: { competitionResults: [] },
          });
          workingAthletes.set(newId, targetAth);
          athByName.set(targetAth.name, targetAth);
          newlyCreatedAthletes.push(targetAth);
          touchedAthleteIds.add(newId);
        }

        if (!targetAth) {
          unmatchedCount += 1;
          continue;
        }

        const roundStr = String(item.round || '決賽').trim();
        const markRawStr = String(item.markRaw || '').trim();
        const dedupKey = `${targetAth.id}::${cleanMeetName}::${cleanMeetDate}::${evt}::${roundStr}::${markRawStr}`;
        if (existingKeys.has(dedupKey)) {
          skippedDuplicateCount += 1;
          continue;
        }
        existingKeys.add(dedupKey);

        const windNum =
          item.wind !== '' && item.wind !== null && item.wind !== undefined && Number.isFinite(Number(item.wind))
            ? Number(item.wind)
            : null;

        const rec = {
          id: makeUuid(i + 1000),
          athlete_id: targetAth.id,
          athleteId: targetAth.id,
          meet_name: cleanMeetName,
          meet_date: cleanMeetDate,
          event: evt,
          mark_raw: markRawStr,
          mark_value: val,
          wind: windNum,
          place: String(item.place || '').trim(),
          round: roundStr,
          notes: String(item.notes || '').trim(),
        };
        newRecords.push(rec);
        touchedAthleteIds.add(targetAth.id);

        // 更新暫存選手的 competitionResults 與 personalBests
        const prevSpec = targetAth.specialtyMetrics || {};
        const prevCompList = Array.isArray(prevSpec.competitionResults)
          ? prevSpec.competitionResults
          : [];
        const nextCompList = [rec, ...prevCompList.filter((r) => r.id !== rec.id)].slice(0, 120);

        const windLegal = !isWindAffectedEvent(evt) || rec.wind === null || rec.wind <= 2.0;
        const higherBetter = isHigherBetterEvent(evt);
        const prevPbs = Array.isArray(targetAth.personalBests) ? [...targetAth.personalBests] : [];
        const pbIdx = prevPbs.findIndex((p) => normalizeEventKey(p.event) === evt);
        if (windLegal) {
          if (pbIdx === -1) {
            prevPbs.push({
              event: evt,
              mark: formatAthleticMark(val, evt),
              date: cleanMeetDate,
            });
          } else {
            const oldVal = parseAthleticMark(prevPbs[pbIdx].mark, evt);
            if (!oldVal || (higherBetter ? val > oldVal : val < oldVal)) {
              prevPbs[pbIdx] = {
                ...prevPbs[pbIdx],
                event: evt,
                mark: formatAthleticMark(val, evt),
                date: cleanMeetDate,
              };
            }
          }
        }

        const updatedAth = normalizeAthleteTelemetry({
          ...targetAth,
          personalBests: prevPbs,
          specialtyMetrics: {
            ...prevSpec,
            competitionResults: nextCompList,
          },
        });
        workingAthletes.set(targetAth.id, updatedAth);
        athByName.set(updatedAth.name, updatedAth);
      }

      if (newlyCreatedAthletes.length > 0 || touchedAthleteIds.size > 0) {
        const nextAthletesList = [
          ...athletes.map((a) => workingAthletes.get(a.id) || a),
          ...newlyCreatedAthletes.map((a) => workingAthletes.get(a.id) || a),
        ];
        setAthletes(nextAthletesList);

        // 先建立雲端新選手（確保 competition_results 外鍵存在），再更新既選手
        if (isSupabaseConfigured && cloudStatus === 'connected') {
          for (const created of newlyCreatedAthletes) {
            const latest = workingAthletes.get(created.id) || created;
            if (isUuid(latest.id)) {
              await upsertAthlete(latest).catch(() => {});
            }
          }
          for (const aid of touchedAthleteIds) {
            if (newlyCreatedAthletes.some((c) => c.id === aid)) continue;
            const latest = workingAthletes.get(aid);
            if (latest && isUuid(latest.id)) {
              await upsertAthlete(latest).catch(() => {});
            }
          }
        }
      }

      if (newRecords.length > 0) {
        setCompetitionResults((prev) => [...newRecords, ...prev]);
        await upsertCompetitionResultsBatchCloud(newRecords).catch(() => {});
      }

      const parts = [`已匯入 ${newRecords.length} 筆成績`];
      if (newlyCreatedAthletes.length > 0) parts.push(`自動建檔 ${newlyCreatedAthletes.length} 位選手`);
      if (skippedDuplicateCount > 0) parts.push(`略過重複 ${skippedDuplicateCount} 筆`);
      if (unmatchedCount > 0) parts.push(`未配對 ${unmatchedCount} 筆`);
      showToast(parts.join('・'));

      return {
        importedCount: newRecords.length,
        createdAthletesCount: newlyCreatedAthletes.length,
        skippedDuplicateCount,
        unmatchedCount,
      };
    },
    [athletes, competitionResults, trainingGroups, cloudStatus, showToast]
  );

  const handleDeleteCompetitionResult = useCallback(
    async (resultId, athleteId) => {
      const targetRec =
        competitionResults.find((r) => r.id === resultId) ||
        athletes
          .find((a) => a.id === athleteId)
          ?.specialtyMetrics?.competitionResults?.find((r) => r.id === resultId);
      if (!targetRec) return;

      const resolvedAthId = athleteId || targetRec.athlete_id || targetRec.athleteId;
      const targetAth = athletes.find((a) => a.id === resolvedAthId);

      setCompetitionResults((prev) => prev.filter((r) => r.id !== resultId));
      await softDeleteCompetitionResultCloud(resultId).catch(() => {});

      if (targetAth) {
        const prevSpec = targetAth.specialtyMetrics || {};
        const nextCompList = (prevSpec.competitionResults || []).filter((r) => r.id !== resultId);
        const updatedAth = normalizeAthleteTelemetry({
          ...targetAth,
          specialtyMetrics: { ...prevSpec, competitionResults: nextCompList },
        });
        setAthletes((prev) => prev.map((a) => (a.id === targetAth.id ? updatedAth : a)));
        if (isSupabaseConfigured && cloudStatus === 'connected' && isUuid(targetAth.id)) {
          await upsertAthlete(updatedAth).catch(() => {});
        }
      }

      const trashEntry = trashApi.addToTrash({
        type: 'competition_result',
        id: resultId,
        label: `${targetAth?.name || '選手'}・${targetRec.meet_name || ''} ${targetRec.event} ${targetRec.mark_raw}`,
        payload: { record: targetRec },
      });

      undoApi.pushUndo({
        label: `已刪除賽事成績（${targetAth?.name || ''} ${targetRec.event} ${targetRec.mark_raw}）`,
        undoFn: async () => {
          setCompetitionResults((prev) => [targetRec, ...prev.filter((r) => r.id !== targetRec.id)]);
          if (trashEntry?.trashKey) trashApi.removeFromTrash(trashEntry.trashKey);
          await upsertCompetitionResultCloud(targetRec).catch(() => {});
          if (targetAth) {
            setAthletes((prev) =>
              prev.map((a) =>
                a.id === targetAth.id
                  ? normalizeAthleteTelemetry({
                      ...a,
                      specialtyMetrics: {
                        ...(a.specialtyMetrics || {}),
                        competitionResults: [
                          targetRec,
                          ...((a.specialtyMetrics?.competitionResults || []).filter(
                            (r) => r.id !== targetRec.id
                          )),
                        ],
                      },
                    })
                  : a
              )
            );
          }
        },
        redoFn: async () => {
          setCompetitionResults((prev) => prev.filter((r) => r.id !== resultId));
          await softDeleteCompetitionResultCloud(resultId).catch(() => {});
        },
      });
    },
    [competitionResults, athletes, cloudStatus, trashApi, undoApi]
  );

  const handleAthleteLifecycleChanged = useCallback(
    async (evt) => {
      if (!evt?.athleteId) return;
      if (evt.type === 'consent_updated') {
        const res = await fetchActiveConsentMap().catch(() => null);
        if (res) {
          setConsentSchemaReady(Boolean(res.schemaReady));
          setActiveConsentMap(res.map || {});
        }
      } else if (evt.type === 'pin_reset') {
        setAthletes((prev) =>
          prev.map((a) => (a.id === evt.athleteId ? { ...a, hasPin: false } : a))
        );
      } else if (evt.type === 'anonymize' || evt.type === 'hard_delete') {
        setAthletes((prev) => prev.filter((a) => a.id !== evt.athleteId));
        await refreshFromCloud({ silent: true });
      }
    },
    [refreshFromCloud]
  );

  const value = {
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
  };

  return <TeamDataContext.Provider value={value}>{children}</TeamDataContext.Provider>;
}

export function useTeamData() {
  const ctx = useContext(TeamDataContext);
  if (!ctx) throw new Error('useTeamData 必須在 TeamDataProvider 內呼叫');
  return ctx;
}
