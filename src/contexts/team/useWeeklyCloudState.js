import { useCallback, useEffect, useRef } from 'react';
import { reportCloudWriteFailure } from '../../services/cloudWriteMonitor';
import { isSupabaseConfigured, updateAppConfig as updateCloudAppConfig } from '../../services/supabaseClient';
import { LEGACY_WEEKLY_KEY } from '../../utils/weeklyLegacy';

/** 舊版單張週課表和歷史週：改完停手 1 秒才上傳。只存這兩樣，不再夾帶整包週課表 */
export function useWeeklyCloudState({
  cloudStatus,
  weeklyHistory,
  setWeeklyPlanState,
}) {
  // 速度：連續修改週課表時，停手 1 秒才整包上傳一次（原本每改一格就上傳一次）
  const weeklyCloudTimerRef = useRef(null);
  const weeklyCloudPayloadRef = useRef(null);
  const flushWeeklyStateToCloud = useCallback(() => {
    if (weeklyCloudTimerRef.current) {
      window.clearTimeout(weeklyCloudTimerRef.current);
      weeklyCloudTimerRef.current = null;
    }
    const payload = weeklyCloudPayloadRef.current;
    weeklyCloudPayloadRef.current = null;
    if (!payload) return;
    updateCloudAppConfig(LEGACY_WEEKLY_KEY, payload).catch(reportCloudWriteFailure('週課表'));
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

  return { setWeeklyPlan, persistWeeklyStateToCloud };
}
