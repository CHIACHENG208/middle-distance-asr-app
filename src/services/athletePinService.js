import {
  callProtectedApi,
  isSchemaMissingError,
  isUuid,
  savePrecutoverToken,
  supabase,
} from './supabaseClient';

const TRUSTED_DEVICES_KEY = 'mdjh_trusted_athlete_pins_v1';
const FOUR_DIGIT_PIN_REGEX = /^[0-9]{4}$/;
const V4_PIN_REGEX = /^[0-9]{4,6}$/;

export function isValidFourDigitPin(pin) {
  return FOUR_DIGIT_PIN_REGEX.test(String(pin || '').trim());
}

export function isValidAthletePin(pin) {
  return V4_PIN_REGEX.test(String(pin || '').trim());
}

export function clearDeviceTrustForAthlete(athleteId) {
  try {
    const raw = window.localStorage.getItem(TRUSTED_DEVICES_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    const next = (Array.isArray(parsed) ? parsed : []).filter((id) => id !== String(athleteId));
    window.localStorage.setItem(TRUSTED_DEVICES_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
}

export function isDeviceTrustedForAthlete() {
  // v4.0 零信任原則：停用前端 localStorage 免密信任繞過，全面改由原生 Supabase JWT Session 維持工作階段
  return false;
}

export function markDeviceTrustedForAthlete() {
  // no-op under v4.0 native JWT session
}

/**
 * v4.0 選手後端真認證：驗證 PIN 或開通碼（學號），並建立原生 Supabase Auth JWT Session
 */
export async function authenticateAthleteWithApi({
  action = 'login',
  athleteId,
  pin = '',
  newPin = '',
  claimCode = '',
  turnstileToken = '',
}) {
  const payload =
    action === 'claim_and_set_pin'
      ? {
          action: 'claim_and_set_pin',
          athleteId,
          newPin: String(newPin || '').trim(),
          claimCode: String(claimCode || '').trim(),
          ...(turnstileToken ? { turnstileToken } : {}),
        }
      : {
          action: 'login',
          athleteId,
          pin: String(pin || '').trim(),
          ...(turnstileToken ? { turnstileToken } : {}),
        };

  const res = await fetch('/api/auth-athlete', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const isJson = String(res.headers?.get?.('content-type') || '').includes('application/json');
  const data = isJson ? await res.json().catch(() => ({})) : {};

  if (res.ok && isJson && data?.access_token && data?.refresh_token) {
    if (supabase) {
      await supabase.auth.setSession({
        access_token: data.access_token,
        refresh_token: data.refresh_token,
      });
    }
    return { ok: true, athleteId: data.athleteId || athleteId, source: 'v4_jwt' };
  }

  if (res.ok && isJson && data?.precutover_token) {
    savePrecutoverToken(data.precutover_token);
    return {
      ok: true,
      athleteId: data.athleteId || athleteId,
      source: 'v4_precutover_hmac',
      cutoverPending: Boolean(data.cutoverPending),
    };
  }

  // 本機 Vite 預覽未啟動 Netlify Functions (404 / 非 JSON) 或 Cutover 尚未完成 (503) 時，改走雲端 RPC
  const isEndpointUnavailable =
    res.status === 404 ||
    (res.status === 503 && data?.code === 'V4_CUTOVER_PENDING') ||
    !isJson;

  if (isEndpointUnavailable && supabase) {
    // 首次開通要由後端核對開通碼，不走舊的 RPC
    if (action === 'login') {
      const { data: rpcOk, error } = await supabase.rpc('verify_athlete_pin', {
        p_athlete_id: athleteId,
        p_pin: String(pin || '').trim(),
      });
      if (!error) {
        return {
          ok: Boolean(rpcOk),
          athleteId,
          source: 'legacy_rpc_pre_cutover',
          cutoverPending: true,
          error: rpcOk ? null : 'PIN 碼錯誤',
        };
      }
    }
  }

  // 僅限本機開發預覽 (localhost / 127.0.0.1)，若未連後端 Functions 且無舊 RPC，允許直接進選手端預覽
  const isLocalDevHost =
    import.meta.env.DEV &&
    typeof window !== 'undefined' &&
    ['localhost', '127.0.0.1'].includes(window.location?.hostname);

  if (isEndpointUnavailable && isLocalDevHost) {
    return {
      ok: true,
      athleteId,
      source: 'local_dev_preview',
      cutoverPending: true,
    };
  }

  return {
    ok: false,
    status: res.status,
    code: data?.code,
    error: data?.error || 'PIN 驗證失敗',
  };
}

/**
 * 向下相容包裝（供舊呼叫端呼叫，底層統一走 /api/auth-athlete）
 */
export async function verifyAthletePinRpc(athleteId, pin) {
  if (!isValidAthletePin(pin)) return false;
  const res = await authenticateAthleteWithApi({ action: 'login', athleteId, pin });
  return Boolean(res.ok);
}

/**
 * 已登入選手修改 PIN（首次開通請於登入頁輸入開通碼）
 */
export async function setAthletePinRpc(athleteId, newPin, oldPin = null) {
  if (!isValidAthletePin(newPin)) {
    throw new Error('PIN 碼須為 4 至 6 位純數字');
  }
  if (!supabase || !isUuid(athleteId)) {
    throw new Error('需連線雲端資料庫後始可設定專屬 PIN');
  }
  const { data, error } = await supabase.rpc('set_athlete_pin', {
    p_athlete_id: athleteId,
    p_new_pin: String(newPin),
    p_old_pin: oldPin ? String(oldPin) : null,
  });
  if (error) {
    if (isSchemaMissingError(error)) {
      throw new Error('若需更換個人 PIN 碼，請先請教練於後台清除舊 PIN 後再於登入頁重新設定');
    }
    throw error;
  }
  return Boolean(data);
}

/**
 * 教練一鍵重設（清除）選手 PIN 並踢出所有舊裝置 Session
 */
export async function coachResetAthletePinRpc(athleteId) {
  if (!isUuid(athleteId)) {
    throw new Error('無效的選手 ID');
  }
  const res = await callProtectedApi('/api/athlete-lifecycle', {
    action: 'reset_pin',
    athleteId,
  });
  if (res.ok) {
    clearDeviceTrustForAthlete(athleteId);
    return true;
  }
  if (res.status === 503 && res.data?.code === 'V4_CUTOVER_PENDING' && supabase) {
    const { data, error } = await supabase.rpc('coach_reset_athlete_pin', {
      p_athlete_id: athleteId,
    });
    if (error) throw error;
    clearDeviceTrustForAthlete(athleteId);
    return Boolean(data);
  }
  throw new Error(res.data?.error || '重設選手 PIN 失敗');
}

/** 教練端：哪些選手已經有可用的開通碼（後端不回傳開通碼本身） */
export async function fetchClaimCodeStatus() {
  const res = await callProtectedApi('/api/athlete-claim-codes', { action: 'status' });
  if (!res.ok) throw new Error(res.data?.error || '讀取開通碼狀態失敗');
  return new Set(res.data?.ready || []);
}

/** 教練端：設定開通碼。items: [{ athleteId, code }] */
export async function saveClaimCodes(items) {
  const res = await callProtectedApi('/api/athlete-claim-codes', { action: 'set', items });
  if (!res.ok) throw new Error(res.data?.error || '儲存開通碼失敗');
  return res.data?.saved || [];
}
