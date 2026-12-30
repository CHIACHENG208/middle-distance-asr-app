import { useEffect, useRef } from 'react';
import { saveAppState } from '../../utils/storage';

/** 把整包資料備份在這台裝置：先顯示用，也給沒網路時用 */
export function useLocalAutosave({
  trainingGroups,
  athletes,
  workouts,
  selectedAthleteId,
  weeklyPlan,
  weeklyHistory,
  weeklySheets,
  weeklyAssignments,
  appConfig,
  completedSessions,
}) {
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
      completedSessions,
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
    completedSessions,
  ]);
}
