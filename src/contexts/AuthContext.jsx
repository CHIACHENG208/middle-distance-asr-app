import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  clearPrecutoverToken,
  fetchMyCoachProfileDetailed,
  supabase,
  updateCoachPassword as apiUpdateCoachPassword,
  verifyCoachLogin as apiVerifyCoachLogin,
} from '../services/supabaseClient';
import {
  authenticateAthleteWithApi,
  coachResetAthletePinRpc,
  isDeviceTrustedForAthlete,
  markDeviceTrustedForAthlete,
  setAthletePinRpc,
  verifyAthletePinRpc,
} from '../services/athletePinService';
import {
  clearDeviceSession,
  loadDeviceSession,
  readRememberDevicePref,
  saveDeviceSession,
  shouldKeepOfflineSession,
  touchDeviceSession,
  writeRememberDevicePref,
} from '../services/sessionPersistence';
import { performSecureClientCleanup, useIdleLogout } from '../hooks/useIdleLogout';
import { useConfig } from './ConfigContext';

import { queueOf, queueOwnerOf } from '../utils/offlineQueue';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const { showToast } = useConfig();
  const initial = loadDeviceSession();
  const [session, setSession] = useState(initial.session);
  const [coachProfile, setCoachProfile] = useState(initial.coachProfile);
  const [rememberDevice, setRememberDeviceState] = useState(() =>
    initial.session ? initial.rememberDevice : readRememberDevicePref()
  );
  const [cutoverPending, setCutoverPending] = useState(false);
  const manualLoginInFlightRef = useRef(false);
  const rememberDeviceRef = useRef(rememberDevice);
  rememberDeviceRef.current = rememberDevice;
  const showToastRef = useRef(showToast);
  showToastRef.current = showToast;

  const setRememberDevice = useCallback((val) => {
    const next = Boolean(val);
    setRememberDeviceState(next);
    rememberDeviceRef.current = next;
    writeRememberDevicePref(next);
  }, []);

  const applySupabaseAuthSession = useCallback(async (sbSession) => {
    const user = sbSession?.user;
    if (!user) return false;
    clearPrecutoverToken();
    const meta = user.app_metadata || {};
    const cached = loadDeviceSession();
    const keepRemember = cached.session ? cached.rememberDevice : rememberDeviceRef.current;

    if (meta.app_role === 'coach') {
      const { profile, error } = await fetchMyCoachProfileDetailed();
      if (error) {
        if (cached.session?.role === 'coach') {
          setCoachProfile((prev) => prev || cached.coachProfile);
          setSession((prev) => prev || cached.session);
          touchDeviceSession();
          return true;
        }
        return false;
      }
      if (!profile) {
        await performSecureClientCleanup();
        setSession(null);
        setCoachProfile(null);
        return false;
      }
      const nextSession = {
        role: 'coach',
        name: profile.display_name || profile.username || '教練',
        staffRole: profile.role,
      };
      setCoachProfile(profile);
      setSession(nextSession);
      saveDeviceSession({
        role: 'coach',
        name: nextSession.name,
        coachProfile: profile,
        rememberDevice: keepRemember,
      });
      return true;
    }

    if (meta.app_role === 'athlete' && meta.athlete_id) {
      setCoachProfile(null);
      setSession({ role: 'athlete', athleteId: meta.athlete_id });
      saveDeviceSession({
        role: 'athlete',
        athleteId: meta.athlete_id,
        rememberDevice: keepRemember,
      });
      return true;
    }

    return false;
  }, []);

  useEffect(() => {
    if (!supabase || typeof window === 'undefined') return undefined;
    let active = true;
    const timers = new Set();

    supabase.auth.getSession().then(async ({ data }) => {
      if (!active) return;
      if (manualLoginInFlightRef.current) return;
      if (data?.session) {
        applySupabaseAuthSession(data.session);
        return;
      }
      const cached = loadDeviceSession();
      const isOnline = typeof navigator === 'undefined' ? true : navigator.onLine !== false;
      // 操場離線且 14 天信任裝置尚未到期時，保留本機工作階段不踢回登入頁
      if (shouldKeepOfflineSession({ isOnline, cached })) {
        return;
      }
      // 在線但 getSession 為空時，先嘗試以 refresh_token 自動換發新憑證
      if (isOnline && cached.session && !cached.expired) {
        try {
          const { data: refreshed } = await supabase.auth.refreshSession();
          if (!active) return;
          if (refreshed?.session) {
            applySupabaseAuthSession(refreshed.session);
            return;
          }
        } catch {
          // 刷新失敗將改導回登入頁，避免殘留無憑證狀態導致手錶與推播報 401
        }
      }
      if (cached.session) {
        clearDeviceSession();
        clearPrecutoverToken();
        setSession(null);
        setCoachProfile(null);
        showToastRef.current?.('登入憑證已逾時，請重新登入一次', 'info');
      }
    });

    const { data: sub } = supabase.auth.onAuthStateChange((event, sbSession) => {
      if (!active) return;
      if (event === 'SIGNED_OUT') {
        const isOnline = typeof navigator === 'undefined' ? true : navigator.onLine !== false;
        if (!isOnline) return; // 離線期間忽略網路中斷造成的假性 SIGNED_OUT
        clearDeviceSession();
        setSession(null);
        setCoachProfile(null);
      } else if (sbSession) {
        const id = window.setTimeout(() => {
          timers.delete(id);
          if (!active || manualLoginInFlightRef.current) return;
          applySupabaseAuthSession(sbSession);
        }, 0);
        timers.add(id);
      }
    });

    return () => {
      active = false;
      timers.forEach((id) => window.clearTimeout(id));
      timers.clear();
      sub?.subscription?.unsubscribe?.();
    };
  }, [applySupabaseAuthSession]);

  const logout = useCallback(
    async ({ idle = false } = {}) => {
      const waiting = queueOf(queueOwnerOf(session, coachProfile)).length;
      await performSecureClientCleanup();
      setSession(null);
      setCoachProfile(null);
      const left = waiting ? `還有 ${waiting} 筆沒傳出去，留在這台裝置。用同一個帳號再登入就會自動傳` : '';
      if (idle) {
        showToast(`超過 30 分鐘沒用，已經登出${left ? `。${left}` : ''}`, 'error');
      } else if (left) {
        showToast(left, 'error');
      }
    },
    [showToast, session, coachProfile]
  );

  // 僅在未勾選「在此裝置保持登入 14 天」（公用電腦模式）時啟用 30 分鐘閒置自動登出
  useIdleLogout({
    enabled: session?.role === 'coach' && !rememberDevice,
    timeoutMs: 30 * 60 * 1000,
    onIdleLogout: () => {
      logout({ idle: true });
    },
  });

  const loginAsCoach = useCallback(
    async (username, password, { remember = rememberDeviceRef.current } = {}) => {
      manualLoginInFlightRef.current = true;
      try {
        const res = await apiVerifyCoachLogin(username, password);
        if (!res.ok) {
          return { ok: false, error: res.error || '帳號或密碼錯誤' };
        }

        const profile = res.profile || {
          username: String(username || '').trim().toLowerCase(),
          display_name: '明德總管',
          role: 'super_admin',
          allowed_group_ids: null,
          permissions: {
            can_edit_athletes: true,
            can_edit_plans: true,
            can_manage_consent: true,
            can_edit_config: true,
            can_export_data: true,
          },
          must_change_password: false,
        };

        const keep = Boolean(remember);
        setRememberDevice(keep);
        setCutoverPending(Boolean(res.cutoverPending));
        setCoachProfile(profile);
        setSession({
          role: 'coach',
          name: profile.display_name || '教練',
          staffRole: profile.role || 'coach',
        });

        saveDeviceSession({
          role: 'coach',
          name: profile.display_name || '教練',
          coachProfile: profile,
          rememberDevice: keep,
        });

        if (profile.must_change_password) {
          showToast('第一次登入要先改密碼，至少 10 碼', 'error');
        } else if (res.cutoverPending) {
          showToast('登入了。後台還有設定沒完成，看「帳號和備份」');
        } else {
          showToast(
            keep
              ? `歡迎回來，${profile.display_name}（已記憶此裝置 14 天）`
              : `歡迎回來，${profile.display_name}`
          );
        }
        return { ok: true, source: res.source, profile };
      } finally {
        manualLoginInFlightRef.current = false;
      }
    },
    [setRememberDevice, showToast]
  );

  const persistAthleteSession = useCallback(
    (athlete, { remember = rememberDeviceRef.current } = {}) => {
      if (!athlete?.id) return;
      const keep = Boolean(remember);
      setRememberDevice(keep);
      saveDeviceSession({
        role: 'athlete',
        athleteId: athlete.id,
        name: athlete.name || '',
        rememberDevice: keep,
      });
      setCoachProfile(null);
      setSession({ role: 'athlete', athleteId: athlete.id, name: athlete.name });
    },
    [setRememberDevice]
  );

  const loginAsAthlete = useCallback(
    async ({
      action = 'login',
      athleteId,
      pin = '',
      newPin = '',
      turnstileToken = '',
      remember = rememberDeviceRef.current,
    }) => {
      manualLoginInFlightRef.current = true;
      try {
        const res = await authenticateAthleteWithApi({
          action,
          athleteId,
          pin,
          newPin,
          turnstileToken,
        });
        if (!res.ok) return res;

        const keep = Boolean(remember);
        const resolvedId = res.athleteId || athleteId;
        setRememberDevice(keep);
        setCutoverPending(Boolean(res.cutoverPending));
        setCoachProfile(null);
        setSession({ role: 'athlete', athleteId: resolvedId });
        saveDeviceSession({
          role: 'athlete',
          athleteId: resolvedId,
          rememberDevice: keep,
        });
        showToast(
          action === 'claim_and_set_pin'
            ? 'PIN 設好了'
            : keep
              ? '驗證成功（已記憶此裝置 14 天）'
              : '驗證成功，歡迎進入個人訓練中心'
        );
        return { ok: true, athleteId: resolvedId };
      } finally {
        manualLoginInFlightRef.current = false;
      }
    },
    [setRememberDevice, showToast]
  );

  const handleUpdateCoachPassword = useCallback(
    async (oldPass, newPass) => {
      const ok = await apiUpdateCoachPassword(oldPass, newPass);
      if (!ok) {
        showToast('目前密碼不正確，請重新確認', 'error');
        return false;
      }
      setCoachProfile((prev) => {
        if (!prev) return prev;
        const next = { ...prev, must_change_password: false };
        saveDeviceSession({
          role: 'coach',
          name: next.display_name || '教練',
          coachProfile: next,
          rememberDevice: rememberDeviceRef.current,
        });
        return next;
      });
      showToast('密碼已更新');
      return true;
    },
    [showToast]
  );

  const verifyAthletePin = useCallback(async (athleteId, pin) => {
    return verifyAthletePinRpc(athleteId, pin);
  }, []);

  const value = useMemo(
    () => ({
      session,
      setSession,
      coachProfile,
      setCoachProfile,
      rememberDevice,
      setRememberDevice,
      cutoverPending,
      authLoading: false,
      loginAsCoach,
      loginAsAthlete,
      persistAthleteSession,
      logout,
      handleUpdateCoachPassword,
      isDeviceTrustedForAthlete,
      markDeviceTrustedForAthlete,
      verifyAthletePin,
      setAthletePinRpc,
      coachResetAthletePinRpc,
    }),
    [
      session,
      coachProfile,
      rememberDevice,
      cutoverPending,
      loginAsCoach,
      loginAsAthlete,
      persistAthleteSession,
      logout,
      handleUpdateCoachPassword,
      verifyAthletePin,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth 必須在 AuthProvider 內呼叫');
  return ctx;
}
