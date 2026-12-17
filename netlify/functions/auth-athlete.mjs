import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { claimCodeMatches, normalizeClaimCode } from './_lib/claimCode.mjs';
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
  claimCode: z.string({ error: '請輸入開通碼' }).min(1, '請輸入開通碼').max(40),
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

export async function handler(event) {
  if (event.httpMethod !== 'POST') return jsonRes(405, { error: 'Method Not Allowed' });

  if (!hasServiceRoleConfig()) {
    let preBody = {};
    try {
      preBody = JSON.parse(event.body || '{}');
    } catch {
      return jsonRes(400, { error: '無效的 JSON 請求' });
    }
    try {
      const anonDb = getAnonAuthClient();
      // 首次開通一定要核對開通碼，後端金鑰沒設定好就不開放
      if (preBody.action === 'login') {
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
    body = JSON.parse(event.body || '{}');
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
  const ipKey = `ip_ath:${getClientIpHash(event)}`;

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

  // 分支 A：首次登入，核對開通碼（學號或教練設定）後自訂 4～6 碼 PIN
  if (parsed.data.action === 'claim_and_set_pin') {
    const [{ data: existingPin }, { data: token, error: tokenErr }] = await Promise.all([
      adminDb.from('athlete_pins').select('athlete_id').eq('athlete_id', athleteId).maybeSingle(),
      adminDb.from('athlete_claim_tokens').select('token_hash, expires_at').eq('athlete_id', athleteId).maybeSingle(),
    ]);
    if (existingPin) {
      return jsonRes(409, { error: '此檔案已設定過 PIN，請直接輸入 PIN 登入；若忘記請找教練重設' });
    }
    if (tokenErr) return jsonRes(500, { error: '讀取開通碼失敗，請稍後再試' });
    if (!token || new Date(token.expires_at) <= new Date()) {
      return jsonRes(403, { error: '教練還沒設定你的開通碼，請找教練設定' });
    }

    const code = normalizeClaimCode(parsed.data.claimCode);
    let matched = false;
    try {
      matched = Boolean(code) && claimCodeMatches(athleteId, code, token.token_hash);
    } catch {
      return jsonRes(500, { error: '認證胡椒環境變數未正確設定' });
    }
    if (!matched) {
      await Promise.all([
        recordRateFailure(adminDb, athKey, 5, 15),
        recordRateFailure(adminDb, ipKey, 20, 15),
      ]);
      await writeAuditLog(adminDb, event, {
        eventType: 'ATHLETE_CLAIM_FAIL',
        actorRole: 'anon',
        targetAthleteId: athleteId,
      });
      return jsonRes(401, { error: '開通碼不正確，請輸入自己的學號；沒有學號請問教練' });
    }

    // 用 insert 而不是 upsert：兩人同時開通時，後到的不能蓋掉先設定好的 PIN
    const { error: pinErr } = await adminDb.from('athlete_pins').insert({
      athlete_id: athleteId,
      pin_hash: await bcrypt.hash(parsed.data.newPin, 12),
      updated_at: new Date().toISOString(),
    });
    if (pinErr) {
      const taken = String(pinErr.code || '') === '23505';
      return jsonRes(taken ? 409 : 500, { error: taken ? '此檔案剛剛已設定 PIN，請直接登入或找教練重設' : '設定 PIN 失敗，請稍後再試' });
    }
    await adminDb.from('athletes').update({ has_pin: true }).eq('id', athleteId);

    await writeAuditLog(adminDb, event, {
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
      await writeAuditLog(adminDb, event, {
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
    if (createErr) return jsonRes(500, { error: '建立選手安全連線身分失敗' });
    authUserId = created.user.id;
    await adminDb.from('athletes').update({ auth_user_id: authUserId }).eq('id', athlete.id);
  } else {
    await adminDb.auth.admin.updateUserById(authUserId, {
      password: shadowPassword,
      app_metadata: { app_role: 'athlete', athlete_id: athlete.id },
    });
  }

  const authClient = getAnonAuthClient();
  const { data: signData, error: signErr } = await authClient.auth.signInWithPassword({
    email: shadowEmail,
    password: shadowPassword,
  });
  if (signErr || !signData?.session) {
    return jsonRes(500, { error: '無法核發選手工作階段' });
  }

  await writeAuditLog(adminDb, event, {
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
