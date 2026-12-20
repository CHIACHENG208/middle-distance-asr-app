import crypto from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { getEnvVar, hmacDerive } from './cryptoBox.mjs';

function cleanSupabaseUrl(raw) {
  return String(raw || '')
    .trim()
    .replace(/\/rest\/v1\/?$/i, '')
    .replace(/\/+$/, '');
}

export function hasServiceRoleConfig() {
  const url = cleanSupabaseUrl(getEnvVar('VITE_SUPABASE_URL') || getEnvVar('SUPABASE_URL'));
  const svc = getEnvVar('SUPABASE_SERVICE_ROLE_KEY');
  return Boolean(url && svc);
}

export function getAdminDb() {
  const url = cleanSupabaseUrl(getEnvVar('VITE_SUPABASE_URL') || getEnvVar('SUPABASE_URL'));
  const svc = getEnvVar('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !svc) {
    throw new Error('MISSING_SERVICE_ROLE_KEY');
  }
  return createClient(url, svc, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

export function getAnonAuthClient() {
  const url = cleanSupabaseUrl(getEnvVar('VITE_SUPABASE_URL') || getEnvVar('SUPABASE_URL'));
  const anon = getEnvVar('VITE_SUPABASE_ANON_KEY') || getEnvVar('SUPABASE_ANON_KEY');
  if (!url || !anon) {
    throw new Error('MISSING_SUPABASE_ANON_KEY');
  }
  return createClient(url, anon, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

/**
 * 統一回傳 Web Standard Response（Netlify Functions v2）
 */
export function jsonRes(statusCode, body) {
  return Response.json(body, {
    status: statusCode,
    headers: {
      'Cache-Control': 'no-store',
    },
  });
}

/**
 * 相容 Netlify Functions v1 (event.headers) 與 v2 Web Request (req.headers.get)
 */
export function getHeader(eventOrReq, name) {
  if (!eventOrReq || !eventOrReq.headers) return '';
  if (typeof eventOrReq.headers.get === 'function') {
    return eventOrReq.headers.get(name) || eventOrReq.headers.get(name.toLowerCase()) || '';
  }
  return (
    eventOrReq.headers[name] ||
    eventOrReq.headers[name.toLowerCase()] ||
    eventOrReq.headers[name.toUpperCase()] ||
    ''
  );
}

export function getClientIpHash(eventOrReq) {
  const rawIp =
    getHeader(eventOrReq, 'x-nf-client-connection-ip') ||
    getHeader(eventOrReq, 'x-forwarded-for').split(',')[0].trim() ||
    'unknown';
  try {
    return hmacDerive('AUDIT_IP_SALT', rawIp).slice(0, 32);
  } catch {
    return 'unsalted_ip';
  }
}

export async function writeAuditLog(adminDb, eventOrReq, payload) {
  try {
    await adminDb.from('security_audit_logs').insert({
      event_type: payload.eventType,
      actor_user_id: payload.actorUserId || null,
      actor_role: payload.actorRole || 'anon',
      actor_label: payload.actorLabel || null,
      target_athlete_id: payload.targetAthleteId || null,
      source_ip_hash: getClientIpHash(eventOrReq),
      user_agent: getHeader(eventOrReq, 'user-agent').slice(0, 200),
      detail: payload.detail || {},
    });
  } catch (err) {
    console.error('[audit] write failed:', err?.message || 'error');
  }
}

export async function checkRateLimit(adminDb, bucketKey) {
  const { data } = await adminDb
    .from('auth_rate_limits')
    .select('fail_count, locked_until')
    .eq('bucket_key', bucketKey)
    .maybeSingle();
  if (data?.locked_until && new Date(data.locked_until) > new Date()) {
    return { locked: true, lockedUntil: data.locked_until, failCount: data.fail_count || 0 };
  }
  return { locked: false, failCount: data?.fail_count || 0 };
}

/**
 * 資料庫原子遞增速率限制（優先走 SQL RPC ON CONFLICT DO UPDATE，消除併發漏算；
 * 尚未執行 migration_v6_1 時安全降級回舊版讀寫）。
 */
export async function recordRateFailure(adminDb, bucketKey, maxFails = 5, lockMinutes = 15) {
  try {
    const { data, error } = await adminDb.rpc('record_auth_rate_failure', {
      p_bucket_key: bucketKey,
      p_max_fails: maxFails,
      p_lock_minutes: lockMinutes,
    });
    if (!error) {
      const row = Array.isArray(data) ? data[0] : data;
      return {
        failCount: Number(row?.fail_count) || 1,
        lockedUntil: row?.locked_until || null,
      };
    }
    // 42883 / PGRST202 代表尚未部署 RPC，降級回舊版
    if (error.code !== '42883' && error.code !== 'PGRST202') {
      console.error('[rate-limit] rpc error:', error.code || 'unknown');
    }
  } catch (err) {
    console.error('[rate-limit] rpc exception:', err?.message || 'unknown');
  }

  const current = await checkRateLimit(adminDb, bucketKey);
  const nextCount = (current.failCount || 0) + 1;
  const lockedUntil =
    nextCount >= maxFails ? new Date(Date.now() + lockMinutes * 60_000).toISOString() : null;
  await adminDb.from('auth_rate_limits').upsert({
    bucket_key: bucketKey,
    fail_count: nextCount,
    locked_until: lockedUntil,
    updated_at: new Date().toISOString(),
  });
  return { failCount: nextCount, lockedUntil };
}

export function clearRateLimit(adminDb, bucketKey) {
  return adminDb.from('auth_rate_limits').delete().eq('bucket_key', bucketKey);
}

const PRECUTOVER_PREFIX = 'precutover.';

export function issuePrecutoverToken(claims) {
  const payload = {
    ...claims,
    exp: claims?.exp || Date.now() + 12 * 3600_000,
  };
  const b64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = hmacDerive('COACH_AUTH_PEPPER', `precutover:${b64}`);
  return `${PRECUTOVER_PREFIX}${b64}.${sig}`;
}

export function verifyPrecutoverToken(rawToken) {
  const str = String(rawToken || '');
  if (!str.startsWith(PRECUTOVER_PREFIX)) return null;
  const rest = str.slice(PRECUTOVER_PREFIX.length);
  const dotIdx = rest.indexOf('.');
  if (dotIdx <= 0) return null;
  const b64 = rest.slice(0, dotIdx);
  const sig = rest.slice(dotIdx + 1);
  try {
    const expected = hmacDerive('COACH_AUTH_PEPPER', `precutover:${b64}`);
    const bufA = Buffer.from(sig, 'utf8');
    const bufB = Buffer.from(expected, 'utf8');
    if (bufA.length !== bufB.length || !crypto.timingSafeEqual(bufA, bufB)) return null;
    const parsed = JSON.parse(Buffer.from(b64, 'base64url').toString('utf8'));
    if (!parsed || !(Number(parsed.exp) > Date.now())) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function sanitizeIntervalsApiKey(raw) {
  return String(raw || '')
    .trim()
    .replace(/^["']+|["']+$/g, '')
    .replace(/^API_KEY\s*:\s*/i, '')
    .trim();
}

export function sanitizeIntervalsAthleteId(raw) {
  const s = String(raw || '').trim();
  if (!s || s === '0') return '';
  const urlMatch = s.match(/athlete\/([iI]?\d+)/);
  if (urlMatch) {
    const idPart = urlMatch[1];
    return /^[iI]/.test(idPart) ? `i${idPart.slice(1)}` : idPart;
  }
  return s;
}

/**
 * 驗證呼叫端 Bearer JWT，回傳標準化身分物件（支援 v1 event 與 v2 Request）
 */
export async function verifyCaller(eventOrReq) {
  const authHeader = getHeader(eventOrReq, 'authorization');
  const match = String(authHeader || '').match(/^Bearer\s+(.+)$/i);
  if (!match) return { ok: false, status: 401, error: '未提供有效憑證' };

  const token = match[1].trim();

  if (!hasServiceRoleConfig()) {
    const pre = verifyPrecutoverToken(token);
    if (pre) {
      try {
        const anonDb = getAnonAuthClient();
        if (pre.kind === 'staff') {
          return {
            ok: true,
            precutover: true,
            kind: 'staff',
            userId: null,
            coach: {
              id: null,
              username: pre.username || 'mdjh',
              display_name: pre.display_name || '明德總管',
              role: pre.role || 'super_admin',
              allowed_group_ids: null,
              permissions: {
                can_edit_athletes: true,
                can_edit_plans: true,
                can_manage_consent: true,
                can_edit_config: true,
                can_export_data: true,
              },
              is_active: true,
              must_change_password: false,
            },
            adminDb: anonDb,
          };
        }
        if (pre.kind === 'athlete' && pre.athleteId) {
          const { data: athlete } = await anonDb
            .from('athletes')
            .select('id, group_id')
            .eq('id', pre.athleteId)
            .maybeSingle();
          if (!athlete) return { ok: false, status: 403, error: '找不到選手帳號' };
          return {
            ok: true,
            precutover: true,
            kind: 'athlete',
            userId: null,
            athlete: { ...athlete, account_status: 'active', wearable_sync_enabled: true },
            adminDb: anonDb,
          };
        }
      } catch {
        // fall through to 503 if anon env vars are missing
      }
    }
    if (token.startsWith(PRECUTOVER_PREFIX)) {
      return { ok: false, status: 401, error: '登入憑證已過期，請重新登入' };
    }
    return { ok: false, status: 503, error: '後端認證環境變數尚未完成初始化', code: 'V4_CUTOVER_PENDING' };
  }

  const adminDb = getAdminDb();
  const { data, error } = await adminDb.auth.getUser(match[1]);
  if (error || !data?.user) return { ok: false, status: 401, error: '憑證無效或已過期' };

  const user = data.user;
  const meta = user.app_metadata || {};

  // 1. 教練／防護員身分（即時回查 coach_accounts，確保停權立即生效）
  if (meta.app_role === 'coach') {
    const { data: coach } = await adminDb
      .from('coach_accounts')
      .select(
        'id, username, display_name, role, allowed_group_ids, permissions, is_active, must_change_password'
      )
      .eq('auth_user_id', user.id)
      .maybeSingle();
    if (!coach || !coach.is_active) {
      return { ok: false, status: 403, error: '帳號已停用' };
    }
    return { ok: true, kind: 'staff', userId: user.id, coach, adminDb };
  }

  // 2. 選手身分（即時回查 account_status）
  if (meta.app_role === 'athlete' && meta.athlete_id) {
    const { data: athlete } = await adminDb
      .from('athletes')
      .select('id, group_id, account_status, wearable_sync_enabled')
      .eq('id', meta.athlete_id)
      .maybeSingle();
    if (!athlete || athlete.account_status !== 'active') {
      return { ok: false, status: 403, error: '選手帳號非啟用狀態' };
    }
    return { ok: true, kind: 'athlete', userId: user.id, athlete, adminDb };
  }

  return { ok: false, status: 403, error: '未知的使用者身分' };
}

/**
 * 檢查呼叫者是否具備操作指定選手的權限
 */
export async function assertCanAccessAthlete(caller, targetAthleteId, { allowPhysio = true } = {}) {
  if (!caller?.ok || !targetAthleteId) return false;
  if (caller.kind === 'athlete') {
    return caller.athlete.id === targetAthleteId;
  }
  if (caller.kind === 'staff') {
    const { coach, adminDb } = caller;
    if (coach.role === 'super_admin') return true;
    if (!allowPhysio && coach.role === 'physio') return false;
    if (!coach.allowed_group_ids) return true;
    const { data: ath } = await adminDb
      .from('athletes')
      .select('group_id')
      .eq('id', targetAthleteId)
      .maybeSingle();
    return Boolean(ath && coach.allowed_group_ids.includes(ath.group_id));
  }
  return false;
}
