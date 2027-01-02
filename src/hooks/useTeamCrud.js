import { useCallback, useEffect, useRef } from 'react';
import { getWorkoutGroupIds, normalizeTrainingGroup } from '../data/defaultGroups';
import { normalizeWeeklyPlan } from '../data/defaultWeeklyPlan';
import { normalizeAthleteTelemetry } from '../engine/metricsEngine';
import { mergeBuiltinWorkouts } from '../domain/workouts/builtinWorkouts';
import { todayTaipei } from '../utils/taipeiDate';
import { assignWorkoutToWeeklyPlan } from '../utils/weeklyAssigner';
import {
  clearDeviceTrustForAthlete,
  coachResetAthletePinRpc,
  markDeviceTrustedForAthlete,
  setAthletePinRpc,
} from '../services/athletePinService';
import {
  deleteTrainingGroupDb,
  isSchemaMissingError,
  isSupabaseConfigured,
  isUuid,
  syncJumpWorkoutsToSupabase,
  updateAppConfig as updateCloudAppConfig,
  upsertAthlete,
  upsertTrainingGroup,
  upsertWorkout,
} from '../services/supabaseClient';
import {
  restoreAthleteCloud,
  restoreWorkoutCloud,
  softDeleteAthleteCloud,
  softDeleteWorkoutCloud,
} from '../services/trashService';
import { saveAthleteGarminKeySecure } from '../services/garminSecretService';
import { reportCloudWriteFailure } from '../services/cloudWriteMonitor';
import { cannotUpload, NOT_UPLOADED } from '../services/saveErrors';
import { withDeadline } from '../utils/deadline';

export function useTeamCrud({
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
  isAthleteSession = false,
  pushUndo,
  addToTrash,
  removeFromTrash,
  showToast,
}) {
  /** 連不上雲端：說「還沒上傳」，這次不存 */
  const blocked = useCallback(() => {
    if (!cannotUpload(cloudStatus)) return false;
    showToast(NOT_UPLOADED, 'error');
    return true;
  }, [cloudStatus, showToast]);
  const notUploaded = useCallback((what, err) => {
    console.warn(`[cloud-write] ${what}寫入失敗`, err?.message || err);
    showToast(err?.code === '42501' ? '沒有存：這個帳號不能改這一項' : NOT_UPLOADED, 'error');
    return false;
  }, [showToast]);

  const handleSaveAthlete = useCallback(
    async (saved) => {
      if (blocked()) return false;
      const prevAthlete = athletes.find((a) => a.id === saved.id) || null;
      const normalized = normalizeAthleteTelemetry(saved);
      let finalAthlete = normalized;
      let garminKeyUpdated = false;
      if (isSupabaseConfigured && cloudStatus === 'connected') {
        try {
          const cloudSaved = await withDeadline(upsertAthlete(normalized));
          finalAthlete = normalizeAthleteTelemetry({
            ...cloudSaved,
            trainingLog: normalized.trainingLog,
          });
          // v4.0：金鑰一律經 /api/athlete-secrets 驗證與 AES-256-GCM 加密儲存，前端絕不留存明文
          if (normalized.intervalsApiKey && isUuid(finalAthlete.id)) {
            try {
              const secRes = await saveAthleteGarminKeySecure(
                finalAthlete.id,
                normalized.intervalsApiKey,
                normalized.intervalsAthleteId
              );
              finalAthlete = {
                ...finalAthlete,
                intervalsAthleteId: secRes?.intervalsAthleteId || finalAthlete.intervalsAthleteId,
                hasGarminKey: Boolean(secRes?.storedInVault),
                wearableSyncEnabled: Boolean(secRes?.wearableSyncEnabled),
                intervalsApiKey: '',
              };
              garminKeyUpdated = true;
            } catch (secErr) {
              showToast(secErr?.message || 'Garmin / Intervals.icu API Key 驗證或寫入失敗', 'error');
              return false;
            }
          }
        } catch (err) {
          // 沒存到就留著視窗，不能先關掉再說存好了
          if (!isSchemaMissingError(err)) return notUploaded('選手資料', err);
        }
      }
      setAthletes((prev) => {
        const exists = prev.some((a) => a.id === normalized.id || a.id === finalAthlete.id);
        return exists
          ? prev.map((a) => (a.id === normalized.id || a.id === finalAthlete.id ? finalAthlete : a))
          : [...prev, finalAthlete];
      });
      setSelectedAthleteId(finalAthlete.id);
      setAthleteModalState({ open: false, athlete: null });

      if (garminKeyUpdated) {
        showToast(
          `已驗證並更新 ${finalAthlete.name} 的 Garmin 金鑰${
            finalAthlete.intervalsAthleteId && finalAthlete.intervalsAthleteId !== '0'
              ? `（帳號 ${finalAthlete.intervalsAthleteId}）`
              : ''
          }`
        );
      } else if (prevAthlete && pushUndo) {
        pushUndo({
          label: `已修改選手資料：${finalAthlete.name}`,
          undoFn: async () => {
            setAthletes((prev) => prev.map((a) => (a.id === prevAthlete.id ? prevAthlete : a)));
            if (isSupabaseConfigured && cloudStatus === 'connected' && isUuid(prevAthlete.id)) {
              await upsertAthlete(prevAthlete).catch(reportCloudWriteFailure('選手資料'));
            }
          },
          redoFn: async () => {
            setAthletes((prev) => prev.map((a) => (a.id === finalAthlete.id ? finalAthlete : a)));
            if (isSupabaseConfigured && cloudStatus === 'connected' && isUuid(finalAthlete.id)) {
              await upsertAthlete(finalAthlete).catch(reportCloudWriteFailure('選手資料'));
            }
          },
        });
      } else {
        showToast(`已儲存選手資料：${finalAthlete.name}`);
      }
      return true;
    },
    [blocked, notUploaded, athletes, cloudStatus, setAthletes, setSelectedAthleteId, setAthleteModalState, pushUndo, showToast]
  );

  // 打字時每個字都寫一次資料庫，會卡也可能後寫的先到。停 0.8 秒再寫最後的版本；離開頁面前一定寫完
  const pending = useRef(new Map());
  const writeRef = useRef(null);
  // 寫的時候拿當下最新的資料，中間登錄過成績或改過別欄也不會被舊的蓋掉
  writeRef.current = (athlete) => upsertAthlete(athletes.find((a) => a.id === athlete.id) || athlete).catch(reportCloudWriteFailure('選手資料'));
  const queueWrite = useCallback((athlete) => {
    clearTimeout(pending.current.get(athlete.id)?.timer);
    const timer = setTimeout(() => {
      pending.current.delete(athlete.id);
      writeRef.current(athlete);
    }, 800);
    pending.current.set(athlete.id, { timer, athlete });
  }, []);
  useEffect(() => {
    const flush = () => {
      for (const { timer, athlete } of pending.current.values()) {
        clearTimeout(timer);
        writeRef.current(athlete);
      }
      pending.current.clear();
    };
    const onHide = () => document.visibilityState === 'hidden' && flush();
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', onHide);
    return () => {
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', onHide);
      flush();
    };
  }, []);

  const handleInlineUpdateAthlete = useCallback(
    async (updated) => {
      const normalized = normalizeAthleteTelemetry(updated);
      setAthletes((prev) => prev.map((a) => (a.id === normalized.id ? normalized : a)));
      // 選手身分無權直接 UPDATE athletes 列（穿戴開關與金鑰由 athlete-secrets.mjs 透過 service_role 持久化）
      if (!isAthleteSession && isSupabaseConfigured && cloudStatus === 'connected' && isUuid(normalized.id)) {
        queueWrite(normalized);
      }
      // 回傳 false＝現在連不上雲端，呼叫的地方不能說存好了
      if (!isAthleteSession && cannotUpload(cloudStatus)) {
        if (cloudStatus !== 'connected') reportCloudWriteFailure('選手資料')(new Error('還沒連上雲端'));
        return false;
      }
      return true;
    },
    [cloudStatus, isAthleteSession, setAthletes, queueWrite]
  );

  const handleDeleteAthlete = useCallback(
    async (id) => {
      if (athletes.length <= 1) return;
      const target = athletes.find((a) => a.id === id);
      if (!target || blocked()) return;
      const next = athletes.filter((a) => a.id !== id);
      setAthletes(next);
      if (selectedAthleteId === id) setSelectedAthleteId(next[0].id);
      setAthleteModalState({ open: false, athlete: null });

      const trashEntry = addToTrash?.({
        type: 'athlete',
        id: target.id,
        title: target.name,
        subtitle: `${target.grade || ''} · ${target.mainEvent || ''}`,
        payload: target,
      });

      if (isSupabaseConfigured && cloudStatus === 'connected' && isUuid(id)) {
        softDeleteAthleteCloud(id).catch(reportCloudWriteFailure('刪除選手'));
      }

      if (pushUndo) {
        pushUndo({
          label: `已將「${target.name}」移至垃圾桶`,
          undoFn: async () => {
            setAthletes((prev) => (prev.some((a) => a.id === target.id) ? prev : [...prev, target]));
            if (trashEntry) removeFromTrash?.(trashEntry.trashKey);
            if (isSupabaseConfigured && cloudStatus === 'connected') {
              await restoreAthleteCloud(target).catch(reportCloudWriteFailure('還原選手'));
            }
          },
          redoFn: async () => {
            setAthletes((prev) => prev.filter((a) => a.id !== target.id));
            if (isSupabaseConfigured && cloudStatus === 'connected' && isUuid(target.id)) {
              await softDeleteAthleteCloud(target.id).catch(reportCloudWriteFailure('刪除選手'));
            }
          },
        });
      } else {
        showToast(`已將「${target.name}」移至垃圾桶（保留 30 天）`);
      }
    },
    [
      blocked,
      athletes,
      setAthletes,
      selectedAthleteId,
      setSelectedAthleteId,
      setAthleteModalState,
      cloudStatus,
      addToTrash,
      removeFromTrash,
      pushUndo,
      showToast,
    ]
  );
  const handleSaveWorkout = useCallback(
    async (saved) => {
      if (blocked()) return false;
      const prevWorkout = workouts.find((w) => w.id === saved.id) || null;
      if (isSupabaseConfigured && cloudStatus === 'connected') {
        try {
          await withDeadline(upsertWorkout(saved));
        } catch (err) {
          if (!isSchemaMissingError(err)) return notUploaded('課表', err); // 編輯視窗留著，寫好的不會不見
        }
      }
      setWorkouts((prev) =>
        prev.some((w) => w.id === saved.id)
          ? prev.map((w) => (w.id === saved.id ? saved : w))
          : [...prev, saved]
      );
      setWorkoutEditorState({ open: false, workout: null });
      if (prevWorkout && pushUndo) {
        pushUndo({
          label: `已修改課表：${saved.name}`,
          undoFn: async () => {
            setWorkouts((prev) => prev.map((w) => (w.id === prevWorkout.id ? prevWorkout : w)));
            if (isSupabaseConfigured && cloudStatus === 'connected') upsertWorkout(prevWorkout).catch(reportCloudWriteFailure('課表'));
          },
          redoFn: async () => {
            setWorkouts((prev) => prev.map((w) => (w.id === saved.id ? saved : w)));
            if (isSupabaseConfigured && cloudStatus === 'connected') upsertWorkout(saved).catch(reportCloudWriteFailure('課表'));
          },
        });
      } else {
        showToast(`已儲存課表：${saved.name}`);
      }
      return true;
    },
    [blocked, notUploaded, workouts, setWorkouts, setWorkoutEditorState, cloudStatus, pushUndo, showToast]
  );

  const handleDeleteWorkout = useCallback(
    async (id) => {
      if (workouts.length <= 1) {
        showToast('至少須保留一組課表', 'error');
        return;
      }
      const target = workouts.find((w) => w.id === id);
      if (!target || blocked()) return;
      setWorkouts((prev) => prev.filter((w) => w.id !== id));
      if (detailState?.workoutId === id) setDetailState(null);

      const trashEntry = addToTrash?.({
        type: 'workout',
        id: target.id,
        title: `${target.code || ''} ${target.name}`.trim(),
        subtitle: `目標：${target.goal || ''}`,
        payload: target,
      });

      if (isSupabaseConfigured && cloudStatus === 'connected') {
        softDeleteWorkoutCloud(id).catch(reportCloudWriteFailure('刪除課表'));
      }

      if (pushUndo) {
        pushUndo({
          label: `已將課表「${target.name}」移至垃圾桶`,
          undoFn: async () => {
            setWorkouts((prev) => (prev.some((w) => w.id === target.id) ? prev : [...prev, target]));
            if (trashEntry) removeFromTrash?.(trashEntry.trashKey);
            if (isSupabaseConfigured && cloudStatus === 'connected') {
              await restoreWorkoutCloud(target).catch(reportCloudWriteFailure('還原課表'));
            }
          },
          redoFn: async () => {
            setWorkouts((prev) => prev.filter((w) => w.id !== target.id));
            if (isSupabaseConfigured && cloudStatus === 'connected') {
              await softDeleteWorkoutCloud(target.id).catch(reportCloudWriteFailure('刪除課表'));
            }
          },
        });
      } else {
        showToast(`已將課表「${target.name}」移至垃圾桶`);
      }
    },
    [blocked, workouts, setWorkouts, detailState, setDetailState, cloudStatus, addToTrash, removeFromTrash, pushUndo, showToast]
  );

  const handleAssignWorkoutToWeekly = useCallback(
    async (options) => {
      const targetWorkout = workouts.find((w) => w.id === options.workoutId);
      if (
        options.targetSheetId ||
        (Array.isArray(options.targetAthleteIds) && options.targetAthleteIds.length > 0)
      ) {
        return Boolean(await assignWorkoutToSheetOrAthletes({ ...options, workoutName: targetWorkout?.name || '課表' }));
      }
      setWeeklyPlan((prev) => assignWorkoutToWeeklyPlan(prev, options));
      showToast(`已將「${targetWorkout?.name || '課表'}」指派至週課表`);
      return true;
    },
    [workouts, assignWorkoutToSheetOrAthletes, setWeeklyPlan, showToast]
  );

  const handleSaveCurrentToHistory = useCallback(
    (customLabel) => {
      const label =
        customLabel || `第 ${(weeklyHistory?.length || 0) + 1} 週 (${weeklyPlan.targetPhase || 'SPP'})`;
      const entry = {
        id: `hist-${Date.now()}`,
        label,
        savedAt: todayTaipei(),
        plan: JSON.parse(JSON.stringify(normalizeWeeklyPlan(weeklyPlan))),
      };
      const nextHistory = [...weeklyHistory, entry];
      setWeeklyHistory(nextHistory);
      persistWeeklyStateToCloud(weeklyPlan, nextHistory);
      showToast(`已儲存週課表紀錄：${label}`);
    },
    [weeklyHistory, weeklyPlan, setWeeklyHistory, persistWeeklyStateToCloud, showToast]
  );

  const handleDeleteHistoryItem = useCallback(
    (id) => {
      const nextHistory = weeklyHistory.filter((item) => item.id !== id);
      setWeeklyHistory(nextHistory);
      persistWeeklyStateToCloud(weeklyPlan, nextHistory);
      showToast('已刪除該筆週紀錄');
    },
    [weeklyHistory, weeklyPlan, setWeeklyHistory, persistWeeklyStateToCloud, showToast]
  );

  const handleLoadHistoryToEditor = useCallback(
    (plan, label) => {
      const nextPlan = JSON.parse(JSON.stringify(normalizeWeeklyPlan(plan)));
      setWeeklyPlanState(nextPlan);
      persistWeeklyStateToCloud(nextPlan, weeklyHistory);
      showToast(`已載入「${label}」至週課表編輯器`);
    },
    [setWeeklyPlanState, persistWeeklyStateToCloud, weeklyHistory, showToast]
  );

  const handleSaveTrainingGroup = useCallback(
    async (groupInput) => {
      if (blocked()) return false;
      const norm = normalizeTrainingGroup(groupInput, trainingGroups.length + 1);
      const nextGroups = trainingGroups.some((g) => g.id === norm.id)
        ? trainingGroups.map((g) => (g.id === norm.id ? norm : g))
        : [...trainingGroups, norm];
      if (isSupabaseConfigured && cloudStatus === 'connected') {
        try {
          await withDeadline(hasGroupsSchema ? upsertTrainingGroup(norm) : updateCloudAppConfig('custom_groups', nextGroups));
        } catch (err) {
          if (!isSchemaMissingError(err)) return notUploaded('訓練組別', err);
        }
      }
      setTrainingGroups(nextGroups);
      showToast(`${norm.name}存好了`);
      return true;
    },
    [blocked, notUploaded, trainingGroups, setTrainingGroups, cloudStatus, hasGroupsSchema, showToast]
  );

  const handleDeleteTrainingGroup = useCallback(
    async (groupId) => {
      if (['distance', 'sprint', 'jumps'].includes(groupId)) {
        showToast('系統內建核心組別不可刪除', 'error');
        return;
      }
      if (blocked()) return;
      const nextGroups = trainingGroups.filter((g) => g.id !== groupId);
      if (isSupabaseConfigured && cloudStatus === 'connected') {
        try {
          await withDeadline(hasGroupsSchema ? deleteTrainingGroupDb(groupId) : updateCloudAppConfig('custom_groups', nextGroups));
        } catch (err) {
          if (!isSchemaMissingError(err)) {
            notUploaded('訓練組別', err);
            return;
          }
        }
      }
      setTrainingGroups(nextGroups);
      showToast('已移除自訂組別');
    },
    [blocked, notUploaded, trainingGroups, setTrainingGroups, cloudStatus, hasGroupsSchema, showToast]
  );

  const handleSyncJumpWorkouts = useCallback(async () => {
    setWorkouts((prev) =>
      mergeBuiltinWorkouts(prev).map((w) => ({ ...w, groupIds: getWorkoutGroupIds(w) }))
    );
    if (isSupabaseConfigured && cloudStatus === 'connected') {
      try {
        const count = await syncJumpWorkoutsToSupabase();
        showToast('已補上缺少的跳部／重訓課表，原有課表沒有變動');
        return count;
      } catch (err) {
        showToast(`本機已載入，雲端寫入異常：${err.message}`, 'error');
        return 0;
      }
    }
    showToast('已載入 16 組跳部／重訓標準課表 (J01–J16)');
    return 16;
  }, [setWorkouts, cloudStatus, showToast]);

  const handleSetAthletePin = useCallback(
    async (athleteId, newPin, oldPin = null) => {
      const ok = await setAthletePinRpc(athleteId, newPin, oldPin);
      if (!ok) return false;
      markDeviceTrustedForAthlete(athleteId);
      setAthletes((prev) => prev.map((a) => (a.id === athleteId ? { ...a, hasPin: true } : a)));
      showToast('PIN 設好了');
      return true;
    },
    [setAthletes, showToast]
  );

  const handleCoachResetAthletePin = useCallback(
    async (athleteId) => {
      const ok = await coachResetAthletePinRpc(athleteId);
      if (!ok) return false;
      clearDeviceTrustForAthlete(athleteId);
      setAthletes((prev) => prev.map((a) => (a.id === athleteId ? { ...a, hasPin: false } : a)));
      showToast('PIN 清掉了，他下次登入可以重新設');
      return true;
    },
    [setAthletes, showToast]
  );

  return {
    handleSaveAthlete,
    handleInlineUpdateAthlete,
    handleDeleteAthlete,
    handleSetAthletePin,
    handleCoachResetAthletePin,
    handleSaveWorkout,
    handleDeleteWorkout,
    handleAssignWorkoutToWeekly,
    handleSaveCurrentToHistory,
    handleDeleteHistoryItem,
    handleLoadHistoryToEditor,
    handleSaveTrainingGroup,
    handleDeleteTrainingGroup,
    handleSyncJumpWorkouts,
  };
}
