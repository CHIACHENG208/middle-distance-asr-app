import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { DEFAULT_ATHLETES } from '../data/defaultAthletes';
import {
  DEFAULT_TRAINING_GROUPS,
  getWorkoutGroupIds,
  normalizeTrainingGroup,
} from '../data/defaultGroups';
import { ALL_DEFAULT_WORKOUTS } from '../data/defaultWorkouts';
import {
  buildDefaultWeeklyHistory,
  buildWeeklyTemplate,
  normalizeWeeklyPlan,
} from '../data/defaultWeeklyPlan';
import { computeAthleteMetrics, parseTimeToSec } from '../engine/physiology';
import {
  computeFullAthleteAnalytics,
  normalizeAthleteTelemetry,
  parseExternalCsvActivities,
} from '../engine/metricsEngine';
import {
  DEFAULT_APP_CONFIG,
  exportBackupJson,
  loadAppState,
  mergeJumpWorkoutsIntoList,
  normalizeAppConfig,
  saveAppState,
  stripDemoDataFromAthlete,
  validateBackupPayload,
} from '../utils/storage';
import { assignWorkoutToWeeklyPlan } from '../utils/weeklyAssigner';
import {
  addTrainingLog,
  deleteAthleteDb,
  deleteTrainingGroupDb,
  deleteTrainingLogByRef,
  deleteWorkoutDb,
  fetchAppConfig,
  fetchAthletes,
  fetchSyncAuditLogs,
  fetchTrainingGroups,
  fetchWorkouts,
  insertSyncAuditLog,
  isSchemaMissingError,
  isSupabaseConfigured,
  isUuid,
  syncJumpWorkoutsToSupabase,
  updateAppConfig as updateCloudAppConfig,
  updateCoachPassword as rpcUpdateCoachPassword,
  updateTrainingLogByRef,
  upsertAthlete,
  upsertTrainingGroup,
  upsertTrainingLogsBatch,
  upsertWorkout,
  verifyCoachLogin as rpcVerifyCoachLogin,
} from '../services/supabaseClient';
import {
  mergeSyncedGarminData,
  rawSyncRecordToAppLog,
  requestGarminSync,
} from '../lib/garminSyncService';
import { usePwaInstall } from '../utils/usePwaInstall';

const COACH_AUTH_KEY = 'mdjh_coach_auth';
const ATHLETE_ID_KEY = 'mdjh_athlete_id';
const THEME_STORAGE_KEY = 'asr_theme_mode_v1';

const AppContext = createContext(null);

function loadInitialSession() {
  try {
    if (window.sessionStorage.getItem(COACH_AUTH_KEY) === 'true') {
      return { role: 'coach', name: '教練' };
    }
    const savedAthId = window.localStorage.getItem(ATHLETE_ID_KEY);
    if (savedAthId) {
      return { role: 'athlete', athleteId: savedAthId };
    }
  } catch {
    // ignore storage access issues
  }
  return null;
}

export function AppProvider({ children }) {
  const initialState = useMemo(() => loadAppState(), []);
  const [trainingGroups, setTrainingGroups] = useState(initialState.trainingGroups);
  const [hasGroupsSchema, setHasGroupsSchema] = useState(false);
  const [athletes, setAthletes] = useState(initialState.athletes);
  const [workouts, setWorkouts] = useState(() =>
    initialState.workouts.map((w) => ({ ...w, groupIds: getWorkoutGroupIds(w) }))
  );
  const [selectedAthleteId, setSelectedAthleteId] = useState(initialState.selectedAthleteId);
  const [weeklyPlan, setWeeklyPlanState] = useState(initialState.weeklyPlan);
  const [weeklyHistory, setWeeklyHistory] = useState(initialState.weeklyHistory);
  const [appConfig, setAppConfig] = useState(initialState.appConfig);
  const [completedSessions, setCompletedSessions] = useState(initialState.completedSessions);

  // 認證與身分狀態（嚴格遵守：教練需經 sessionStorage mdjh_coach_auth，選手採 localStorage mdjh_athlete_id）
  const [session, setSession] = useState(() => loadInitialSession());

  // 雲端同步狀態：'loading' | 'connected' | 'schema_missing' | 'offline'
  const [cloudStatus, setCloudStatus] = useState(
    isSupabaseConfigured ? 'loading' : 'offline'
  );
  const [cloudSyncing, setCloudSyncing] = useState(false);

  // 課表篩選與主題
  const [readiness, setReadiness] = useState('normal');
  const [darkMode, setDarkMode] = useState(() => {
    try {
      return window.localStorage.getItem(THEME_STORAGE_KEY) === 'dark';
    } catch {
      return false;
    }
  });

  // 同步中狀態與共用彈窗／抽屜
  const [syncingAthleteId, setSyncingAthleteId] = useState(null);
  const [syncAuditDrawerOpen, setSyncAuditDrawerOpen] = useState(false);
  const [activeSyncAuditReport, setActiveSyncAuditReport] = useState(null);
  const [syncAuditHistory, setSyncAuditHistory] = useState([]);
  const [layoutStudioOpen, setLayoutStudioOpen] = useState(false);
  const [athleteModalState, setAthleteModalState] = useState({ open: false, athlete: null });
  const [detailState, setDetailState] = useState(null);
  const [workoutEditorState, setWorkoutEditorState] = useState({ open: false, workout: null });
  const [pwaModalOpen, setPwaModalOpen] = useState(false);
  const [toast, setToast] = useState(null);

  const pwa = usePwaInstall();

  const showToast = useCallback((msg, type = 'info') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  }, []);

  // 本機離線快取備份
  useEffect(() => {
    saveAppState({
      trainingGroups,
      athletes,
      workouts,
      selectedAthleteId,
      weeklyPlan,
      weeklyHistory,
      appConfig,
      completedSessions,
    });
  }, [trainingGroups, athletes, workouts, selectedAthleteId, weeklyPlan, weeklyHistory, appConfig, completedSessions]);

  const siteTitle = appConfig?.site_brand?.title || '明德田徑訓練課表管理系統';

  useEffect(() => {
    document.title = siteTitle;
  }, [siteTitle]);

  // 深淺色主題同步
  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, darkMode ? 'dark' : 'light');
    } catch {
      // ignore
    }
  }, [darkMode]);

  // 從 Supabase 雲端載入全隊選手、訓練日誌、課表庫、動態設定與週課表
  const refreshFromCloud = useCallback(async ({ silent = false } = {}) => {
    if (!isSupabaseConfigured) {
      setCloudStatus('offline');
      return false;
    }
    setCloudSyncing(true);
    try {
      const [cloudAthletes, cloudWorkouts, cloudConfig, groupRes] = await Promise.all([
        fetchAthletes(),
        fetchWorkouts(),
        fetchAppConfig(),
        fetchTrainingGroups(),
      ]);

      setCloudStatus('connected');
      setHasGroupsSchema(Boolean(groupRes.schemaReady));

      if (Array.isArray(groupRes.groups) && groupRes.groups.length > 0) {
        setTrainingGroups(groupRes.groups);
      } else if (Array.isArray(cloudConfig?.custom_groups) && cloudConfig.custom_groups.length > 0) {
        setTrainingGroups(
          cloudConfig.custom_groups.map((g, idx) => normalizeTrainingGroup(g, idx + 1))
        );
      }

      if (Array.isArray(cloudAthletes) && cloudAthletes.length > 0) {
        const cleanedCloudAthletes = cloudAthletes
          .map(stripDemoDataFromAthlete)
          .map(normalizeAthleteTelemetry);
        setAthletes(cleanedCloudAthletes);
        setSelectedAthleteId((prev) =>
          cleanedCloudAthletes.some((a) => a.id === prev) ? prev : cleanedCloudAthletes[0].id
        );
      }

      if (Array.isArray(cloudWorkouts) && cloudWorkouts.length > 0) {
        const mergedWithJumps = mergeJumpWorkoutsIntoList(cloudWorkouts).map((w) => ({
          ...w,
          groupIds: getWorkoutGroupIds(w),
        }));
        setWorkouts(mergedWithJumps);
      } else {
        // 首次建表後自動將 38 組標準課表寫入 Supabase workouts 表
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

      if (!silent) {
        showToast('已同步 Supabase 雲端最新資料');
      }
      return true;
    } catch (err) {
      if (isSchemaMissingError(err)) {
        setCloudStatus('schema_missing');
      } else {
        setCloudStatus('offline');
      }
      return false;
    } finally {
      setCloudSyncing(false);
    }
  }, [showToast]);

  useEffect(() => {
    refreshFromCloud({ silent: true });
  }, [refreshFromCloud]);

  // 確保選手端僅鎖定本人資料；教練端可自由切換全隊
  const effectiveAthleteId = useMemo(() => {
    if (session?.role === 'athlete') {
      if (athletes.some((a) => a.id === session.athleteId)) {
        return session.athleteId;
      }
      return athletes[0]?.id;
    }
    return athletes.some((a) => a.id === selectedAthleteId)
      ? selectedAthleteId
      : athletes[0]?.id;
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

  const currentMetrics = useMemo(
    () => computeAthleteMetrics(currentAthlete),
    [currentAthlete]
  );

  const fullPhysiology = useMemo(
    () => computeFullAthleteAnalytics(currentAthlete, { thresholds: appConfig.thresholds }),
    [currentAthlete, appConfig.thresholds]
  );

  const teamSnapshots = useMemo(
    () =>
      athletes.map((ath) => {
        const mas = computeAthleteMetrics(ath);
        const phys = computeFullAthleteAnalytics(ath, { thresholds: appConfig.thresholds });
        return { athlete: ath, mas, phys };
      }),
    [athletes, appConfig.thresholds]
  );

  // ==================== 認證與身分分流方法 ====================

  const loginAsCoach = async (username, password) => {
    const res = await rpcVerifyCoachLogin(username, password);
    if (!res.ok) {
      return { ok: false, error: '帳號或密碼錯誤' };
    }
    try {
      window.sessionStorage.setItem(COACH_AUTH_KEY, 'true');
    } catch {
      // ignore
    }
    setSession({ role: 'coach', name: '教練' });
    if (res.source === 'fallback_uninitialized') {
      showToast('已登入教練後台（提醒：請至 Supabase SQL Editor 執行 schema.sql 啟用雲端資料庫）');
    } else {
      showToast('教練驗證成功，已進入管理後台');
    }
    return { ok: true, source: res.source };
  };

  const claimAthleteIdentity = (athlete) => {
    if (!athlete?.id) return;
    try {
      window.localStorage.setItem(ATHLETE_ID_KEY, athlete.id);
      window.sessionStorage.removeItem(COACH_AUTH_KEY);
    } catch {
      // ignore
    }
    setSelectedAthleteId(athlete.id);
    setSession({ role: 'athlete', athleteId: athlete.id, name: athlete.name });
    showToast(`歡迎回來，${athlete.name}`);
  };

  const registerNewAthlete = async ({
    name,
    groupId = 'distance',
    grade = '國二',
    sex = 'male',
    age = 14,
    mainEvent = '1500m',
    pb1500m = '',
    pb3000m = '',
    specialtyMark = '',
  }) => {
    const trimmedName = String(name || '').trim();
    if (!trimmedName) throw new Error('請輸入姓名');

    const parsed3000 = parseTimeToSec(pb3000m);
    const parsed1500 = parseTimeToSec(pb1500m);
    const masValue = parsed3000 > 300 ? parsed3000 : 720; // 預設 12:00
    const target1500Sec = parsed1500 > 180 ? parsed1500 : 300;
    const target800Sec = Math.round(target1500Sec * 0.52);

    const personalBests = [];
    if (groupId === 'distance') {
      if (pb1500m.trim()) {
        personalBests.push({ id: `pb-reg-1500-${Date.now()}`, event: '1500m', mark: pb1500m.trim() });
      }
      if (pb3000m.trim()) {
        personalBests.push({ id: `pb-reg-3000-${Date.now()}`, event: '3000m', mark: pb3000m.trim() });
      }
    } else if (specialtyMark.trim()) {
      personalBests.push({
        id: `pb-reg-spec-${Date.now()}`,
        event: mainEvent,
        mark: specialtyMark.trim(),
      });
    }

    const specialtyMetrics = {};
    if (groupId === 'sprint' && specialtyMark.trim()) {
      if (mainEvent === '100m') specialtyMetrics.pb100 = specialtyMark.trim();
      else if (mainEvent === '200m') specialtyMetrics.pb200 = specialtyMark.trim();
    } else if (groupId === 'jumps' && specialtyMark.trim()) {
      if (mainEvent === '跳高') specialtyMetrics.pbHighJump = specialtyMark.trim();
      else specialtyMetrics.pbLongJump = specialtyMark.trim();
    }

    const draft = normalizeAthleteTelemetry({
      id: `ath-${Date.now()}`,
      name: trimmedName,
      groupId,
      specialtyMetrics,
      grade,
      sex,
      age: Number(age) || (grade === '國一' ? 13 : grade === '國三' ? 15 : 14),
      mainEvent,
      masMethod: '3000m',
      masValue,
      mssMethod: '30m_fly',
      mssValue: sex === 'female' ? 4.2 : 3.8,
      mssStatus: 'estimated',
      target800Sec,
      target1500Sec,
      personalBests,
      notes: '新隊員自助註冊建立，30m 飛躍跑待補測。',
    });

    let created = draft;
    if (isSupabaseConfigured && cloudStatus === 'connected') {
      try {
        created = await upsertAthlete(draft);
      } catch (err) {
        if (!isSchemaMissingError(err)) throw err;
      }
    }

    setAthletes((prev) => [...prev, created]);
    try {
      window.localStorage.setItem(ATHLETE_ID_KEY, created.id);
      window.sessionStorage.removeItem(COACH_AUTH_KEY);
    } catch {
      // ignore
    }
    setSelectedAthleteId(created.id);
    setSession({ role: 'athlete', athleteId: created.id, name: created.name });
    showToast(`已完成註冊並登入：${created.name}`);
    return created;
  };

  const logout = () => {
    try {
      window.sessionStorage.removeItem(COACH_AUTH_KEY);
      window.localStorage.removeItem(ATHLETE_ID_KEY);
    } catch {
      // ignore
    }
    setSession(null);
  };

  const handleUpdateCoachPassword = async (oldPass, newPass) => {
    const ok = await rpcUpdateCoachPassword(oldPass, newPass);
    if (!ok) {
      showToast('原密碼不正確，請重新確認', 'error');
      return false;
    }
    showToast('已更新雲端教練密碼');
    return true;
  };

  // ==================== 週課表雲端寫回封裝 ====================

  const persistWeeklyStateToCloud = useCallback(
    (nextPlan, nextHistory) => {
      if (isSupabaseConfigured && cloudStatus === 'connected') {
        updateCloudAppConfig('weekly_plan_state', {
          weeklyPlan: nextPlan,
          weeklyHistory: nextHistory,
        }).catch(() => {});
      }
    },
    [cloudStatus]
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

  // ==================== 選手 CRUD（本機 + Supabase 雙寫） ====================

  const handleSaveAthlete = async (saved) => {
    const normalized = normalizeAthleteTelemetry(saved);
    let finalAthlete = normalized;

    if (isSupabaseConfigured && cloudStatus === 'connected') {
      try {
        const cloudSaved = await upsertAthlete(normalized);
        finalAthlete = normalizeAthleteTelemetry({
          ...cloudSaved,
          trainingLog: normalized.trainingLog,
        });
      } catch (err) {
        if (!isSchemaMissingError(err)) {
          showToast(`雲端儲存失敗：${err.message}`, 'error');
        }
      }
    }

    setAthletes((prev) => {
      const exists = prev.some((a) => a.id === normalized.id || a.id === finalAthlete.id);
      return exists
        ? prev.map((a) =>
            a.id === normalized.id || a.id === finalAthlete.id ? finalAthlete : a
          )
        : [...prev, finalAthlete];
    });
    setSelectedAthleteId(finalAthlete.id);
    setAthleteModalState({ open: false, athlete: null });
    showToast(`已儲存選手資料：${finalAthlete.name}`);
  };

  const handleInlineUpdateAthlete = async (updated) => {
    const normalized = normalizeAthleteTelemetry(updated);
    setAthletes((prev) => prev.map((a) => (a.id === normalized.id ? normalized : a)));

    if (isSupabaseConfigured && cloudStatus === 'connected' && isUuid(normalized.id)) {
      upsertAthlete(normalized).catch(() => {});
    }
  };

  const handleDeleteAthlete = async (id) => {
    if (athletes.length <= 1) return;
    const next = athletes.filter((a) => a.id !== id);
    setAthletes(next);
    if (selectedAthleteId === id) setSelectedAthleteId(next[0].id);
    setAthleteModalState({ open: false, athlete: null });

    if (isSupabaseConfigured && cloudStatus === 'connected' && isUuid(id)) {
      deleteAthleteDb(id).catch(() => {});
    }
    showToast('已刪除選手資料');
  };

  // ==================== 課表 CRUD ====================

  const handleSaveWorkout = async (saved) => {
    setWorkouts((prev) => {
      const exists = prev.some((w) => w.id === saved.id);
      return exists ? prev.map((w) => (w.id === saved.id ? saved : w)) : [...prev, saved];
    });
    setWorkoutEditorState({ open: false, workout: null });

    if (isSupabaseConfigured && cloudStatus === 'connected') {
      upsertWorkout(saved).catch(() => {});
    }
    showToast(`已儲存課表：${saved.name}`);
  };

  const handleDeleteWorkout = async (id) => {
    if (workouts.length <= 1) {
      showToast('至少須保留一組課表', 'error');
      return;
    }
    setWorkouts((prev) => prev.filter((w) => w.id !== id));
    if (detailState?.workoutId === id) setDetailState(null);

    if (isSupabaseConfigured && cloudStatus === 'connected') {
      deleteWorkoutDb(id).catch(() => {});
    }
    showToast('已刪除課表');
  };

  const handleAssignWorkoutToWeekly = (options) => {
    setWeeklyPlan((prev) => assignWorkoutToWeeklyPlan(prev, options));
    const targetWorkout = workouts.find((w) => w.id === options.workoutId);
    showToast(`已將「${targetWorkout?.name || '課表'}」指派至週課表`);
  };

  // ==================== 週期紀錄管理 ====================

  const handleSaveCurrentToHistory = (customLabel) => {
    const nextNum = (weeklyHistory?.length || 0) + 1;
    const label = customLabel || `第 ${nextNum} 週 (${weeklyPlan.targetPhase || 'SPP'})`;
    const snapshot = JSON.parse(JSON.stringify(normalizeWeeklyPlan(weeklyPlan)));
    const entry = {
      id: `hist-${Date.now()}`,
      label,
      savedAt: new Date().toISOString().slice(0, 10),
      plan: snapshot,
    };
    const nextHistory = [...weeklyHistory, entry];
    setWeeklyHistory(nextHistory);
    persistWeeklyStateToCloud(weeklyPlan, nextHistory);
    showToast(`已儲存週課表紀錄：${label}`);
  };

  const handleDeleteHistoryItem = (id) => {
    const nextHistory = weeklyHistory.filter((item) => item.id !== id);
    setWeeklyHistory(nextHistory);
    persistWeeklyStateToCloud(weeklyPlan, nextHistory);
    showToast('已刪除該筆週紀錄');
  };

  const handleLoadHistoryToEditor = (plan, label) => {
    const nextPlan = JSON.parse(JSON.stringify(normalizeWeeklyPlan(plan)));
    setWeeklyPlanState(nextPlan);
    persistWeeklyStateToCloud(nextPlan, weeklyHistory);
    showToast(`已載入「${label}」至週課表編輯器`);
  };

  // ==================== 訓練組別管理 (training_groups) ====================

  const handleSaveTrainingGroup = async (groupInput) => {
    const norm = normalizeTrainingGroup(groupInput, trainingGroups.length + 1);
    const nextGroups = trainingGroups.some((g) => g.id === norm.id)
      ? trainingGroups.map((g) => (g.id === norm.id ? norm : g))
      : [...trainingGroups, norm];
    setTrainingGroups(nextGroups);

    if (isSupabaseConfigured && cloudStatus === 'connected') {
      if (hasGroupsSchema) {
        upsertTrainingGroup(norm).catch(() => {});
      } else {
        updateCloudAppConfig('custom_groups', nextGroups).catch(() => {});
      }
    }
    showToast(`已儲存訓練組別：${norm.name}`);
  };

  const handleDeleteTrainingGroup = async (groupId) => {
    if (['distance', 'sprint', 'jumps'].includes(groupId)) {
      showToast('系統內建核心組別不可刪除', 'error');
      return;
    }
    const nextGroups = trainingGroups.filter((g) => g.id !== groupId);
    setTrainingGroups(nextGroups);
    if (isSupabaseConfigured && cloudStatus === 'connected') {
      if (hasGroupsSchema) {
        deleteTrainingGroupDb(groupId).catch(() => {});
      } else {
        updateCloudAppConfig('custom_groups', nextGroups).catch(() => {});
      }
    }
    showToast('已移除自訂組別');
  };

  // ==================== 系統動態設定（含 v2.2 工作區自由度與手錶同步規則） ====================

  const updateAppConfig = async (nextPartial, { silent = false } = {}) => {
    const merged = normalizeAppConfig({
      ...appConfig,
      ...nextPartial,
      site_brand: {
        ...appConfig.site_brand,
        ...(nextPartial.site_brand || {}),
      },
      athlete_ui: {
        ...appConfig.athlete_ui,
        ...(nextPartial.athlete_ui || {}),
      },
      thresholds: {
        ...appConfig.thresholds,
        ...(nextPartial.thresholds || {}),
      },
      watch_sync_rules: {
        ...appConfig.watch_sync_rules,
        ...(nextPartial.watch_sync_rules || {}),
      },
      coach_ui_layout: {
        ...appConfig.coach_ui_layout,
        ...(nextPartial.coach_ui_layout || {}),
      },
      shoe_options: nextPartial.shoe_options ?? appConfig.shoe_options,
    });
    setAppConfig(merged);

    if (isSupabaseConfigured && cloudStatus === 'connected') {
      try {
        const tasks = [];
        if (nextPartial.site_brand) tasks.push(updateCloudAppConfig('site_brand', merged.site_brand));
        if (nextPartial.athlete_ui) tasks.push(updateCloudAppConfig('athlete_ui', merged.athlete_ui));
        if (nextPartial.thresholds) tasks.push(updateCloudAppConfig('thresholds', merged.thresholds));
        if (nextPartial.watch_sync_rules) {
          tasks.push(updateCloudAppConfig('watch_sync_rules', merged.watch_sync_rules));
        }
        if (nextPartial.coach_ui_layout) {
          tasks.push(updateCloudAppConfig('coach_ui_layout', merged.coach_ui_layout));
        }
        if (nextPartial.shoe_options) {
          tasks.push(updateCloudAppConfig('shoe_options', merged.shoe_options));
        }
        if (tasks.length > 0) {
          await Promise.all(tasks);
        }
      } catch (err) {
        if (!isSchemaMissingError(err) && !silent) {
          showToast(`雲端設定同步異常：${err.message}`, 'error');
          return;
        }
      }
    }
    if (!silent && !nextPartial.coach_ui_layout) {
      showToast('已更新網頁與系統設定');
    }
  };

  // ==================== 選手完成勾選、快速回報與 CSV 匯入 ====================

  const toggleSessionCompleted = (athleteId, dayKey, sessionId) => {
    const key = `${athleteId}:${dayKey}:${sessionId}`;
    setCompletedSessions((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const isSessionCompleted = (athleteId, dayKey, sessionId) =>
    Boolean(completedSessions[`${athleteId}:${dayKey}:${sessionId}`]);

  const submitAthleteCheckin = async (athleteId, payload) => {
    const target = athletes.find((a) => a.id === athleteId);
    if (!target) return;

    const distKm = Number(payload.distanceKm) || 0;
    const durationMin = Number(payload.durationMin) || 0;
    const avgHr = Number(payload.avgHr) || 148;
    const cr10 = Number(payload.cr10) || 4;
    const doms = Number(payload.doms) || 2;
    const borg = Math.min(20, Math.max(6, Math.round(6 + cr10 * 1.4)));

    const newLog = {
      id: `checkin-${Date.now()}`,
      date: payload.date || new Date().toISOString().slice(0, 10),
      source: 'Manual',
      shoeId: payload.shoeId || undefined,
      shoeName: payload.shoeName || undefined,
      note: payload.title?.trim() || '選手回報訓練',
      distanceKm: distKm > 0 ? distKm : undefined,
      durationMin,
      avgHr,
      cr10,
      borg,
      doms,
      hrvMs: Number(payload.hrvMs) > 10 ? Number(payload.hrvMs) : undefined,
      sleepHours: Number(payload.sleepHours) > 0 ? Number(payload.sleepHours) : undefined,
    };

    const nextGear = (target.gear || []).map((g) => {
      const matched =
        (payload.shoeId && g.id === payload.shoeId) ||
        (payload.shoeName && g.name === payload.shoeName);
      if (matched && distKm > 0) {
        return { ...g, distanceKm: Number((g.distanceKm + distKm).toFixed(1)) };
      }
      return g;
    });

    const updated = normalizeAthleteTelemetry({
      ...target,
      trainingLog: [...(target.trainingLog || []), newLog],
      gear: nextGear,
      hrv: {
        ...target.hrv,
        todayRmssd:
          Number(payload.hrvMs) > 10 ? Number(payload.hrvMs) : target.hrv?.todayRmssd,
        todayRhr:
          Number(payload.rhrBpm) > 30 ? Number(payload.rhrBpm) : target.hrv?.todayRhr,
      },
      sleep: {
        ...target.sleep,
        hours:
          Number(payload.sleepHours) > 0
            ? Number(payload.sleepHours)
            : target.sleep?.hours,
      },
      subjective: { borg, cr10, durationMin, doms, avgHr },
      injuryStatus: Array.isArray(payload.injuryStatus)
        ? payload.injuryStatus
        : target.injuryStatus,
    });

    setAthletes((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));

    if (isSupabaseConfigured && cloudStatus === 'connected' && isUuid(updated.id)) {
      try {
        await Promise.all([addTrainingLog(updated.id, newLog), upsertAthlete(updated)]);
      } catch (err) {
        if (!isSchemaMissingError(err)) {
          showToast(`已暫存本機，雲端同步異常：${err.message}`, 'error');
          return;
        }
      }
    }
    showToast('已送出今日訓練與身體狀態回報');
  };

  const importAthleteCsvLogs = async (athleteId, csvText) => {
    const target = athletes.find((a) => a.id === athleteId);
    if (!target) return 0;
    const parsed = parseExternalCsvActivities(csvText);
    if (parsed.length === 0) {
      showToast('未能解析有效 CSV 紀錄，請確認欄位包含日期、距離或時間', 'error');
      return 0;
    }

    const updated = normalizeAthleteTelemetry({
      ...target,
      trainingLog: [...(target.trainingLog || []), ...parsed],
    });
    setAthletes((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));

    if (isSupabaseConfigured && cloudStatus === 'connected' && isUuid(updated.id)) {
      Promise.all(parsed.map((row) => addTrainingLog(updated.id, row))).catch(() => {});
    }
    showToast(`已匯入 ${parsed.length} 筆 CSV 訓練紀錄`);
    return parsed.length;
  };

  // ==================== Garmin / Intervals.icu 同步與匯入檢核報告 ====================

  const openSyncAuditDrawer = useCallback(
    async (athleteId = null) => {
      const targetId = athleteId || effectiveAthleteId;
      const target = athletes.find((a) => a.id === targetId) || currentAthlete;
      if (isSupabaseConfigured && cloudStatus === 'connected' && target && isUuid(target.id)) {
        try {
          const history = await fetchSyncAuditLogs(target.id, 10);
          setSyncAuditHistory(history);
          if (history.length > 0 && (!activeSyncAuditReport || activeSyncAuditReport.athleteId !== target.id)) {
            const first = history[0];
            setActiveSyncAuditReport({
              id: first.id,
              athleteId: target.id,
              athleteName: target.name,
              dateRange: first.date_range,
              syncedAt: first.synced_at,
              items: Array.isArray(first.items) ? first.items : [],
            });
          }
        } catch {
          // ignore
        }
      }
      if (!activeSyncAuditReport && target) {
        setActiveSyncAuditReport({
          athleteId: target.id,
          athleteName: target.name,
          dateRange: '',
          syncedAt: target.lastGarminSyncAt || null,
          items: [],
        });
      }
      setSyncAuditDrawerOpen(true);
    },
    [effectiveAthleteId, athletes, currentAthlete, cloudStatus, activeSyncAuditReport]
  );

  const syncAthleteGarmin = async (athleteId, days = null, { openDrawer = null } = {}) => {
    const target = athletes.find((a) => a.id === athleteId);
    if (!target) return { ok: false, error: '找不到選手資料' };

    if (!target.intervalsApiKey) {
      showToast(
        `${target.name} 尚未填寫 Intervals.icu API Key，請先於選手資料綁定`,
        'error'
      );
      return { ok: false, missingCredentials: true };
    }

    const syncDays = Number(days) > 0 ? Number(days) : appConfig.watch_sync_rules?.default_sync_days || 14;
    const allowedActivityTypes = appConfig.watch_sync_rules?.allowed_activity_types;

    setSyncingAthleteId(target.id);
    try {
      const result = await requestGarminSync(target, {
        days: syncDays,
        allowedActivityTypes,
      });
      const { addedCount, updatedCount, updatedAthlete } = mergeSyncedGarminData(target, result);
      await handleInlineUpdateAthlete(updatedAthlete);

      // 雙重保險：若後端 Function 因環境變數未直寫雲端，由前端即時批次寫入 training_logs 與 sync_audit_logs
      if (
        !result.persistedToCloud &&
        isSupabaseConfigured &&
        cloudStatus === 'connected' &&
        isUuid(target.id)
      ) {
        if (Array.isArray(result.activities) && result.activities.length > 0) {
          upsertTrainingLogsBatch(target.id, result.activities).catch(() => {});
        }
        insertSyncAuditLog({
          athlete_id: target.id,
          date_range: result.dateRange || '',
          imported_count: result.importedCount ?? addedCount,
          updated_count: result.updatedCount ?? updatedCount,
          skipped_count: result.skippedCount ?? 0,
          warning_count: result.warningCount ?? 0,
          items: Array.isArray(result.auditItems) ? result.auditItems : [],
        }).catch(() => {});
      }

      const report = {
        id: `sync-${Date.now()}`,
        athleteId: target.id,
        athleteName: target.name,
        dateRange: result.dateRange || `近 ${syncDays} 天`,
        syncedAt: result.syncedAt || new Date().toISOString(),
        items: Array.isArray(result.auditItems) ? result.auditItems : [],
      };
      setActiveSyncAuditReport(report);

      const shouldOpen =
        openDrawer !== null
          ? Boolean(openDrawer)
          : appConfig.watch_sync_rules?.auto_show_audit_drawer !== false;
      if (shouldOpen) {
        setSyncAuditDrawerOpen(true);
      }

      showToast(
        `${target.name} 同步完成：新增 ${addedCount} 筆、更新 ${updatedCount} 筆${
          result.skippedCount ? `、略過 ${result.skippedCount} 筆` : ''
        }`
      );
      return {
        ok: true,
        addedCount,
        updatedCount,
        syncedCount: result.syncedCount,
        auditItems: report.items,
      };
    } catch (err) {
      showToast(err.message || 'Garmin 同步失敗', 'error');
      return { ok: false, error: err.message };
    } finally {
      setSyncingAthleteId(null);
    }
  };

  const syncTeamGarmin = async (days = null) => {
    const bound = athletes.filter((a) => Boolean(a.intervalsApiKey));
    if (bound.length === 0) {
      showToast('目前尚無選手綁定 Intervals.icu 金鑰，請先點擊選手「選手資料」完成綁定', 'error');
      return;
    }
    let totalAdded = 0;
    let successCount = 0;
    for (const ath of bound) {
      const res = await syncAthleteGarmin(ath.id, days, { openDrawer: false });
      if (res.ok) {
        successCount += 1;
        totalAdded += res.addedCount || 0;
      }
    }
    showToast(`全隊同步完成：成功 ${successCount}/${bound.length} 人，新增 ${totalAdded} 筆活動`);
  };

  const handleRemoveAuditItems = async (externalIds = []) => {
    if (!activeSyncAuditReport || externalIds.length === 0) return;
    const extSet = new Set(externalIds);
    const target = athletes.find((a) => a.id === activeSyncAuditReport.athleteId);
    if (target) {
      const nextLogs = (target.trainingLog || []).filter(
        (l) => !extSet.has(l.externalId) && !extSet.has(l.id)
      );
      const updated = normalizeAthleteTelemetry({ ...target, trainingLog: nextLogs });
      setAthletes((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));

      if (isSupabaseConfigured && cloudStatus === 'connected' && isUuid(target.id)) {
        Promise.all(
          externalIds.map((extId) => deleteTrainingLogByRef(target.id, { externalId: extId }))
        ).catch(() => {});
      }
    }
    setActiveSyncAuditReport((prev) =>
      prev
        ? {
            ...prev,
            items: (prev.items || []).map((it) =>
              extSet.has(it.external_id) ? { ...it, status: 'removed' } : it
            ),
          }
        : prev
    );
    showToast(`已從訓練紀錄移除 ${externalIds.length} 筆活動`);
  };

  const handleEditAuditItem = async (externalId, patch) => {
    if (!activeSyncAuditReport || !externalId) return;
    const target = athletes.find((a) => a.id === activeSyncAuditReport.athleteId);
    if (target) {
      const nextLogs = (target.trainingLog || []).map((l) =>
        l.externalId === externalId || l.id === externalId
          ? {
              ...l,
              note: patch.title ?? l.note,
              distanceKm: patch.distanceKm ?? l.distanceKm,
              durationMin: patch.durationMin ?? l.durationMin,
              avgHr: patch.avgHr ?? l.avgHr,
            }
          : l
      );
      const updated = normalizeAthleteTelemetry({ ...target, trainingLog: nextLogs });
      setAthletes((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));

      if (isSupabaseConfigured && cloudStatus === 'connected' && isUuid(target.id)) {
        updateTrainingLogByRef(target.id, { externalId }, patch).catch(() => {});
      }
    }
    setActiveSyncAuditReport((prev) =>
      prev
        ? {
            ...prev,
            items: (prev.items || []).map((it) =>
              it.external_id === externalId
                ? {
                    ...it,
                    title: patch.title ?? it.title,
                    summary: {
                      ...it.summary,
                      distance_km: patch.distanceKm ?? it.summary?.distance_km,
                      duration_min: patch.durationMin ?? it.summary?.duration_min,
                      avg_hr: patch.avgHr || null,
                    },
                  }
                : it
            ),
          }
        : prev
    );
    showToast('已更新該筆手錶紀錄數值');
  };

  const handleForceImportAuditItem = async (auditItem) => {
    if (!activeSyncAuditReport || !auditItem) return;
    const target = athletes.find((a) => a.id === activeSyncAuditReport.athleteId);
    if (!target) return;

    const rawRec = auditItem.rawRecord || {
      athlete_id: target.id,
      external_id: auditItem.external_id,
      log_date: auditItem.date,
      source: 'Garmin',
      activity_type: auditItem.activity_type,
      title: auditItem.title,
      distance_km: auditItem.summary?.distance_km ?? 0,
      duration_min: auditItem.summary?.duration_min ?? 0,
      avg_hr: auditItem.summary?.avg_hr ?? null,
      hrv_ms: auditItem.summary?.hrv_ms ?? null,
    };

    const appLog = rawSyncRecordToAppLog(rawRec, target.subjective?.doms || 1);
    const exists = (target.trainingLog || []).some((l) => l.externalId === auditItem.external_id);
    const nextLogs = exists
      ? target.trainingLog
      : [...(target.trainingLog || []), appLog].sort((a, b) =>
          String(a.date).localeCompare(String(b.date))
        );

    const updated = normalizeAthleteTelemetry({ ...target, trainingLog: nextLogs });
    setAthletes((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));

    if (isSupabaseConfigured && cloudStatus === 'connected' && isUuid(target.id)) {
      upsertTrainingLogsBatch(target.id, [rawRec]).catch(() => {});
    }

    setActiveSyncAuditReport((prev) =>
      prev
        ? {
            ...prev,
            items: (prev.items || []).map((it) =>
              it.external_id === auditItem.external_id ? { ...it, status: 'forced' } : it
            ),
          }
        : prev
    );
    showToast(`已強制匯入：${auditItem.title}`);
  };

  const handleSyncJumpWorkouts = async () => {
    setWorkouts((prev) =>
      mergeJumpWorkoutsIntoList(prev).map((w) => ({ ...w, groupIds: getWorkoutGroupIds(w) }))
    );
    if (isSupabaseConfigured && cloudStatus === 'connected') {
      try {
        const count = await syncJumpWorkoutsToSupabase();
        showToast(`已同步 ${count} 組跳部／重訓標準課表 (J01–J16) 至雲端資料庫`);
        return count;
      } catch (err) {
        showToast(`本機已載入，雲端寫入異常：${err.message}`, 'error');
        return 0;
      }
    }
    showToast('已載入 16 組跳部／重訓標準課表 (J01–J16)');
    return 16;
  };

  // ==================== 備份匯出 / 匯入 / 重置 ====================

  const handleExportBackup = () => {
    exportBackupJson({
      athletes,
      workouts,
      selectedAthleteId,
      weeklyPlan,
      weeklyHistory,
      appConfig,
      completedSessions,
    });
  };

  const handleImportBackupText = (text) => {
    try {
      const parsed = JSON.parse(text);
      const check = validateBackupPayload(parsed);
      if (!check.ok) {
        showToast(check.error, 'error');
        return false;
      }
      setAthletes(check.data.athletes);
      setWorkouts(check.data.workouts);
      if (parsed.weeklyPlan) setWeeklyPlanState(normalizeWeeklyPlan(parsed.weeklyPlan));
      if (Array.isArray(parsed.weeklyHistory)) {
        setWeeklyHistory(
          parsed.weeklyHistory.map((h) => ({ ...h, plan: normalizeWeeklyPlan(h.plan) }))
        );
      }
      if (parsed.appConfig) setAppConfig(normalizeAppConfig(parsed.appConfig));
      if (parsed.completedSessions) setCompletedSessions(parsed.completedSessions);
      const nextAth = check.data.athletes.some((a) => a.id === parsed.selectedAthleteId)
        ? parsed.selectedAthleteId
        : check.data.athletes[0].id;
      setSelectedAthleteId(nextAth);
      showToast(`已匯入 ${check.data.athletes.length} 位選手、${check.data.workouts.length} 組課表`);
      return true;
    } catch {
      showToast('無法讀取備份檔案，請確認 JSON 格式', 'error');
      return false;
    }
  };

  const handleResetDefaults = () => {
    if (!window.confirm('確定要還原明德國中選手名單與 38 組標準課表（不含任何示範假紀錄）嗎？')) return;
    setAthletes(DEFAULT_ATHLETES.map(normalizeAthleteTelemetry));
    setWorkouts(ALL_DEFAULT_WORKOUTS.map((w) => ({ ...w, groupIds: getWorkoutGroupIds(w) })));
    setSelectedAthleteId(DEFAULT_ATHLETES[0].id);
    setWeeklyPlanState(buildWeeklyTemplate('clean_empty'));
    setWeeklyHistory(buildDefaultWeeklyHistory());
    setAppConfig(normalizeAppConfig(DEFAULT_APP_CONFIG));
    setCompletedSessions({});
    setReadiness('normal');
    showToast('已還原乾淨預設資料（已排除所有系統示範假資料）');
  };

  const handleInstallClick = async () => {
    if (pwa.canPromptInstall && !pwa.isStandalone) {
      const res = await pwa.promptNativeInstall();
      if (res.outcome === 'accepted') {
        showToast('已啟動桌面捷徑安裝');
        return;
      }
    }
    setPwaModalOpen(true);
  };

  const value = {
    // state
    trainingGroups,
    hasGroupsSchema,
    currentGroup,
    siteTitle,
    athletes,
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
    appConfig,
    updateAppConfig,
    readiness,
    setReadiness,
    darkMode,
    setDarkMode,
    session,
    authLoading: false,
    isSupabaseConfigured,
    cloudStatus,
    cloudSyncing,
    syncingAthleteId,
    syncAuditDrawerOpen,
    setSyncAuditDrawerOpen,
    activeSyncAuditReport,
    setActiveSyncAuditReport,
    syncAuditHistory,
    layoutStudioOpen,
    setLayoutStudioOpen,
    pwa,
    toast,
    showToast,
    // modals
    athleteModalState,
    setAthleteModalState,
    detailState,
    setDetailState,
    workoutEditorState,
    setWorkoutEditorState,
    pwaModalOpen,
    setPwaModalOpen,
    // actions
    refreshFromCloud,
    loginAsCoach,
    claimAthleteIdentity,
    registerNewAthlete,
    handleUpdateCoachPassword,
    logout,
    handleSaveAthlete,
    handleInlineUpdateAthlete,
    handleDeleteAthlete,
    handleSaveTrainingGroup,
    handleDeleteTrainingGroup,
    handleSaveWorkout,
    handleDeleteWorkout,
    handleAssignWorkoutToWeekly,
    handleSaveCurrentToHistory,
    handleDeleteHistoryItem,
    handleLoadHistoryToEditor,
    toggleSessionCompleted,
    isSessionCompleted,
    submitAthleteCheckin,
    importAthleteCsvLogs,
    syncAthleteGarmin,
    syncTeamGarmin,
    openSyncAuditDrawer,
    handleRemoveAuditItems,
    handleEditAuditItem,
    handleForceImportAuditItem,
    handleSyncJumpWorkouts,
    handleExportBackup,
    handleImportBackupText,
    handleResetDefaults,
    handleInstallClick,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp 必須在 AppProvider 內呼叫');
  return ctx;
}
