import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  DEFAULT_APP_CONFIG,
  normalizeAppConfig,
} from '../utils/storage';
import {
  isSchemaMissingError,
  isSupabaseConfigured,
  updateAppConfig as updateCloudAppConfig,
} from '../services/supabaseClient';
import { usePwaInstall } from '../utils/usePwaInstall';

const THEME_STORAGE_KEY = 'asr_theme_mode_v1';

const ConfigContext = createContext(null);

export function ConfigProvider({ initialAppConfig = DEFAULT_APP_CONFIG, children }) {
  const [appConfig, setAppConfig] = useState(() => normalizeAppConfig(initialAppConfig));
  const [cloudStatus, setCloudStatus] = useState(isSupabaseConfigured ? 'loading' : 'offline');
  const [cloudSyncing, setCloudSyncing] = useState(false);
  const [readiness, setReadiness] = useState('normal');
  const [darkMode, setDarkMode] = useState(() => {
    try {
      return window.localStorage.getItem(THEME_STORAGE_KEY) === 'dark';
    } catch {
      return false;
    }
  });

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
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 3000);
  }, []);

  useEffect(() => () => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
  }, []);

  const siteTitle = appConfig?.site_brand?.title || '明德田徑訓練課表管理系統';

  useEffect(() => {
    document.title = siteTitle;
  }, [siteTitle]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, darkMode ? 'dark' : 'light');
    } catch {
      // ignore storage errors
    }
  }, [darkMode]);

  const updateAppConfig = useCallback(
    async (nextPartialOrKey, optionsOrValue = {}) => {
      const nextPartial =
        typeof nextPartialOrKey === 'string'
          ? { [nextPartialOrKey]: optionsOrValue }
          : nextPartialOrKey || {};
      const { silent = false } =
        typeof nextPartialOrKey === 'string' ? {} : optionsOrValue || {};

      const prevConfig = appConfig;

      const merged = normalizeAppConfig({
        ...appConfig,
        ...nextPartial,
        site_brand: { ...appConfig.site_brand, ...(nextPartial.site_brand || {}) },
        athlete_ui: { ...appConfig.athlete_ui, ...(nextPartial.athlete_ui || {}) },
        thresholds: { ...appConfig.thresholds, ...(nextPartial.thresholds || {}) },
        watch_sync_rules: { ...appConfig.watch_sync_rules, ...(nextPartial.watch_sync_rules || {}) },
        coach_ui_layout: { ...appConfig.coach_ui_layout, ...(nextPartial.coach_ui_layout || {}) },
        shoe_options: nextPartial.shoe_options ?? appConfig.shoe_options,
        competitions: nextPartial.competitions ?? appConfig.competitions,
        qualifying_standards_version:
          nextPartial.qualifying_standards_version ?? appConfig.qualifying_standards_version,
        qualifying_standards: nextPartial.qualifying_standards ?? appConfig.qualifying_standards,
        team_records:
          nextPartial.team_records !== undefined
            ? { ...(nextPartial.team_records || {}) }
            : appConfig.team_records || {},
        race_day_cues: { ...(appConfig.race_day_cues || {}), ...(nextPartial.race_day_cues || {}) },
        custom_labels: { ...(appConfig.custom_labels || {}), ...(nextPartial.custom_labels || {}) },
        chart_presets: { ...(appConfig.chart_presets || {}), ...(nextPartial.chart_presets || {}) },
        site_copy: nextPartial.site_copy !== undefined ? nextPartial.site_copy : appConfig.site_copy,
        ui_mode: nextPartial.ui_mode ?? appConfig.ui_mode ?? 'simple',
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
          if (nextPartial.competitions !== undefined) {
            tasks.push(updateCloudAppConfig('competitions', merged.competitions));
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
          if (tasks.length > 0) await Promise.all(tasks);
        } catch (err) {
          if (isSchemaMissingError(err)) return true;
          setAppConfig(prevConfig);
          showToast(`雲端設定同步異常：${err.message}`, 'error');
          return false;
        }
      }
      if (!silent && !nextPartial.coach_ui_layout && nextPartial.competitions === undefined) {
        showToast('已更新系統設定');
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

  const value = {
    appConfig,
    setAppConfig,
    updateAppConfig,
    siteTitle,
    readiness,
    setReadiness,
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
  };

  return <ConfigContext.Provider value={value}>{children}</ConfigContext.Provider>;
}

export function useConfig() {
  const ctx = useContext(ConfigContext);
  if (!ctx) throw new Error('useConfig 必須在 ConfigProvider 內呼叫');
  return ctx;
}
