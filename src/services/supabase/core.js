import { createClient } from '@supabase/supabase-js';

/**
 * 自動清理 Supabase Project URL 尾端誤填的 /rest/v1/ 或斜線，防止雙重路徑 404
 */
export function sanitizeSupabaseUrl(rawUrl) {
  return String(rawUrl || '')
    .trim()
    .replace(/\/rest\/v1\/?$/i, '')
    .replace(/\/+$/, '');
}

const supabaseUrl = sanitizeSupabaseUrl(import.meta.env.VITE_SUPABASE_URL || '');
const supabaseKey = String(import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
    supabaseKey &&
    !supabaseUrl.includes('your-project-id') &&
    !supabaseKey.includes('your-supabase')
);

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseKey)
  : null;

/**
 * 判斷錯誤是否為 Supabase 尚未執行 schema.sql 建表或建立 RPC 函式
 */
export function isSchemaMissingError(err) {
  const code = String(err?.code || '');
  const msg = String(err?.message || '');
  return (
    code === 'PGRST205' ||
    code === 'PGRST204' ||
    code === 'PGRST202' ||
    code === '42P01' ||
    code === '42883' ||
    code === '42703' ||
    msg.includes('schema cache') ||
    msg.includes('Could not find the table') ||
    msg.includes('Could not find the function') ||
    msg.includes('Could not find the')
  );
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function isUuid(val) {
  return UUID_RE.test(String(val || ''));
}

export function maskDisplayName(rawName) {
  const s = String(rawName || '').trim();
  const chars = Array.from(s);
  if (chars.length >= 3) return `${chars[0]}○${chars[chars.length - 1]}`;
  if (chars.length === 2) return `${chars[0]}○`;
  return '選手';
}

const PRECUTOVER_TOKEN_KEY = 'mdjh_precutover_token';

export function savePrecutoverToken(token) {
  if (typeof window === 'undefined' || !token) return;
  try {
    window.sessionStorage.setItem(PRECUTOVER_TOKEN_KEY, String(token));
    window.localStorage.setItem(PRECUTOVER_TOKEN_KEY, String(token));
  } catch {
    // ignore storage errors
  }
}

export function getPrecutoverToken() {
  if (typeof window === 'undefined') return '';
  try {
    return (
      window.sessionStorage.getItem(PRECUTOVER_TOKEN_KEY) ||
      window.localStorage.getItem(PRECUTOVER_TOKEN_KEY) ||
      ''
    );
  } catch {
    return '';
  }
}

export function clearPrecutoverToken() {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(PRECUTOVER_TOKEN_KEY);
    window.localStorage.removeItem(PRECUTOVER_TOKEN_KEY);
  } catch {
    // ignore storage errors
  }
}

export async function getAccessToken({ forceRefresh = false } = {}) {
  if (supabase) {
    try {
      if (!forceRefresh) {
        const { data } = await supabase.auth.getSession();
        const sess = data?.session;
        const expMs = Number(sess?.expires_at || 0) * 1000;
        const stillFresh = Boolean(sess?.access_token) && (!expMs || expMs - Date.now() > 90_000);
        if (stillFresh) {
          return sess.access_token;
        }
      }
      const { data: refreshed } = await supabase.auth.refreshSession();
      if (refreshed?.session?.access_token) {
        clearPrecutoverToken();
        return refreshed.session.access_token;
      }
    } catch {
      // 刷新失敗時退回檢查本機暫存憑證
    }
  }
  return getPrecutoverToken();
}

export async function callProtectedApi(path, body = {}) {
  const sendWithToken = async (token) => {
    const headers = { 'Content-Type': 'application/json' };
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
    const res = await fetch(path, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    return { res, data };
  };

  let token = await getAccessToken();
  let { res, data } = await sendWithToken(token);

  // 若回傳 401（例如 JWT 剛過期），強制刷新一次 Supabase Token 後自動重試
  if (res.status === 401 && supabase) {
    const freshToken = await getAccessToken({ forceRefresh: true });
    if (freshToken && freshToken !== token) {
      token = freshToken;
      ({ res, data } = await sendWithToken(token));
    }
  }

  if (res.status === 401) {
    return {
      ok: false,
      status: 401,
      data: {
        ...data,
        error:
          '登入憑證已過期，請先點右上角「登出」再重新登入一次，即可正常連線手錶與推播功能',
      },
    };
  }
  return { ok: res.ok, status: res.status, data };
}

export function isLocalDevHost() {
  return Boolean(
    import.meta.env.DEV &&
      typeof window !== 'undefined' &&
      ['localhost', '127.0.0.1'].includes(window.location?.hostname)
  );
}

export function isFunctionsEndpointUnavailable(res, data) {
  if (!res) return true;
  if (res.status === 404) return true;
  if (res.status === 503 && data?.code === 'V4_CUTOVER_PENDING') return true;
  const ct = String(res.headers?.get?.('content-type') || '');
  if (!ct.includes('application/json')) return true;
  return false;
}
