import { useCallback, useRef, useState } from 'react';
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
  hasAnyWeeklySheetRow,
  isSupabaseConfigured,
  updateAppConfig as updateCloudAppConfig,
} from '../services/supabaseClient';
import { applySheetChange, saveFailedText, writeSheetChange } from '../services/weeklySheetStore';
import { readLegacyWeekly } from '../utils/weeklyLegacy';

/**
 * 週課表：畫面上的資料，和發布、刪除、復原、拆出單獨排
 * - 正本只有 weekly_plan_sheets / weekly_plan_assignments，先存成功才改畫面（見 commitChange）
 * - 資料庫還沒有這兩張表時，才整包存在 app_config.weekly_plan_state
 */
export function useWeeklySheets({
  initialSheets = [],
  initialAssignments = [],
  weeklyPlan,
  weeklyHistory,
  athletes,
  isAthleteSession = false,
  apiRef,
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

  // 存檔要等雲端回來，等的時候畫面可能又變了，所以一律拿最新的來改
  const latestRef = useRef(null);
  latestRef.current = { sheets: weeklySheets, assignments: weeklyAssignments, weeklyPlan, weeklyHistory };
  const tableReadyRef = useRef(null); // null：還沒讀過雲端，先當作有這兩張表
  const failedNewIdsRef = useRef(new Map()); // 週一日期 → 沒存成功的新課表 id；再試一次沿用，雲端才不會多一份
  const deletingRef = useRef(new Set());

  /** 所有週課表修改的唯一出口：存成功才改畫面；沒存成功就丟出錯誤，畫面不動 */
  const commitChange = useCallback(async (change) => {
    let done = change;
    if (isSupabaseConfigured) {
      if (tableReadyRef.current === false) {
        const { weeklyPlan: plan, weeklyHistory: history, ...now } = latestRef.current;
        await updateCloudAppConfig('weekly_plan_state', { weeklyPlan: plan, weeklyHistory: history, ...applySheetChange(now, change) });
      } else {
        done = await writeSheetChange(change, latestRef.current);
      }
    }
    const next = applySheetChange(latestRef.current, done);
    latestRef.current = { ...latestRef.current, ...next };
    setWeeklySheets(next.sheets);
    setWeeklyAssignments(next.assignments);
    return done;
  }, []);

  /** 復原、重做、垃圾桶還原用：失敗時的說明直接給教練看 */
  const commitOrExplain = useCallback(
    (change) =>
      commitChange(change).catch((err) => {
        throw new Error(saveFailedText(err));
      }),
    [commitChange]
  );

  /**
   * 由雲端載入（在 refreshFromCloud 內呼叫）
   */
  const hydrateWeeklySheetsFromCloud = useCallback(
    async ({ cloudConfig, loadedAthletes, prefetched = null }) => {
      // prefetched：開站時與其他資料同時發出的請求，省掉一輪等待
      const res = await (prefetched || fetchWeeklySheetsAndAssignments());
      setHasWeeklySheetsSchema(Boolean(res.schemaReady));
      tableReadyRef.current = Boolean(res.schemaReady);
      const legacy = readLegacyWeekly(cloudConfig);
      const hasSheets = Array.isArray(res.sheets) && res.sheets.length > 0;
      // 舊備份不再更新：表裡存過東西（就算都刪了）就只看表，免得刪掉的課表又跑出來。
      // 選手只讀得到自己的，讀到空的就是還沒排，也不看備份
      const tableIsTruth =
        res.schemaReady && (hasSheets || isAthleteSession || (await hasAnyWeeklySheetRow().catch(() => true)));

      let resolvedSheets = null;
      let resolvedAssignments = null;

      if (tableIsTruth) {
        resolvedSheets = (res.sheets || []).map((s) => createWeeklySheet(s));
        resolvedAssignments = Array.isArray(res.assignments) ? res.assignments : [];
      } else if (
        Array.isArray(cloudConfig?.weekly_plan_state?.sheets) &&
        cloudConfig.weekly_plan_state.sheets.length > 0
      ) {
        resolvedSheets = cloudConfig.weekly_plan_state.sheets.map((s) => createWeeklySheet(s));
        resolvedAssignments = Array.isArray(cloudConfig.weekly_plan_state.assignments)
          ? cloudConfig.weekly_plan_state.assignments
          : [];
      } else if (hasScheduledSessions(legacy.weeklyPlan)) {
        // 無痛保留既有的真實週課表（例如「段考週」），轉為本週第一張可編輯課表
        const legacyPlan = normalizeWeeklyPlan(legacy.weeklyPlan);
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
    [isAthleteSession]
  );

  /**
   * 發布一份週課表（新的或修改過的）和給誰用。沒存成功回傳 null，畫面維持原樣
   */
  const saveWeeklySheetAndAssignments = useCallback(
    async ({ sheet, athleteIds = [], silent = false }) => {
      let normalized = createWeeklySheet({ ...sheet, updatedAt: new Date().toISOString() });
      const before = latestRef.current;
      const prevSheet = before.sheets.find((s) => s.id === normalized.id) || null;
      const failedId = prevSheet ? null : failedNewIdsRef.current.get(normalized.weekStart);
      if (failedId) normalized = { ...normalized, id: failedId };

      const prevIds = getAthleteIdsForSheet(before.assignments, normalized.id, normalized.weekStart);
      // 這次從別份課表移過來的人，復原時要還回去
      const movedFrom = before.assignments.filter(
        (a) => a.weekStart === normalized.weekStart && a.sheetId !== normalized.id && athleteIds.includes(a.athleteId)
      );

      let savedSheet;
      try {
        const done = await commitChange({ save: [{ sheet: normalized, athleteIds, restore: Boolean(failedId) }] });
        savedSheet = done.save[0].sheet;
      } catch (err) {
        if (!prevSheet) failedNewIdsRef.current.set(normalized.weekStart, normalized.id);
        showToast?.(saveFailedText(err), 'error');
        return null;
      }
      if (failedNewIdsRef.current.get(savedSheet.weekStart) === savedSheet.id) {
        failedNewIdsRef.current.delete(savedSheet.weekStart);
      }

      if (silent) return savedSheet;
      if (!pushUndo) {
        showToast?.(`已發布《${savedSheet.title}》（對象 ${athleteIds.length} 人）`);
        return savedSheet;
      }
      pushUndo({
        label: `已發布週課表《${savedSheet.title}》（${athleteIds.length} 人）`,
        undoFn: () => {
          const now = latestRef.current;
          const assign = [...new Set(movedFrom.map((a) => a.sheetId))]
            .filter((id) => now.sheets.some((s) => s.id === id))
            .map((id) => ({
              weekStart: savedSheet.weekStart,
              sheetId: id,
              athleteIds: [
                ...new Set([
                  ...getAthleteIdsForSheet(now.assignments, id, savedSheet.weekStart),
                  ...movedFrom.filter((a) => a.sheetId === id).map((a) => a.athleteId),
                ]),
              ],
            }));
          return commitOrExplain(
            prevSheet
              ? { save: [{ sheet: prevSheet, athleteIds: prevIds }], assign }
              : { remove: [savedSheet.id], assign }
          );
        },
        redoFn: () => commitOrExplain({ save: [{ sheet: savedSheet, athleteIds, restore: true }] }),
      });
      return savedSheet;
    },
    [commitChange, commitOrExplain, pushUndo, showToast]
  );

  /** 把刪掉的週課表放回來，連同當時的指派。給垃圾桶用，失敗會丟出錯誤 */
  const restoreWeeklySheet = useCallback(
    (sheet, assignments = []) =>
      commitOrExplain({ save: [{ sheet, athleteIds: assignments.map((a) => a.athleteId), restore: true }] }),
    [commitOrExplain]
  );

  if (apiRef) apiRef.current = { restoreWeeklySheet };

  /**
   * 刪除週課表和它的指派（移到垃圾桶留 30 天，可以馬上復原）。沒刪成功回傳 false，畫面維持原樣
   */
  const deleteWeeklySheet = useCallback(
    async (sheetId) => {
      const { sheets, assignments } = latestRef.current;
      const targetSheet = sheets.find((s) => s.id === sheetId);
      if (!targetSheet || deletingRef.current.has(sheetId)) return false;
      const removedAssigns = assignments.filter((a) => a.sheetId === sheetId);

      deletingRef.current.add(sheetId);
      try {
        await commitChange({ remove: [sheetId] });
      } catch (err) {
        showToast?.(saveFailedText(err), 'error');
        return false;
      } finally {
        deletingRef.current.delete(sheetId);
      }

      const putInTrash = () =>
        addToTrash?.({
          type: 'weekly_sheet',
          id: targetSheet.id,
          title: targetSheet.title,
          subtitle: `週一 ${targetSheet.weekStart} · 原指派 ${removedAssigns.length} 人`,
          payload: { sheet: targetSheet, assignments: removedAssigns },
        });
      let trashEntry = putInTrash();

      if (pushUndo) {
        pushUndo({
          label: `已將週課表《${targetSheet.title}》移至垃圾桶`,
          undoFn: async () => {
            await restoreWeeklySheet(targetSheet, removedAssigns);
            if (trashEntry) removeFromTrash?.(trashEntry.trashKey);
          },
          redoFn: async () => {
            await commitOrExplain({ remove: [targetSheet.id] });
            trashEntry = putInTrash();
          },
        });
      } else {
        showToast?.('已將該份週課表移至垃圾桶');
      }
      return true;
    },
    [commitChange, commitOrExplain, restoreWeeklySheet, addToTrash, removeFromTrash, pushUndo, showToast]
  );

  /**
   * 週中單人拆出微調：複製原課表為該選手獨立課表，不動到同表其餘選手
   */
  const splitAthleteFromWeeklySheet = useCallback(
    async (sheetId, athleteId) => {
      const { sheets, assignments } = latestRef.current;
      const sourceSheet = sheets.find((s) => s.id === sheetId);
      const athlete = (athletes || []).find((a) => a.id === athleteId);
      if (!sourceSheet || !athlete) return null;

      const { newSheet } = splitAthleteToPersonalSheet(sheets, assignments, {
        sourceSheet,
        athlete,
        weekStart: sourceSheet.weekStart,
      });
      if (!newSheet) return null;

      const saved = await saveWeeklySheetAndAssignments({ sheet: newSheet, athleteIds: [athlete.id], silent: true });
      if (saved) showToast?.(`已將「${athlete.name}」拆出為獨立個人微調課表`);
      return saved;
    },
    [athletes, saveWeeklySheetAndAssignments, showToast]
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
        const saved = await saveWeeklySheetAndAssignments({
          sheet: { ...existingSheet, payload: updatedPayload },
          athleteIds: mergedIds,
          silent: true,
        });
        if (saved) showToast?.(`已將「${workoutName}」排入《${existingSheet.title}》`);
        return saved;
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
      if (saved) showToast?.(`已建立《${saved.title}》並排入「${workoutName}」`);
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
