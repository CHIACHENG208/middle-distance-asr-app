import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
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
import { performSecureClientCleanup, useIdleLogout } from '../hooks/useIdleLogout';
import { useConfig } from './ConfigContext';

const COACH_AUTH_KEY = 'mdjh_coach_auth';
const COACH_PROFILE_KEY = 'mdjh_coach_profile';
const ATHLETE_ID_KEY = 'mdjh_athlete_id';

const AuthContext = createContext(null);

function loadCachedSession() {
  if (typeof window === 'undefined') return { session: null, coachProfile: null };
  try {
    const rawProfile = window.sessionStorage.getItem(COACH_PROFILE_KEY);
    const parsedProfile = rawProfile ? JSON.parse(rawProfile) : null;
    if (window.sessionStorage.getItem(COACH_AUTH_KEY) === 'true') {
      return {
        session: {
          role: 'coach',
          name: parsedProfile?.display_name || '教練',
          staffRole: parsedProfile?.role || 'super_admin',
        },
        coachProfile: parsedProfile,
      };
    }
    const savedAthId = window.localStorage.getItem(ATHLETE_ID_KEY);
    if (savedAthId) {
      return {
        session: { role: 'athlete', athleteId: savedAthId },
        coachProfile: null,
      };
    }
  } catch {
    // ignore storage errors
  }
  return { session: null, coachProfile: null };
}

export function AuthProvider({ children }) {
  const { showToast } = useConfig();
  const initial = loadCachedSession();
  const [session, setSession] = useState(initial.session);
  const [coachProfile, setCoachProfile] = useState(initial.coachProfile);
  const [cutoverPending, setCutoverPending] = useState(false);
  const manualLoginInFlightRef = useRef(false);
  const showToastRef = useRef(showToast);
  showToastRef.current = showToast;

  const applySupabaseAuthSession = useCallback(async (sbSession) => {
    const user = sbSession?.user;
    if (!user) return false;
    const meta = user.app_metadata || {};

    if (meta.app_role === 'coach') {
      const { profile, error } = await fetchMyCoachProfileDetailed();
      if (error) {
        // 暫時性網路錯誤或 auth lock 競爭時，保留已驗證之工作階段，避免登入成功後被誤踢回登入頁
        const cached = loadCachedSession();
        if (cached.session?.role === 'coach') {
          setCoachProfile((prev) => prev || cached.coachProfile);
          setSession((prev) => prev || cached.session);
          return true;
        }
        return false;
      }
      if (!profile) {
        // 僅在資料庫明確查無此在職教練帳號（已停權／刪除）時才清場登出
        await performSecureClientCleanup();
        setSession(null);
        setCoachProfile(null);
        return false;
      }
      setCoachProfile(profile);
      setSession({
        role: 'coach',
        name: profile.display_name || profile.username || '教練',
        staffRole: profile.role,
      });
      try {
        window.sessionStorage.setItem(COACH_AUTH_KEY, 'true');
        window.sessionStorage.setItem(COACH_PROFILE_KEY, JSON.stringify(profile));
      } catch {
        // ignore
      }
      return true;
    }

    if (meta.app_role === 'athlete' && meta.athlete_id) {
      setCoachProfile(null);
      setSession({ role: 'athlete', athleteId: meta.athlete_id });
      try {
        window.localStorage.setItem(ATHLETE_ID_KEY, meta.athlete_id);
        window.sessionStorage.removeItem(COACH_AUTH_KEY);
        window.sessionStorage.removeItem(COACH_PROFILE_KEY);
      } catch {
        // ignore
      }
      return true;
    }

    return false;
  }, []);

  useEffect(() => {
    if (!supabase || typeof window === 'undefined') return undefined;
    let active = true;
    const timers = new Set();

    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      if (manualLoginInFlightRef.current) return;
      if (data?.session) {
        applySupabaseAuthSession(data.session);
        return;
      }
      // 本機留有選手編號、但雲端登入憑證已失效：清掉舊編號並回登入頁，
      // 避免以未登入身分顯示選手畫面而出現「permission denied」錯誤。
      if (loadCachedSession().session?.role === 'athlete') {
        try {
          window.localStorage.removeItem(ATHLETE_ID_KEY);
        } catch {
          // ignore
        }
        setSession((prev) => (prev?.role === 'athlete' ? null : prev));
        showToastRef.current?.('登入已逾時，請重新登入', 'info');
      }
    });

    const { data: sub } = supabase.auth.onAuthStateChange((event, sbSession) => {
      if (!active) return;
      if (event === 'SIGNED_OUT') {
        setSession(null);
        setCoachProfile(null);
      } else if (sbSession) {
        // 延遲至下一個 macrotask，避免在 Supabase setSession 鎖定期間同步呼叫 RPC 造成競爭或死鎖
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
      await performSecureClientCleanup();
      setSession(null);
      setCoachProfile(null);
      if (idle) {
        showToast('閒置逾 30 分鐘，系統已自動登出，保護大家的資料', 'error');
      }
    },
    [showToast]
  );

  // 教練與防護員閒置 30 分鐘自動登出
  useIdleLogout({
    enabled: session?.role === 'coach',
    timeoutMs: 30 * 60 * 1000,
    onIdleLogout: () => {
      logout({ idle: true });
    },
  });

  const loginAsCoach = useCallback(
    async (username, password) => {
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

        setCutoverPending(Boolean(res.cutoverPending));
        setCoachProfile(profile);
        setSession({
          role: 'coach',
          name: profile.display_name || '教練',
          staffRole: profile.role || 'coach',
        });

        try {
          window.sessionStorage.setItem(COACH_AUTH_KEY, 'true');
          window.sessionStorage.setItem(COACH_PROFILE_KEY, JSON.stringify(profile));
          window.localStorage.removeItem(ATHLETE_ID_KEY);
        } catch {
          // ignore
        }

        if (profile.must_change_password) {
          showToast('首次登入或重設密碼後，請先設定至少 10 碼強密碼', 'error');
        } else if (res.cutoverPending) {
          showToast('已登入後台（提醒：請完成 SUPABASE_SERVICE_ROLE_KEY 與 v4.0 SQL 切換）');
        } else {
          showToast(`歡迎回來，${profile.display_name}`);
        }
        return { ok: true, source: res.source, profile };
      } finally {
        manualLoginInFlightRef.current = false;
      }
    },
    [showToast]
  );

  const persistAthleteSession = useCallback((athlete) => {
    if (!athlete?.id) return;
    try {
      window.localStorage.setItem(ATHLETE_ID_KEY, athlete.id);
      window.sessionStorage.removeItem(COACH_AUTH_KEY);
      window.sessionStorage.removeItem(COACH_PROFILE_KEY);
    } catch {
      // ignore
    }
    setCoachProfile(null);
    setSession({ role: 'athlete', athleteId: athlete.id, name: athlete.name });
  }, []);

  const loginAsAthlete = useCallback(
    async ({ action = 'login', athleteId, pin = '', newPin = '', claimCode = '', turnstileToken = '' }) => {
      manualLoginInFlightRef.current = true;
      try {
        const res = await authenticateAthleteWithApi({
          action,
          athleteId,
          pin,
          newPin,
          claimCode,
          turnstileToken,
        });
        if (!res.ok) return res;

        setCutoverPending(Boolean(res.cutoverPending));
        setCoachProfile(null);
        setSession({ role: 'athlete', athleteId: res.athleteId || athleteId });
        try {
          window.localStorage.setItem(ATHLETE_ID_KEY, res.athleteId || athleteId);
          window.sessionStorage.removeItem(COACH_AUTH_KEY);
          window.sessionStorage.removeItem(COACH_PROFILE_KEY);
        } catch {
          // ignore
        }
        showToast(
          action === 'claim_and_set_pin' ? '已完成開通並設定專屬 PIN！' : '驗證成功，歡迎進入個人訓練中心'
        );
        return { ok: true, athleteId: res.athleteId || athleteId };
      } finally {
        manualLoginInFlightRef.current = false;
      }
    },
    [showToast]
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
        try {
          window.sessionStorage.setItem(COACH_PROFILE_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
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

  const value = {
    session,
    setSession,
    coachProfile,
    setCoachProfile,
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
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth 必須在 AuthProvider 內呼叫');
  return ctx;
}
