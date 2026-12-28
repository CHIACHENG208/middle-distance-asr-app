import { useCallback } from 'react';
import { confirmAction } from '../components/common/ConfirmDialog';
import { DEFAULT_ATHLETES } from '../data/defaultAthletes';
import { getWorkoutGroupIds } from '../data/defaultGroups';
import { ALL_DEFAULT_WORKOUTS } from '../data/defaultWorkouts';
import { mergeBuiltinWorkouts } from '../features/workouts/builtinWorkouts';
import {
  buildDefaultWeeklyHistory,
  buildWeeklyTemplate,
  normalizeWeeklyPlan,
} from '../data/defaultWeeklyPlan';
import { normalizeAthleteTelemetry } from '../engine/metricsEngine';
import { upgradeCompletionMap } from '../utils/completionKey';
import {
  DEFAULT_APP_CONFIG,
  exportBackupJson,
  normalizeAppConfig,
  validateBackupPayload,
} from '../utils/storage';

export function useTeamBackup({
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
  completedSessions,
  setCompletedSessions,
  setReadiness,
  showToast,
}) {
  const handleExportBackup = useCallback(() => {
    exportBackupJson({
      athletes,
      workouts,
      selectedAthleteId,
      weeklyPlan,
      weeklyHistory,
      appConfig,
      completedSessions,
    });
  }, [athletes, workouts, selectedAthleteId, weeklyPlan, weeklyHistory, appConfig, completedSessions]);

  const handleImportBackupText = useCallback(
    (text) => {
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
        if (parsed.completedSessions) setCompletedSessions(upgradeCompletionMap(parsed.completedSessions));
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
    },
    [
      setAthletes,
      setWorkouts,
      setWeeklyPlanState,
      setWeeklyHistory,
      setAppConfig,
      setCompletedSessions,
      setSelectedAthleteId,
      showToast,
    ]
  );

  const handleResetDefaults = useCallback(async () => {
    const ok = await confirmAction({
      title: '要還原出廠名單與標準課表嗎？',
      detail: '本機的名單、課表與設定會改回出廠初始狀態（不含示範假紀錄）。',
      confirmLabel: '確定還原',
    });
    if (!ok) return;
    setAthletes(DEFAULT_ATHLETES.map(normalizeAthleteTelemetry));
    setWorkouts(mergeBuiltinWorkouts(ALL_DEFAULT_WORKOUTS).map((w) => ({ ...w, groupIds: getWorkoutGroupIds(w) })));
    setSelectedAthleteId(DEFAULT_ATHLETES[0].id);
    setWeeklyPlanState(buildWeeklyTemplate('clean_empty'));
    setWeeklyHistory(buildDefaultWeeklyHistory());
    setAppConfig(normalizeAppConfig(DEFAULT_APP_CONFIG));
    setCompletedSessions({});
    setReadiness('normal');
    showToast('已還原乾淨預設資料（已排除所有系統示範假資料）');
  }, [
    setAthletes,
    setWorkouts,
    setSelectedAthleteId,
    setWeeklyPlanState,
    setWeeklyHistory,
    setAppConfig,
    setCompletedSessions,
    setReadiness,
    showToast,
  ]);

  return { handleExportBackup, handleImportBackupText, handleResetDefaults };
}
