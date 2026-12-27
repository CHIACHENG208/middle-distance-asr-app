import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  DEFAULT_TRAINING_GROUPS,
  getWorkoutGroupIds,
  normalizeTrainingGroup,
} from '../data/defaultGroups';
import { ALL_DEFAULT_WORKOUTS } from '../data/defaultWorkouts';
import { normalizeWeeklyPlan } from '../data/defaultWeeklyPlan';
import { mergeBuiltinWorkouts } from '../features/workouts/builtinWorkouts';
import { computeAthleteMetrics } from '../engine/physiology';
import { computeFullAthleteAnalytics, normalizeAthleteTelemetry } from '../engine/metricsEngine';
import {
  normalizeAppConfig,
  saveAppState,
  stripDemoDataFromAthlete,
} from '../utils/storage';
import {
  addTrainingLog,
  DEFAULT_TEAM_LOG_LOOKBACK_DAYS,
  fetchActiveConsentMap,
  fetchAppConfig,
  fetchAthleteFullTrainingLogs,
  fetchAthletes,
  fetchLoginRoster,
  fetchRecentDailyChecks,
  fetchTrainingGroups,
  fetchWeeklySheetsAndAssignments,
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
  loadLocalCompetitionResults,
  upsertCompetitionResultCloud,
} from '../services/competitionService';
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
import { isFinalTrackingError, recordCheckin } from '../services/checkinTrackService';
import { attachDailyChecks } from '../features/checkin/dailyChecks';
import { useWeeklySheets } from '../hooks/useWeeklySheets';
import { useGarminSync } from '../hooks/useGarminSync';
import { useAthleteCheckins } from '../hooks/useAthleteCheckins';
import { useTeamBackup } from '../hooks/useTeamBackup';
import { useTeamCrud } from '../hooks/useTeamCrud';
import { useUndoStack } from '../hooks/useUndoStack';
import { useTrashBin } from '../hooks/useTrashBin';
import { useCompetitionResults } from '../hooks/useCompetitionResults';
import { combinedStore } from '../services/combinedSessionService';
import { useConfig } from './ConfigContext';
import { useAuth } from './AuthContext';
import { reportCloudWriteFailure } from '../services/cloudWriteMonitor';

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
  // 有接雲端時，本機的示範選手不先放進登入名單，免得還在讀取就被點到
  const [loginRoster, setLoginRoster] = useState(() =>
    (initialState.athletes || []).filter((a) => !isSupabaseConfigured || isUuid(a.id)).map((a) => ({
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
          await restoreAthleteCloud(ath).catch(reportCloudWriteFailure('還原選手'));
        }
      } else if (entry.type === 'workout' && entry.payload) {
        setWorkouts((prev) =>
          prev.some((w) => w.id === entry.payload.id) ? prev : [...prev, entry.payload]
        );
        if (isSupabaseConfigured && cloudStatus === 'connected') {
          await restoreWorkoutCloud(entry.payload).catch(reportCloudWriteFailure('還原課表'));
        }
      } else if (entry.type === 'weekly_sheet' && entry.payload?.sheet) {
        const { sheet, assignments = [] } = entry.payload;
        weeklySheetsApiRef.current?.restoreSheetSnapshot?.(sheet, assignments);
        if (isSupabaseConfigured && cloudStatus === 'connected') {
          await restoreWeeklySheetCloud(sheet).catch(reportCloudWriteFailure('還原週課表'));
          await syncSheetAssignmentsDb(
            sheet.weekStart,
            sheet.id,
            assignments.map((a) => a.athleteId)
          ).catch(reportCloudWriteFailure('週課表指派'));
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
          await restoreTrainingLogCloud(athleteId, log).catch(reportCloudWriteFailure('還原訓練紀錄'));
        }
      } else if (entry.type === 'competition_result' && entry.payload?.record) {
        const rec = entry.payload.record;
        setCompetitionResults((prev) => (prev.some((r) => r.id === rec.id) ? prev : [rec, ...prev]));
        await upsertCompetitionResultCloud(rec).catch(reportCloudWriteFailure('賽事成績'));
      }
    },
    [cloudStatus]
  );

  const handlePermanentDeleteTrashPayload = useCallback(
    async (entry) => {
      if (!isSupabaseConfigured || cloudStatus !== 'connected') return;
      if (entry.type === 'athlete') {
        await permanentDeleteAthleteCloud(entry.id).catch(reportCloudWriteFailure('永久刪除'));
      } else if (entry.type === 'workout') {
        await permanentDeleteWorkoutCloud(entry.id).catch(reportCloudWriteFailure('永久刪除'));
      } else if (entry.type === 'weekly_sheet') {
        await permanentDeleteWeeklySheetCloud(entry.id).catch(reportCloudWriteFailure('永久刪除'));
      } else if (entry.type === 'training_log' && entry.payload?.athleteId) {
        await permanentDeleteTrainingLogCloud(entry.payload.athleteId, entry.payload.log).catch(reportCloudWriteFailure('永久刪除'));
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
    isAthleteSession: session?.role === 'athlete',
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

  // 速度：整包本機備份（可達數 MB）不再每按一下就寫，停手 800ms 後寫一次；關頁或切到背景時立刻補寫
  const pendingLocalSaveRef = useRef(null);
  useEffect(() => {
    const flush = () => {
      if (!pendingLocalSaveRef.current) return;
      const snapshot = pendingLocalSaveRef.current;
      pendingLocalSaveRef.current = null;
      saveAppState(snapshot);
    };
    const onHide = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', onHide);
    return () => {
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', onHide);
      flush();
    };
  }, []);
  useEffect(() => {
    pendingLocalSaveRef.current = {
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
    };
    const timer = window.setTimeout(() => {
      const snapshot = pendingLocalSaveRef.current;
      pendingLocalSaveRef.current = null;
      if (!snapshot) return;
      if (typeof window.requestIdleCallback === 'function') {
        window.requestIdleCallback(() => saveAppState(snapshot), { timeout: 2000 });
      } else {
        saveAppState(snapshot);
      }
    }, 1400);
    return () => window.clearTimeout(timer);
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
    // 補送時帶當初在手機上填的時間；重送也不會成功的（沒有同意書等）就不再重試
    const trackLater = (item, date, timing) =>
      recordCheckin(item.athleteId, { date, timing, note: item.note, offlineAt: item.enqueuedAt }).catch((err) => {
        if (!isFinalTrackingError(err)) throw err;
        if (item.note) reportCloudWriteFailure('想跟教練說的話')(err);
      });
    const res = await flushOfflineQueue({
      checkinMeta: (item) => trackLater(item, item.date, item.timing),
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
          // 失敗就往外拋，整筆留在佇列重試；原本在這裡吞掉錯誤，身體警訊會永久遺失
          try {
            await saveDailyRedFlagLog(item.athleteId, item.redflagLog);
          } catch (err) {
            if (err?.code !== '42501') throw err;
            // 缺少有效同意書，重送也不會成功；改為明確提示
            reportCloudWriteFailure('身體警訊回報')(err);
          }
        }
        await trackLater(item, item.log.date, 'post');
      },
      precheck: async (item) => {
        try {
          await saveDailyRedFlagLog(item.athleteId, item.row);
        } catch (err) {
          if (err?.code !== '42501') throw err;
          reportCloudWriteFailure('練前問卷')(err);
        }
        await trackLater(item, item.row.logDate, 'pre');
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
      showToast(`剛剛沒網路的 ${res.flushed} 筆紀錄補傳好了`);
    }
    return res;
  }, [showToast, session?.role]);

  // 只採用最新一次同步的結果，避免較早的請求（例如過期選手身分）較晚失敗時把狀態蓋成「離線」
  const refreshSeqRef = useRef(0);
  const refreshFromCloud = useCallback(
    async ({ silent = false } = {}) => {
      const seq = ++refreshSeqRef.current;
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

        await flushPendingOfflineMutations().catch(() => {}); // 補送失敗會留在佇列下次重試，刻意不提示

        const isStudentMode = session?.role === 'athlete';
        // 開站速度：完訓紀錄與週課表不再等主要資料回來才發，全部同時送出
        const configPromise = fetchAppConfig();
        const completionsPromise = configPromise
          .then((cfg) => fetchCloudSessionCompletions(undefined, cfg))
          .catch(() => ({ map: {} }));
        const sheetsPromise = fetchWeeklySheetsAndAssignments();
        sheetsPromise.catch(() => {}); // 失敗由 hydrateWeeklySheetsFromCloud 接手處理
        const [cloudAthletes, cloudWorkouts, cloudConfig, groupRes, consentRes, dailyChecks] = await Promise.all([
          fetchAthletes({
            logDays: DEFAULT_TEAM_LOG_LOOKBACK_DAYS,
            athleteIdOnly: isStudentMode && isUuid(session?.athleteId) ? session.athleteId : null,
          }),
          fetchWorkouts(),
          configPromise,
          fetchTrainingGroups(),
          fetchActiveConsentMap(),
          fetchRecentDailyChecks().catch(() => null), // 讀取失敗以 null 傳下去，名單會顯示「讀取失敗」，刻意不另外提示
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

        const mergedPending = mergePendingCheckinsIntoAthletes(attachDailyChecks(rawLoaded, dailyChecks));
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
            mergeBuiltinWorkouts(cloudWorkouts).map((w) => ({
              ...w,
              groupIds: getWorkoutGroupIds(w),
            }))
          );
        } else {
          Promise.all(ALL_DEFAULT_WORKOUTS.map((w) => upsertWorkout(w))).catch(() => {}); // 背景補建預設課表，非使用者操作，刻意不提示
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

        const [compRes] = await Promise.all([
          completionsPromise,
          hydrateWeeklySheetsFromCloud({
            cloudConfig,
            loadedAthletes: scopedAthletes,
            prefetched: sheetsPromise,
          }),
        ]);
        if (compRes?.map && Object.keys(compRes.map).length > 0) {
          checkinsApi.setCompletedSessions((prev) => ({ ...prev, ...compRes.map }));
        }
        if (!silent) showToast(`已同步 Supabase 雲端最新資料（近 ${DEFAULT_TEAM_LOG_LOOKBACK_DAYS} 天）`);
        return true;
      } catch (err) {
        if (seq === refreshSeqRef.current) {
          setCloudStatus(isSchemaMissingError(err) ? 'schema_missing' : 'offline');
        }
        return false;
      } finally {
        if (seq === refreshSeqRef.current) setCloudSyncing(false);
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
      flushPendingOfflineMutations().catch(() => {}); // 同上：失敗留在佇列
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
  // 速度：只重算資料有變的選手。選手物件沒換（同一個參照）就沿用上次結果；門檻一改才全部重算
  const snapshotCacheRef = useRef({ thresholds: null, byAthlete: new WeakMap() });
  const teamSnapshots = useMemo(() => {
    const cache = snapshotCacheRef.current;
    if (cache.thresholds !== appConfig.thresholds) {
      cache.thresholds = appConfig.thresholds;
      cache.byAthlete = new WeakMap();
    }
    return athletes.map((ath) => {
      const hit = cache.byAthlete.get(ath);
      if (hit) return hit;
      const snap = {
        athlete: ath,
        mas: computeAthleteMetrics(ath),
        phys: computeFullAthleteAnalytics(ath, { thresholds: appConfig.thresholds }),
      };
      cache.byAthlete.set(ath, snap);
      return snap;
    });
  }, [athletes, appConfig.thresholds]);

  const claimAthleteIdentity = useCallback(
    (athlete) => {
      if (!athlete?.id) return;
      setSelectedAthleteId(athlete.id);
      persistAthleteSession(athlete);
      showToast(`歡迎回來，${athlete.name}`);
    },
    [persistAthleteSession, showToast]
  );

  // 速度：連續修改週課表時，停手 1 秒才整包上傳一次（原本每改一格就上傳一次）
  const weeklyCloudTimerRef = useRef(null);
  const weeklyCloudPayloadRef = useRef(null);
  // 送出時才讀最新的週課表單，避免延遲送出蓋掉期間另一處剛存的課表單
  const latestSheetsRef = useRef({ sheets: weeklySheets, assignments: weeklyAssignments });
  latestSheetsRef.current = { sheets: weeklySheets, assignments: weeklyAssignments };
  const flushWeeklyStateToCloud = useCallback(() => {
    if (weeklyCloudTimerRef.current) {
      window.clearTimeout(weeklyCloudTimerRef.current);
      weeklyCloudTimerRef.current = null;
    }
    const payload = weeklyCloudPayloadRef.current;
    weeklyCloudPayloadRef.current = null;
    if (!payload) return;
    updateCloudAppConfig('weekly_plan_state', {
      ...payload,
      sheets: latestSheetsRef.current.sheets,
      assignments: latestSheetsRef.current.assignments,
    }).catch(reportCloudWriteFailure('週課表'));
  }, []);
  useEffect(() => {
    window.addEventListener('pagehide', flushWeeklyStateToCloud);
    return () => {
      window.removeEventListener('pagehide', flushWeeklyStateToCloud);
      flushWeeklyStateToCloud();
    };
  }, [flushWeeklyStateToCloud]);
  const persistWeeklyStateToCloud = useCallback(
    (nextPlan, nextHistory) => {
      if (isSupabaseConfigured && cloudStatus === 'connected') {
        weeklyCloudPayloadRef.current = { weeklyPlan: nextPlan, weeklyHistory: nextHistory };
        if (weeklyCloudTimerRef.current) window.clearTimeout(weeklyCloudTimerRef.current);
        weeklyCloudTimerRef.current = window.setTimeout(flushWeeklyStateToCloud, 1000);
      }
    },
    [cloudStatus, flushWeeklyStateToCloud]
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
    isAthleteSession: session?.role === 'athlete',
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
        upsertAthlete(updatedAthlete).catch(reportCloudWriteFailure('選手資料'));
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
            await softDeleteTrainingLogCloud(athleteId, persistedLog).catch(reportCloudWriteFailure('刪除訓練紀錄'));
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
            await restoreTrainingLogCloud(athleteId, persistedLog).catch(reportCloudWriteFailure('還原訓練紀錄'));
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
            await restoreTrainingLogCloud(athleteId, targetLog).catch(reportCloudWriteFailure('還原訓練紀錄'));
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
            await softDeleteTrainingLogCloud(athleteId, targetLog).catch(reportCloudWriteFailure('刪除訓練紀錄'));
          }
        },
      });
    },
    [athletes, cloudStatus, trashApi, undoApi, showToast]
  );

  const {
    handleAddCompetitionResult,
    handleBatchImportCompetitionResults,
    handleDeleteCompetitionResult,
  } = useCompetitionResults({
    sessionRole: session?.role,
    athletes,
    setAthletes,
    trainingGroups,
    competitionResults,
    setCompetitionResults,
    cloudStatus,
    trashApi,
    undoApi,
    showToast,
  });

  // 全能成績上次沒傳完的，教練一打開系統就補傳，不用等點進全能那一頁
  useEffect(() => {
    if (session?.role === 'coach' && cloudStatus === 'connected') combinedStore.start();
  }, [session?.role, cloudStatus]);

  const handleAthleteLifecycleChanged = useCallback(
    async (evt) => {
      if (!evt?.athleteId) return;
      if (evt.type === 'consent_updated') {
        const res = await fetchActiveConsentMap().catch(() => null); // 讀取，失敗時顯示未知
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
