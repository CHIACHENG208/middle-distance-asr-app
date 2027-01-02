import { useCallback, useEffect, useRef } from 'react';
import { getWorkoutGroupIds, normalizeTrainingGroup } from '../../data/defaultGroups';
import { normalizeWeeklyPlan } from '../../data/defaultWeeklyPlan';
import { ALL_DEFAULT_WORKOUTS } from '../../data/defaultWorkouts';
import { normalizeAthleteTelemetry } from '../../engine/metricsEngine';
import { attachDailyChecks } from '../../features/checkin/dailyChecks';
import { mergeBuiltinWorkouts } from '../../domain/workouts/builtinWorkouts';
import { fetchCloudSessionCompletions } from '../../services/sessionCompletionService';
import {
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
  upsertWorkout,
} from '../../services/supabaseClient';
import { flushOfflineQueue, queueOf, mergePendingCheckinsIntoAthletes } from '../../utils/offlineQueue';
import { normalizeAppConfig, stripDemoDataFromAthlete } from '../../utils/storage';
import { sanitizeAthletesForStudent } from '../../utils/studentPrivacy';
import { readLegacyWeekly } from '../../utils/weeklyLegacy';
import { createOfflineHandlers } from './offlineHandlers';

/** 和雲端同步：開站載入、補送離線紀錄、讀個人完整紀錄 */
export function useCloudSync({
  session,
  queueOwner = '',
  showToast,
  cloudStatus,
  setCloudStatus,
  setCloudSyncing,
  setAppConfig,
  setTrainingGroups,
  setHasGroupsSchema,
  setAthletes,
  setWorkouts,
  setSelectedAthleteId,
  setLoginRoster,
  setActiveConsentMap,
  setConsentSchemaReady,
  setWeeklyPlanState,
  setWeeklyHistory,
  setPendingOfflineCount,
  setCompletedSessions,
  hydrateWeeklySheetsFromCloud,
}) {
  const fullHistoryLoadedRef = useRef(new Set());

  const flushPendingOfflineMutations = useCallback(async () => {
    if (!isSupabaseConfigured) return { flushed: 0, remaining: 0 };
    const res = await flushOfflineQueue(createOfflineHandlers({ isAthlete: session?.role === 'athlete' }), queueOwner);
    setPendingOfflineCount(res.remaining);
    if (res.flushed > 0) {
      showToast(`剛剛沒網路的 ${res.flushed} 筆紀錄補傳好了`);
    }
    return res;
  }, [showToast, session?.role, queueOwner]);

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
        const sheetsStartedAt = Date.now();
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

        const mergedPending = mergePendingCheckinsIntoAthletes(attachDailyChecks(rawLoaded, dailyChecks), queueOf(queueOwner));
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
          const legacy = readLegacyWeekly(cloudConfig);
          if (legacy.weeklyPlan) {
            setWeeklyPlanState(normalizeWeeklyPlan(legacy.weeklyPlan));
          }
          if (legacy.weeklyHistory) {
            setWeeklyHistory(
              legacy.weeklyHistory.map((h) => ({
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
            startedAt: sheetsStartedAt,
          }),
        ]);
        if (compRes?.map && Object.keys(compRes.map).length > 0) {
          setCompletedSessions((prev) => ({ ...prev, ...compRes.map }));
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
      queueOwner,
      flushPendingOfflineMutations,
      setCloudStatus,
      setCloudSyncing,
      setAppConfig,
      showToast,
      hydrateWeeklySheetsFromCloud,
      setCompletedSessions,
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
      // 開站時沒網路：連上就重讀雲端（裡面會先補送），教練才能發布課表
      if (cloudStatus !== 'connected') {
        refreshFromCloud({ silent: true });
        return;
      }
      flushPendingOfflineMutations().catch(() => {}); // 同上：失敗留在佇列
    };
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [cloudStatus, refreshFromCloud, flushPendingOfflineMutations]);

  return { flushPendingOfflineMutations, refreshFromCloud, loadFullHistoryForAthlete };
}
