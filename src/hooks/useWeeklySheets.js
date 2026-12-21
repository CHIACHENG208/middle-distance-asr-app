import { useCallback, useState } from 'react';
import { normalizeWeeklyPlan } from '../data/defaultWeeklyPlan';
import { assignWorkoutToWeeklyPlan } from '../utils/weeklyAssigner';
import {
  applySheetAssignments,
  createWeeklySheet,
  getAssignedSheetForAthleteWeek,
  getAthleteIdsForSheet,
  getWeekStartMonday,
  hasScheduledSessions,
  splitAthleteToPersonalSheet,
} from '../utils/weeklySheetsEngine';
import {
  fetchWeeklySheetsAndAssignments,
  isSupabaseConfigured,
  syncSheetAssignmentsDb,
  updateAppConfig as updateCloudAppConfig,
  upsertWeeklyPlanSheetDb,
} from '../services/supabaseClient';
import {
  restoreWeeklySheetCloud,
  softDeleteWeeklySheetCloud,
} from '../services/trashService';
import { reportCloudWriteFailure } from '../services/cloudWriteMonitor';

/**
 * 任意多選對象週課表核心狀態與雙軌持久化 Hook
 * - 優先寫入 Supabase 原生 weekly_plan_sheets / weekly_plan_assignments
 * - 同步鏡像至 app_config.weekly_plan_state，確保執行 SQL 遷移前後皆能跨裝置同步
 */
export function useWeeklySheets({
  initialSheets = [],
  initialAssignments = [],
  weeklyPlan,
  weeklyHistory,
  athletes,
  cloudStatus,
  pushUndo,
  addToTrash,
  removeFromTrash,
  showToast,
}) {
  const [weeklySheets, setWeeklySheets] = useState(() =>
    (Array.isArray(initialSheets) ? initialSheets : []).map((s) =>
      createWeeklySheet({ ...s, payload: s.payload })
    )
  );
  const [weeklyAssignments, setWeeklyAssignments] = useState(() =>
    Array.isArray(initialAssignments) ? initialAssignments : []
  );
  const [hasWeeklySheetsSchema, setHasWeeklySheetsSchema] = useState(false);
  const [activeWeekStart, setActiveWeekStart] = useState(() => getWeekStartMonday());

  const mirrorToAppConfig = useCallback(
    (nextSheets, nextAssignments, planOverride, historyOverride) => {
      if (!isSupabaseConfigured || cloudStatus !== 'connected') return;
      updateCloudAppConfig('weekly_plan_state', {
        weeklyPlan: planOverride ?? weeklyPlan,
        weeklyHistory: historyOverride ?? weeklyHistory,
        sheets: nextSheets,
        assignments: nextAssignments,
      }).catch(reportCloudWriteFailure('週課表'));
    },
    [cloudStatus, weeklyPlan, weeklyHistory]
  );

  /**
   * 由雲端載入（在 refreshFromCloud 內呼叫）
   */
  const hydrateWeeklySheetsFromCloud = useCallback(
    async ({ cloudConfig, loadedAthletes, prefetched = null }) => {
      // prefetched：開站時與其他資料同時發出的請求，省掉一輪等待
      const res = await (prefetched || fetchWeeklySheetsAndAssignments());
      setHasWeeklySheetsSchema(Boolean(res.schemaReady));

      let resolvedSheets = null;
      let resolvedAssignments = null;

      if (res.schemaReady && Array.isArray(res.sheets) && res.sheets.length > 0) {
        resolvedSheets = res.sheets.map((s) => createWeeklySheet(s));
        resolvedAssignments = Array.isArray(res.assignments) ? res.assignments : [];
      } else if (
        Array.isArray(cloudConfig?.weekly_plan_state?.sheets) &&
        cloudConfig.weekly_plan_state.sheets.length > 0
      ) {
        resolvedSheets = cloudConfig.weekly_plan_state.sheets.map((s) => createWeeklySheet(s));
        resolvedAssignments = Array.isArray(cloudConfig.weekly_plan_state.assignments)
          ? cloudConfig.weekly_plan_state.assignments
          : [];
      } else if (hasScheduledSessions(cloudConfig?.weekly_plan_state?.weeklyPlan)) {
        // 無痛保留既有的真實週課表（例如「段考週」），轉為本週第一張可編輯課表
        const legacyPlan = normalizeWeeklyPlan(cloudConfig.weekly_plan_state.weeklyPlan);
        const curWeek = getWeekStartMonday();
        const promotedSheet = createWeeklySheet({
          weekStart: curWeek,
          title: legacyPlan.title || '本週訓練課表',
          groupId: 'distance',
          targetPhase: legacyPlan.targetPhase || 'SPP',
          phaseNote: legacyPlan.phaseNote || '',
          payload: legacyPlan,
        });
        const distIds = (loadedAthletes || [])
          .filter((a) => (a.groupId || 'distance') === 'distance')
          .map((a) => a.id);
        resolvedSheets = [promotedSheet];
        resolvedAssignments = applySheetAssignments([], curWeek, promotedSheet.id, distIds);
      }

      if (resolvedSheets !== null) {
        setWeeklySheets(resolvedSheets);
        setWeeklyAssignments(resolvedAssignments || []);
      }
    },
    []
  );

  /**
   * 發布／儲存一張週課表本體與其多選指派對象（支援新建與修改同步更新）
   */
  const saveWeeklySheetAndAssignments = useCallback(
    async ({ sheet, athleteIds = [], silent = false }) => {
      const normalized = createWeeklySheet({
        ...sheet,
        updatedAt: new Date().toISOString(),
      });

      let savedSheet = normalized;
      if (isSupabaseConfigured && cloudStatus === 'connected' && hasWeeklySheetsSchema) {
        try {
          const cloudSaved = await upsertWeeklyPlanSheetDb(normalized);
          if (cloudSaved) savedSheet = createWeeklySheet(cloudSaved);
          await syncSheetAssignmentsDb(savedSheet.weekStart, savedSheet.id, athleteIds);
        } catch (err) {
          if (!silent) showToast?.(`週課表雲端儲存異常：${err.message}`, 'error');
        }
      }

      const prevSheetsSnapshot = weeklySheets;
      const prevAssignsSnapshot = weeklyAssignments;
      const prevSheetVersion = prevSheetsSnapshot.find((s) => s.id === savedSheet.id) || null;
      const prevAssignedIdsForSheet = prevAssignsSnapshot
        .filter((a) => a.sheetId === savedSheet.id && a.weekStart === savedSheet.weekStart)
        .map((a) => a.athleteId);

      let nextSheetsRef = [];
      let nextAssignsRef = [];
      setWeeklySheets((prev) => {
        const exists = prev.some((s) => s.id === savedSheet.id);
        nextSheetsRef = exists
          ? prev.map((s) => (s.id === savedSheet.id ? savedSheet : s))
          : [...prev, savedSheet];
        return nextSheetsRef;
      });
      setWeeklyAssignments((prev) => {
        nextAssignsRef = applySheetAssignments(
          prev,
          savedSheet.weekStart,
          savedSheet.id,
          athleteIds
        );
        return nextAssignsRef;
      });

      // 延遲一個 microtask 確保取得最新 state 並鏡像備份至 app_config
      setTimeout(() => {
        mirrorToAppConfig(nextSheetsRef, nextAssignsRef);
      }, 0);

      if (!silent) {
        if (pushUndo) {
          pushUndo({
            label: `已發布週課表《${savedSheet.title}》（${athleteIds.length} 人）`,
            undoFn: async () => {
              setWeeklySheets(prevSheetsSnapshot);
              setWeeklyAssignments(prevAssignsSnapshot);
              mirrorToAppConfig(prevSheetsSnapshot, prevAssignsSnapshot);
              // BUG-P1-5：同步還原雲端 weekly_plan_sheets 與 weekly_plan_assignments
              if (isSupabaseConfigured && cloudStatus === 'connected' && hasWeeklySheetsSchema) {
                try {
                  if (prevSheetVersion) {
                    await upsertWeeklyPlanSheetDb(prevSheetVersion);
                    await syncSheetAssignmentsDb(
                      prevSheetVersion.weekStart,
                      prevSheetVersion.id,
                      prevAssignedIdsForSheet
                    );
                  } else {
                    await softDeleteWeeklySheetCloud(savedSheet.id);
                  }
                  // 還原先前受覆蓋的其他週課表指派
                  const otherSheetIds = Array.from(
                    new Set(
                      prevAssignsSnapshot
                        .filter((a) => a.weekStart === savedSheet.weekStart && a.sheetId !== savedSheet.id)
                        .map((a) => a.sheetId)
                    )
                  );
                  for (const oid of otherSheetIds) {
                    const oAthletes = prevAssignsSnapshot
                      .filter((a) => a.weekStart === savedSheet.weekStart && a.sheetId === oid)
                      .map((a) => a.athleteId);
                    await syncSheetAssignmentsDb(savedSheet.weekStart, oid, oAthletes);
                  }
                } catch {
                  // ignore cloud rollback error
                }
              }
            },
            redoFn: async () => {
              setWeeklySheets(nextSheetsRef);
              setWeeklyAssignments(nextAssignsRef);
              mirrorToAppConfig(nextSheetsRef, nextAssignsRef);
              if (isSupabaseConfigured && cloudStatus === 'connected' && hasWeeklySheetsSchema) {
                try {
                  await restoreWeeklySheetCloud(savedSheet);
                  await upsertWeeklyPlanSheetDb(savedSheet);
                  await syncSheetAssignmentsDb(savedSheet.weekStart, savedSheet.id, athleteIds);
                } catch {
                  // ignore cloud redo error
                }
              }
            },
          });
        } else {
          showToast?.(`已發布《${savedSheet.title}》（對象 ${athleteIds.length} 人）`);
        }
      }
      return savedSheet;
    },
    [weeklySheets, weeklyAssignments, cloudStatus, hasWeeklySheetsSchema, mirrorToAppConfig, pushUndo, showToast]
  );

  /**
   * 軟刪除週課表及其指派關聯（移至垃圾桶保留 30 天並提供 8 秒復原）
   */
  const deleteWeeklySheet = useCallback(
    async (sheetId) => {
      const targetSheet = weeklySheets.find((s) => s.id === sheetId);
      if (!targetSheet) return;
      const removedAssigns = weeklyAssignments.filter((a) => a.sheetId === sheetId);

      let nextSheetsRef = [];
      let nextAssignsRef = [];
      setWeeklySheets((prev) => {
        nextSheetsRef = prev.filter((s) => s.id !== sheetId);
        return nextSheetsRef;
      });
      setWeeklyAssignments((prev) => {
        nextAssignsRef = prev.filter((a) => a.sheetId !== sheetId);
        return nextAssignsRef;
      });

      const trashEntry = addToTrash?.({
        type: 'weekly_sheet',
        id: targetSheet.id,
        title: targetSheet.title,
        subtitle: `週一 ${targetSheet.weekStart} · 原指派 ${removedAssigns.length} 人`,
        payload: { sheet: targetSheet, assignments: removedAssigns },
      });

      if (isSupabaseConfigured && cloudStatus === 'connected') {
        if (hasWeeklySheetsSchema) {
          softDeleteWeeklySheetCloud(sheetId).catch(reportCloudWriteFailure('刪除週課表'));
        }
        setTimeout(() => mirrorToAppConfig(nextSheetsRef, nextAssignsRef), 0);
      }

      if (pushUndo) {
        pushUndo({
          label: `已將週課表《${targetSheet.title}》移至垃圾桶`,
          undoFn: async () => {
            let restoredSheets = [];
            let restoredAssigns = [];
            setWeeklySheets((prev) => {
              restoredSheets = prev.some((s) => s.id === targetSheet.id) ? prev : [...prev, targetSheet];
              return restoredSheets;
            });
            setWeeklyAssignments((prev) => {
              restoredAssigns = [...prev, ...removedAssigns];
              return restoredAssigns;
            });
            if (trashEntry) removeFromTrash?.(trashEntry.trashKey);
            if (isSupabaseConfigured && cloudStatus === 'connected') {
              if (hasWeeklySheetsSchema) {
                await restoreWeeklySheetCloud(targetSheet).catch(reportCloudWriteFailure('還原週課表'));
                await syncSheetAssignmentsDb(
                  targetSheet.weekStart,
                  targetSheet.id,
                  removedAssigns.map((a) => a.athleteId)
                ).catch(reportCloudWriteFailure('週課表指派'));
              }
              setTimeout(() => mirrorToAppConfig(restoredSheets, restoredAssigns), 0);
            }
          },
          redoFn: async () => {
            setWeeklySheets((prev) => prev.filter((s) => s.id !== targetSheet.id));
            setWeeklyAssignments((prev) => prev.filter((a) => a.sheetId !== targetSheet.id));
            if (isSupabaseConfigured && cloudStatus === 'connected' && hasWeeklySheetsSchema) {
              await softDeleteWeeklySheetCloud(targetSheet.id).catch(reportCloudWriteFailure('刪除週課表'));
            }
          },
        });
      } else {
        showToast?.('已將該份週課表移至垃圾桶');
      }
    },
    [
      weeklySheets,
      weeklyAssignments,
      cloudStatus,
      hasWeeklySheetsSchema,
      mirrorToAppConfig,
      addToTrash,
      removeFromTrash,
      pushUndo,
      showToast,
    ]
  );

  /**
   * 週中單人拆出微調：複製原課表為該選手獨立課表，不動到同表其餘選手
   */
  const splitAthleteFromWeeklySheet = useCallback(
    async (sheetId, athleteId) => {
      const sourceSheet = weeklySheets.find((s) => s.id === sheetId);
      const athlete = (athletes || []).find((a) => a.id === athleteId);
      if (!sourceSheet || !athlete) return null;

      const { sheets: nextSheets, assignments: nextAssignments, newSheet } =
        splitAthleteToPersonalSheet(weeklySheets, weeklyAssignments, {
          sourceSheet,
          athlete,
          weekStart: sourceSheet.weekStart,
        });

      if (!newSheet) return null;
      setWeeklySheets(nextSheets);
      setWeeklyAssignments(nextAssignments);

      if (isSupabaseConfigured && cloudStatus === 'connected') {
        if (hasWeeklySheetsSchema) {
          try {
            await upsertWeeklyPlanSheetDb(newSheet);
            await syncSheetAssignmentsDb(newSheet.weekStart, newSheet.id, [athlete.id]);
            const remaining = getAthleteIdsForSheet(
              nextAssignments,
              sourceSheet.id,
              sourceSheet.weekStart
            );
            await syncSheetAssignmentsDb(sourceSheet.weekStart, sourceSheet.id, remaining);
          } catch {
            // fallback to mirror below
          }
        }
        mirrorToAppConfig(nextSheets, nextAssignments);
      }

      showToast?.(`已將「${athlete.name}」拆出為獨立個人微調課表`);
      return newSheet;
    },
    [
      weeklySheets,
      weeklyAssignments,
      athletes,
      cloudStatus,
      hasWeeklySheetsSchema,
      mirrorToAppConfig,
      showToast,
    ]
  );

  /**
   * 查詢指定選手於指定週次唯一生效的課表（無指派則回傳 null）
   */
  const getAthleteWeeklySheet = useCallback(
    (athleteId, weekStart = getWeekStartMonday()) =>
      getAssignedSheetForAthleteWeek(weeklySheets, weeklyAssignments, athleteId, weekStart),
    [weeklySheets, weeklyAssignments]
  );

  /**
   * 從課表庫快速指派單堂課表至指定週課表（或自動為所選選手建立該週課表）
   */
  const assignWorkoutToSheetOrAthletes = useCallback(
    async ({
      dayKey = 'tue',
      periodLabel = '下午',
      category = 'main',
      workoutId,
      readiness = 'normal',
      note = '',
      targetSheetId = null,
      targetAthleteIds = [],
      weekStart = activeWeekStart,
      workoutName = '課表',
    }) => {
      const normWeek = getWeekStartMonday(weekStart);
      const existingSheet = targetSheetId
        ? weeklySheets.find((s) => s.id === targetSheetId)
        : null;

      if (existingSheet) {
        const updatedPayload = assignWorkoutToWeeklyPlan(existingSheet.payload, {
          dayKey,
          periodLabel,
          category,
          workoutId,
          readiness,
          note,
        });
        const currentIds = getAthleteIdsForSheet(weeklyAssignments, existingSheet.id, normWeek);
        const mergedIds =
          targetAthleteIds.length > 0
            ? Array.from(new Set([...currentIds, ...targetAthleteIds]))
            : currentIds;
        await saveWeeklySheetAndAssignments({
          sheet: { ...existingSheet, payload: updatedPayload },
          athleteIds: mergedIds,
          silent: true,
        });
        showToast?.(`已將「${workoutName}」排入《${existingSheet.title}》`);
        return existingSheet;
      }

      // 若未指定既有課表，為勾選選手建立一份該週新課表並排入此項目
      const pickedAthletes = (athletes || []).filter((a) => targetAthleteIds.includes(a.id));
      const autoTitle =
        pickedAthletes.length === 1
          ? `${pickedAthletes[0].name} 專屬週課表`
          : pickedAthletes.length > 1
            ? `${pickedAthletes[0].name} 等 ${pickedAthletes.length} 人週課表`
            : '本週訓練課表';
      const baseSheet = createWeeklySheet({
        weekStart: normWeek,
        title: autoTitle,
        groupId: pickedAthletes[0]?.groupId || null,
      });
      const updatedPayload = assignWorkoutToWeeklyPlan(baseSheet.payload, {
        dayKey,
        periodLabel,
        category,
        workoutId,
        readiness,
        note,
      });
      const saved = await saveWeeklySheetAndAssignments({
        sheet: { ...baseSheet, payload: updatedPayload },
        athleteIds: targetAthleteIds,
        silent: true,
      });
      showToast?.(`已建立《${saved.title}》並排入「${workoutName}」`);
      return saved;
    },
    [
      activeWeekStart,
      weeklySheets,
      weeklyAssignments,
      athletes,
      saveWeeklySheetAndAssignments,
      showToast,
    ]
  );

  return {
    weeklySheets,
    setWeeklySheets,
    weeklyAssignments,
    setWeeklyAssignments,
    hasWeeklySheetsSchema,
    activeWeekStart,
    setActiveWeekStart,
    hydrateWeeklySheetsFromCloud,
    saveWeeklySheetAndAssignments,
    deleteWeeklySheet,
    splitAthleteFromWeeklySheet,
    getAthleteWeeklySheet,
    assignWorkoutToSheetOrAthletes,
  };
}
