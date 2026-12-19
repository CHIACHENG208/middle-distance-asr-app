/**
 * 14 天信任裝置長效工作階段持久化（OWASP ASVS §3.3 / NIST SP 800-63B 個人裝置滑動續期模型）
 * - rememberDevice = true（預設）：儲存於 localStorage，有效期 14 天，每次有效啟動自動滑動續期 14 天，
 *   停用 30 分鐘閒置踢出，並在操場離線時保留登入身分。
 * - rememberDevice = false（公用電腦）：僅儲存於 sessionStorage，關閉視窗即失效，且維持 30 分鐘閒置自動登出。
 */

export const FOURTEEN_DAYS_MS = 14 * 24 * 60 * 60 * 1000;
export const DEVICE_SESSION_KEY = 'mdjh_device_session_v2';
export const REMEMBER_PREF_KEY = 'mdjh_remember_device_pref_v1';

// 保留舊鍵名同步相容既有測試與腳本
const LEGACY_COACH_AUTH_KEY = 'mdjh_coach_auth';
const LEGACY_COACH_PROFILE_KEY = 'mdjh_coach_profile';
const LEGACY_ATHLETE_ID_KEY = 'mdjh_athlete_id';

export function readRememberDevicePref(storage = typeof window !== 'undefined' ? window.localStorage : null) {
  try {
    const raw = storage?.getItem(REMEMBER_PREF_KEY);
    if (raw === 'false') return false;
    return true;
  } catch {
    return true;
  }
}

export function writeRememberDevicePref(remember, storage = typeof window !== 'undefined' ? window.localStorage : null) {
  try {
    storage?.setItem(REMEMBER_PREF_KEY, remember ? 'true' : 'false');
  } catch {
    // ignore storage errors
  }
}

export function saveDeviceSession(
  { role, athleteId = null, name = '', coachProfile = null, rememberDevice = true },
  { now = Date.now(), local = typeof window !== 'undefined' ? window.localStorage : null, session = typeof window !== 'undefined' ? window.sessionStorage : null } = {}
) {
  const payload = {
    version: 2,
    role,
    athleteId: role === 'athlete' ? athleteId : null,
    name: name || coachProfile?.display_name || '',
    coachProfile: role === 'coach' ? coachProfile : null,
    rememberDevice: Boolean(rememberDevice),
    issuedAt: now,
    expiresAt: now + FOURTEEN_DAYS_MS,
  };

  try {
    if (rememberDevice) {
      local?.setItem(DEVICE_SESSION_KEY, JSON.stringify(payload));
      session?.removeItem(DEVICE_SESSION_KEY);
    } else {
      session?.setItem(DEVICE_SESSION_KEY, JSON.stringify(payload));
      local?.removeItem(DEVICE_SESSION_KEY);
    }

    // 同步寫入舊鍵確保任何讀取舊鍵的工具相容
    if (role === 'coach') {
      const targetStore = rememberDevice ? local : session;
      session?.setItem(LEGACY_COACH_AUTH_KEY, 'true');
      if (coachProfile) session?.setItem(LEGACY_COACH_PROFILE_KEY, JSON.stringify(coachProfile));
      if (rememberDevice) {
        targetStore?.setItem(LEGACY_COACH_AUTH_KEY, 'true');
        if (coachProfile) targetStore?.setItem(LEGACY_COACH_PROFILE_KEY, JSON.stringify(coachProfile));
      } else {
        local?.removeItem(LEGACY_COACH_AUTH_KEY);
        local?.removeItem(LEGACY_COACH_PROFILE_KEY);
      }
      local?.removeItem(LEGACY_ATHLETE_ID_KEY);
    } else if (role === 'athlete' && athleteId) {
      if (rememberDevice) {
        local?.setItem(LEGACY_ATHLETE_ID_KEY, athleteId);
      } else {
        session?.setItem(LEGACY_ATHLETE_ID_KEY, athleteId);
        local?.removeItem(LEGACY_ATHLETE_ID_KEY);
      }
      session?.removeItem(LEGACY_COACH_AUTH_KEY);
      session?.removeItem(LEGACY_COACH_PROFILE_KEY);
      local?.removeItem(LEGACY_COACH_AUTH_KEY);
      local?.removeItem(LEGACY_COACH_PROFILE_KEY);
    }
  } catch {
    // ignore storage quota errors
  }

  return payload;
}

export function loadDeviceSession({
  now = Date.now(),
  local = typeof window !== 'undefined' ? window.localStorage : null,
  session = typeof window !== 'undefined' ? window.sessionStorage : null,
} = {}) {
  try {
    const rawSession = session?.getItem(DEVICE_SESSION_KEY);
    const rawLocal = local?.getItem(DEVICE_SESSION_KEY);
    const raw = rawSession || rawLocal;

    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed?.expiresAt && now > Number(parsed.expiresAt)) {
        clearDeviceSession({ local, session });
        return { session: null, coachProfile: null, rememberDevice: true, expired: true };
      }
      if (parsed?.role === 'coach') {
        const prof = parsed.coachProfile || null;
        return {
          session: {
            role: 'coach',
            name: prof?.display_name || parsed.name || '教練',
            staffRole: prof?.role || 'super_admin',
          },
          coachProfile: prof,
          rememberDevice: Boolean(parsed.rememberDevice),
          expiresAt: parsed.expiresAt,
          expired: false,
        };
      }
      if (parsed?.role === 'athlete' && parsed.athleteId) {
        return {
          session: {
            role: 'athlete',
            athleteId: parsed.athleteId,
            ...(parsed.name ? { name: parsed.name } : {}),
          },
          coachProfile: null,
          rememberDevice: Boolean(parsed.rememberDevice),
          expiresAt: parsed.expiresAt,
          expired: false,
        };
      }
    }

    // 向下相容舊版儲存鍵（如 Playwright 測試或升級前已登入的工作階段）
    if (session?.getItem(LEGACY_COACH_AUTH_KEY) === 'true' || local?.getItem(LEGACY_COACH_AUTH_KEY) === 'true') {
      const rawProfile = session?.getItem(LEGACY_COACH_PROFILE_KEY) || local?.getItem(LEGACY_COACH_PROFILE_KEY);
      const parsedProfile = rawProfile ? JSON.parse(rawProfile) : null;
      return {
        session: {
          role: 'coach',
          name: parsedProfile?.display_name || '教練',
          staffRole: parsedProfile?.role || 'super_admin',
        },
        coachProfile: parsedProfile,
        rememberDevice: Boolean(local?.getItem(LEGACY_COACH_AUTH_KEY) === 'true'),
        expiresAt: now + FOURTEEN_DAYS_MS,
        expired: false,
      };
    }

    const savedAthId = local?.getItem(LEGACY_ATHLETE_ID_KEY) || session?.getItem(LEGACY_ATHLETE_ID_KEY);
    if (savedAthId) {
      return {
        session: { role: 'athlete', athleteId: savedAthId },
        coachProfile: null,
        rememberDevice: true,
        expiresAt: now + FOURTEEN_DAYS_MS,
        expired: false,
      };
    }
  } catch {
    // ignore corrupted storage
  }
  return { session: null, coachProfile: null, rememberDevice: true, expired: false };
}

/** 每次有效連線驗證通過時滑動延長 14 天 */
export function touchDeviceSession(opts = {}) {
  const current = loadDeviceSession(opts);
  if (!current.session || !current.rememberDevice) return null;
  return saveDeviceSession(
    {
      role: current.session.role,
      athleteId: current.session.athleteId || null,
      name: current.session.name || '',
      coachProfile: current.coachProfile,
      rememberDevice: true,
    },
    opts
  );
}

export function clearDeviceSession({
  local = typeof window !== 'undefined' ? window.localStorage : null,
  session = typeof window !== 'undefined' ? window.sessionStorage : null,
} = {}) {
  try {
    local?.removeItem(DEVICE_SESSION_KEY);
    session?.removeItem(DEVICE_SESSION_KEY);
    local?.removeItem(LEGACY_COACH_AUTH_KEY);
    local?.removeItem(LEGACY_COACH_PROFILE_KEY);
    local?.removeItem(LEGACY_ATHLETE_ID_KEY);
    session?.removeItem(LEGACY_COACH_AUTH_KEY);
    session?.removeItem(LEGACY_COACH_PROFILE_KEY);
    session?.removeItem(LEGACY_ATHLETE_ID_KEY);
  } catch {
    // ignore
  }
}

/** 判斷在無雲端 session 回傳時是否應保留本機離線／記憶工作階段 */
export function shouldKeepOfflineSession({ isOnline, cached }) {
  if (!cached?.session) return false;
  if (cached.expired) return false;
  // 離線狀態下一律保留未過期工作階段，避免操場無訊號被踢回登入頁
  if (!isOnline) return true;
  return false;
}
