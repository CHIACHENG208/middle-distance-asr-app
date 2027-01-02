import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  DEFAULT_APP_CONFIG,
  normalizeAppConfig,
} from '../utils/storage';
import {
  isSupabaseConfigured,
  updateAppConfig as updateCloudAppConfig,
} from '../services/supabaseClient';
import { usePwaInstall } from '../utils/usePwaInstall';
import { withDeadline } from '../utils/deadline';
import { mergeAppConfigPartial } from '../utils/appConfigMerge';
import { setCloudWriteNotifier } from '../services/cloudWriteMonitor';
import { isDarkTheme, isValidThemeId } from '../theme/themePalettes';

const THEME_STORAGE_KEY = 'asr_theme_mode_v1';

const ConfigContext = createContext(null);

export function ConfigProvider({ initialAppConfig = DEFAULT_APP_CONFIG, children }) {
  const [appConfig, setAppConfig] = useState(() => normalizeAppConfig(initialAppConfig));
  const [cloudStatus, setCloudStatus] = useState(isSupabaseConfigured ? 'loading' : 'offline');
  const [cloudSyncing, setCloudSyncing] = useState(false);
  const [readiness, setReadiness] = useState('normal');
  const [themeId, setThemeIdState] = useState(() => {
    try {
      const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
      return isValidThemeId(saved) ? saved : 'light';
    } catch {
      return 'light';
    }
  });
  const darkMode = isDarkTheme(themeId);
  const setThemeId = useCallback((nextId) => {
    setThemeIdState((prev) => {
      const resolved = typeof nextId === 'function' ? nextId(prev) : nextId;
      return isValidThemeId(resolved) ? resolved : 'light';
    });
  }, []);
  const setDarkMode = useCallback((nextVal) => {
    setThemeIdState((prev) => {
      const wantDark = typeof nextVal === 'function' ? nextVal(isDarkTheme(prev)) : Boolean(nextVal);
      if (wantDark) return isDarkTheme(prev) ? prev : 'dark';
      return isDarkTheme(prev) ? 'light' : prev;
    });
  }, []);

  const [layoutStudioOpen, setLayoutStudioOpen] = useState(false);
  const [athleteModalState, setAthleteModalState] = useState({ open: false, athlete: null });
  const [consentModalAthlete, setConsentModalAthlete] = useState(null);
  const [detailState, setDetailState] = useState(null);
  const [workoutEditorState, setWorkoutEditorState] = useState({ open: false, workout: null });
  const [pwaModalOpen, setPwaModalOpen] = useState(false);
  const [toast, setToast] = useState(null);

  const pwa = usePwaInstall();
  const toastTimerRef = useRef(null);

  const showToast = useCallback((msg, type = 'info') => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    setToast({ msg, type });
    // 錯誤訊息停留較久，避免選手或教練沒看到「還沒上傳」
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, type === 'error' || type === 'waiting' ? 6000 : 3000);
  }, []);

  // F2：讓各處雲端寫入失敗能彙整成一則提示
  useEffect(() => {
    setCloudWriteNotifier(showToast);
    return () => setCloudWriteNotifier(null);
  }, [showToast]);

  useEffect(() => () => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
  }, []);

  const siteTitle = appConfig?.site_brand?.title || '明德田徑訓練課表管理系統';

  useEffect(() => {
    document.title = siteTitle;
  }, [siteTitle]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDarkTheme(themeId));
    document.documentElement.setAttribute('data-theme', themeId);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, themeId);
    } catch {
      // ignore storage errors
    }
  }, [themeId]);

  /** 改設定。回傳 false＝沒有存到（這裡已經提示「還沒上傳」），呼叫的地方不能再說存好了 */
  const updateAppConfig = useCallback(
    async (nextPartialOrKey, optionsOrValue = {}) => {
      const nextPartial =
        typeof nextPartialOrKey === 'string'
          ? { [nextPartialOrKey]: optionsOrValue }
          : nextPartialOrKey || {};
      const { silent = false } =
        typeof nextPartialOrKey === 'string' ? {} : optionsOrValue || {};

      const prevConfig = appConfig;
      // 沒存到就改回原本的，不能讓人以為好了：下次讀雲端，只存在這台的會被換掉
      const notUploaded = () => {
        showToast('還沒上傳。現在連不上雲端，這次的修改沒有存，連上網路再做一次', 'error');
        return false;
      };
      // 側欄、間距這種只影響這台畫面的，沒網路也可以先換
      const screenOnly = Object.keys(nextPartial).every((key) => key === 'coach_ui_layout');
      if (isSupabaseConfigured && cloudStatus !== 'connected' && !screenOnly) return notUploaded();

      const merged = normalizeAppConfig(mergeAppConfigPartial(appConfig, nextPartial));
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
          if (nextPartial.competitions !== undefined) {
            tasks.push(updateCloudAppConfig('competitions', merged.competitions));
          }
          if (nextPartial.track_length_m !== undefined) {
            tasks.push(updateCloudAppConfig('track_length_m', merged.track_length_m));
          }
          if (nextPartial.qualifying_standards !== undefined) {
            tasks.push(updateCloudAppConfig('qualifying_standards', merged.qualifying_standards));
            tasks.push(
              updateCloudAppConfig(
                'qualifying_standards_version',
                merged.qualifying_standards_version
              )
            );
          } else if (nextPartial.qualifying_standards_version !== undefined) {
            tasks.push(
              updateCloudAppConfig(
                'qualifying_standards_version',
                merged.qualifying_standards_version
              )
            );
          }
          if (nextPartial.team_records !== undefined) {
            tasks.push(updateCloudAppConfig('team_records', merged.team_records));
          }
          if (nextPartial.race_day_cues !== undefined) {
            tasks.push(updateCloudAppConfig('race_day_cues', merged.race_day_cues));
          }
          if (nextPartial.custom_labels !== undefined) {
            tasks.push(updateCloudAppConfig('custom_labels', merged.custom_labels));
          }
          if (nextPartial.chart_presets !== undefined) {
            tasks.push(updateCloudAppConfig('chart_presets', merged.chart_presets));
          }
          if (nextPartial.site_copy !== undefined) {
            tasks.push(updateCloudAppConfig('site_copy', merged.site_copy));
          }
          if (nextPartial.ui_mode !== undefined) {
            tasks.push(updateCloudAppConfig('ui_mode', merged.ui_mode));
          }
          if (nextPartial.exam_weeks !== undefined) {
            tasks.push(updateCloudAppConfig('exam_weeks', merged.exam_weeks));
          }
          if (nextPartial.team_calendar_events !== undefined) {
            tasks.push(updateCloudAppConfig('team_calendar_events', merged.team_calendar_events));
          }
          if (nextPartial.period_settings !== undefined) {
            tasks.push(updateCloudAppConfig('period_settings', merged.period_settings));
          }
          if (nextPartial.feature_flags !== undefined) {
            tasks.push(updateCloudAppConfig('feature_flags', merged.feature_flags));
          }
          if (nextPartial.font_scale !== undefined) {
            tasks.push(updateCloudAppConfig('font_scale', merged.font_scale));
          }
          if (nextPartial.consent_template !== undefined) {
            tasks.push(updateCloudAppConfig('consent_template', merged.consent_template));
          }
          // 自己加的器材和動作，原本只留在這台，重新整理就不見
          if (nextPartial.custom_markers !== undefined) {
            tasks.push(updateCloudAppConfig('custom_markers', merged.custom_markers));
          }
          if (nextPartial.custom_marker_drills !== undefined) {
            tasks.push(updateCloudAppConfig('custom_marker_drills', merged.custom_marker_drills));
          }
          if (nextPartial.test_day_items !== undefined) {
            tasks.push(updateCloudAppConfig('test_day_items', merged.test_day_items));
          }
          if (tasks.length > 0) await withDeadline(Promise.all(tasks));
        } catch (err) {
          if (screenOnly) return true;
          console.warn('[cloud-write] 設定寫入失敗', err?.message || err);
          // 只退回這次改的那幾項，等待的時候別處改的不動
          setAppConfig((now) => ({ ...now, ...Object.fromEntries(Object.keys(nextPartial).map((key) => [key, prevConfig[key]])) }));
          return notUploaded();
        }
      }
      if (!silent && !nextPartial.coach_ui_layout && nextPartial.competitions === undefined) {
        showToast('存好了');
      }
      return true;
    },
    [appConfig, cloudStatus, showToast]
  );

  const handleInstallClick = useCallback(async () => {
    if (pwa.canPromptInstall && !pwa.isStandalone) {
      const res = await pwa.promptNativeInstall();
      if (res.outcome === 'accepted') {
        showToast('已啟動桌面捷徑安裝');
        return;
      }
    }
    setPwaModalOpen(true);
  }, [pwa, showToast]);

  const value = useMemo(
    () => ({
      appConfig,
      setAppConfig,
      updateAppConfig,
      siteTitle,
      readiness,
      setReadiness,
      themeId,
      setThemeId,
      darkMode,
      setDarkMode,
      isSupabaseConfigured,
      cloudStatus,
      setCloudStatus,
      cloudSyncing,
      setCloudSyncing,
      layoutStudioOpen,
      setLayoutStudioOpen,
      athleteModalState,
      setAthleteModalState,
      consentModalAthlete,
      setConsentModalAthlete,
      detailState,
      setDetailState,
      workoutEditorState,
      setWorkoutEditorState,
      pwa,
      pwaModalOpen,
      setPwaModalOpen,
      handleInstallClick,
      toast,
      showToast,
    }),
    [
      appConfig,
      updateAppConfig,
      siteTitle,
      readiness,
      themeId,
      setThemeId,
      darkMode,
      setDarkMode,
      cloudStatus,
      cloudSyncing,
      layoutStudioOpen,
      athleteModalState,
      consentModalAthlete,
      detailState,
      workoutEditorState,
      pwa,
      pwaModalOpen,
      handleInstallClick,
      toast,
      showToast,
    ]
  );

  return <ConfigContext.Provider value={value}>{children}</ConfigContext.Provider>;
}

/** 不在 ConfigProvider 內時回傳 null（給只讀文字設定的元件用，不會拋錯） */
export function useOptionalConfig() {
  return useContext(ConfigContext);
}

export function useConfig() {
  const ctx = useContext(ConfigContext);
  if (!ctx) throw new Error('useConfig 必須在 ConfigProvider 內呼叫');
  return ctx;
}
