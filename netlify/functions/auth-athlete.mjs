import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { getEnvVar, hmacDerive } from './_lib/cryptoBox.mjs';
import {
  checkRateLimit,
  clearRateLimit,
  getAdminDb,
  getAnonAuthClient,
  getClientIpHash,
  hasServiceRoleConfig,
  issuePrecutoverToken,
  jsonRes,
  recordRateFailure,
  writeAuditLog,
} from './_lib/verifyCaller.mjs';

const loginSchema = z.object({
  action: z.literal('login'),
  athleteId: z.string().uuid(),
  pin: z.string().regex(/^\d{4,6}$/, 'PIN 碼須為 4 至 6 位數字'),
  turnstileToken: z.string().optional(),
});

const claimSchema = z.object({
  action: z.literal('claim_and_set_pin'),
  athleteId: z.string().uuid(),
  newPin: z.string().regex(/^\d{4,6}$/, '新 PIN 碼須為 4 至 6 位數字'),
  turnstileToken: z.string().optional(),
});

async function verifyTurnstileIfConfigured(token) {
  const secret = getEnvVar('TURNSTILE_SECRET_KEY');
  if (!secret) return true;
  if (!token) return false;
  try {
    const form = new URLSearchParams();
    form.set('secret', secret);
    form.set('response', token);
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      body: form,
    });
    const data = await res.json();
    return Boolean(data?.success);
  } catch {
    return false;
  }
}

function timingSafeHexEqual(hexA, hexB) {
  const a = Buffer.from(String(hexA || ''), 'utf8');
  const b = Buffer.from(String(hexB || ''), 'utf8');
  if (a.length !== b.length || a.length === 0) return false;
  return crypto.timingSafeEqual(a, b);
}

export default async function handler(req) {
  if (req.method !== 'POST') return jsonRes(405, { error: 'Method Not Allowed' });

  if (!hasServiceRoleConfig()) {
    let preBody = {};
    try {
      preBody = await req.json();
    } catch {
      return jsonRes(400, { error: '無效的 JSON 請求' });
    }
    try {
      const anonDb = getAnonAuthClient();
      if (preBody.action === 'claim_and_set_pin') {
        const parsed = claimSchema.safeParse(preBody);
        if (!parsed.success) return jsonRes(400, { error: parsed.error.issues[0]?.message || '輸入格式不符' });
        const { data: setOk, error: setErr } = await anonDb.rpc('set_athlete_pin', {
          p_athlete_id: parsed.data.athleteId,
          p_new_pin: parsed.data.newPin,
          p_old_pin: null,
        });
        if (!setErr && setOk !== false) {
          const precutover_token = issuePrecutoverToken({
            kind: 'athlete',
            athleteId: parsed.data.athleteId,
          });
          return jsonRes(200, {
            ok: true,
            cutoverPending: true,
            precutover_token,
            athleteId: parsed.data.athleteId,
          });
        }
      } else if (preBody.action === 'login') {
        const parsed = loginSchema.safeParse(preBody);
        if (!parsed.success) return jsonRes(400, { error: parsed.error.issues[0]?.message || '輸入格式不符' });
        const { data: rpcOk, error: rpcErr } = await anonDb.rpc('verify_athlete_pin', {
          p_athlete_id: parsed.data.athleteId,
          p_pin: parsed.data.pin,
        });
        if (!rpcErr) {
          if (!rpcOk) return jsonRes(401, { error: 'PIN 碼錯誤' });
          const precutover_token = issuePrecutoverToken({
            kind: 'athlete',
            athleteId: parsed.data.athleteId,
          });
          return jsonRes(200, {
            ok: true,
            cutoverPending: true,
            precutover_token,
            athleteId: parsed.data.athleteId,
          });
        }
      }
    } catch {
      // fall through to 503
    }
    return jsonRes(503, {
      error: '後端認證金鑰尚未設定（請於 Netlify 設定 SUPABASE_SERVICE_ROLE_KEY 並執行 v4.0 SQL）',
      code: 'V4_CUTOVER_PENDING',
    });
  }

  let body;
  try {
    body = await req.json();
  } catch {
    return jsonRes(400, { error: '無效的 JSON 請求' });
  }

  if (body.action !== 'login' && body.action !== 'claim_and_set_pin') {
    return jsonRes(400, { error: '不支援的認證操作' });
  }

  const schema = body.action === 'login' ? loginSchema : claimSchema;
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return jsonRes(400, { error: parsed.error.issues[0]?.message || '輸入格式不符' });
  }

  const turnstileOk = await verifyTurnstileIfConfigured(parsed.data.turnstileToken);
  if (!turnstileOk) {
    return jsonRes(403, { error: '機器人防護驗證未通過，請重新整理頁面再試' });
  }

  const adminDb = getAdminDb();
  const { athleteId } = parsed.data;
  const athKey = `ath:${athleteId}`;
  const ipKey = `ip_ath:${getClientIpHash(req)}`;

  const [aRl, ipRl] = await Promise.all([
    checkRateLimit(adminDb, athKey),
    checkRateLimit(adminDb, ipKey),
  ]);
  if (aRl.locked || ipRl.locked) {
    return jsonRes(429, { error: '嘗試錯誤次數過多，已暫時鎖定 15 分鐘，或請教練協助重設 PIN' });
  }

  const { data: athlete, error: athErr } = await adminDb
    .from('athletes')
    .select('id, group_id, auth_user_id, account_status, deleted_at')
    .eq('id', athleteId)
    .maybeSingle();

  if (athErr && (athErr.code === '42703' || athErr.code === '42P01')) {
    return jsonRes(503, {
      error: '資料庫尚未執行 migration_v4_01_security_core.sql',
      code: 'V4_CUTOVER_PENDING',
    });
  }

  if (!athlete || athlete.account_status !== 'active' || athlete.deleted_at) {
    return jsonRes(403, { error: '找不到啟用中的選手檔案' });
  }

  // 分支 A：首次登入直接由選手自訂 4～6 碼 PIN 並完成開通
  if (parsed.data.action === 'claim_and_set_pin') {
    const { data: existingPin } = await adminDb
      .from('athlete_pins')
      .select('athlete_id')
      .eq('athlete_id', athleteId)
      .maybeSingle();

    if (existingPin) {
      return jsonRes(409, { error: '此檔案已設定過 PIN，請直接輸入 PIN 登入；若忘記請找教練重設' });
    }

    const pinHash = await bcrypt.hash(parsed.data.newPin, 12);

    await adminDb.from('athlete_pins').upsert({
      athlete_id: athleteId,
      pin_hash: pinHash,
      updated_at: new Date().toISOString(),
    });
    await adminDb.from('athletes').update({ has_pin: true }).eq('id', athleteId);

    await writeAuditLog(adminDb, req, {
      eventType: 'ATHLETE_PIN_INITIALIZED',
      actorRole: 'athlete',
      targetAthleteId: athleteId,
    });
  } else {
    // 分支 B：既有 PIN 登入驗證
    const { data: pinRow, error: pinErr } = await adminDb
      .from('athlete_pins')
      .select('pin_hash')
      .eq('athlete_id', athleteId)
      .maybeSingle();

    if (pinErr && (pinErr.code === 'PGRST205' || pinErr.code === '42P01')) {
      return jsonRes(503, {
        error: '資料庫尚未執行 migration_v4_01_security_core.sql',
        code: 'V4_CUTOVER_PENDING',
      });
    }

    const verified =
      Boolean(pinRow?.pin_hash) &&
      (await bcrypt.compare(parsed.data.pin, pinRow.pin_hash).catch(() => false));

    if (!verified) {
      await Promise.all([
        recordRateFailure(adminDb, athKey, 5, 15),
        recordRateFailure(adminDb, ipKey, 20, 15),
      ]);
      await writeAuditLog(adminDb, req, {
        eventType: 'ATHLETE_LOGIN_FAIL',
        actorRole: 'anon',
        targetAthleteId: athleteId,
      });
      return jsonRes(401, { error: 'PIN 碼錯誤' });
    }
  }

  await clearRateLimit(adminDb, athKey);

  // 簽發原生 Supabase Auth Session（影子帳號 ath_<uuid>@athlete.internal）
  let shadowPassword;
  try {
    shadowPassword = hmacDerive('ATHLETE_AUTH_PEPPER', `athlete:${athlete.id}`);
  } catch {
    return jsonRes(500, { error: '認證胡椒環境變數未正確設定' });
  }

  const shadowEmail = `ath_${athlete.id}@athlete.internal`;
  let authUserId = athlete.auth_user_id;

  if (!authUserId) {
    const { data: created, error: createErr } = await adminDb.auth.admin.createUser({
      email: shadowEmail,
      password: shadowPassword,
      email_confirm: true,
      app_metadata: { app_role: 'athlete', athlete_id: athlete.id },
    });
    if (createErr) {
      console.error('[auth-athlete] createUser error:', createErr.message);
      return jsonRes(500, { error: '建立選手安全連線身分失敗' });
    }
    authUserId = created.user.id;
    await adminDb.from('athletes').update({ auth_user_id: authUserId }).eq('id', athlete.id);
  }

  // 平常登入直接 signInWithPassword，避免 40 位學生同時打卡時重複改寫 auth.users；
  // 僅在簽入失敗時才做一次 updateUserById 懶修復並重試。
  const authClient = getAnonAuthClient();
  let { data: signData, error: signErr } = await authClient.auth.signInWithPassword({
    email: shadowEmail,
    password: shadowPassword,
  });
  if ((signErr || !signData?.session) && authUserId) {
    const { error: repairErr } = await adminDb.auth.admin.updateUserById(authUserId, {
      password: shadowPassword,
      app_metadata: { app_role: 'athlete', athlete_id: athlete.id },
    });
    if (!repairErr) {
      const retry = await authClient.auth.signInWithPassword({
        email: shadowEmail,
        password: shadowPassword,
      });
      signData = retry.data;
      signErr = retry.error;
    }
  }
  if (signErr || !signData?.session) {
    console.error('[auth-athlete] signInWithPassword failed:', signErr?.message || 'no_session');
    return jsonRes(500, { error: '無法核發選手工作階段，請稍後再試' });
  }

  await writeAuditLog(adminDb, req, {
    eventType: 'ATHLETE_LOGIN_OK',
    actorUserId: authUserId,
    actorRole: 'athlete',
    targetAthleteId: athlete.id,
  });

  return jsonRes(200, {
    access_token: signData.session.access_token,
    refresh_token: signData.session.refresh_token,
    athleteId: athlete.id,
  });
}
