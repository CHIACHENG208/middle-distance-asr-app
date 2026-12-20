import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { hmacDerive } from './_lib/cryptoBox.mjs';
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
  verifyCaller,
  writeAuditLog,
} from './_lib/verifyCaller.mjs';

const loginSchema = z.object({
  action: z.literal('login'),
  username: z.string().trim().min(2).max(40),
  password: z.string().min(1).max(128),
});

const changePwdSchema = z.object({
  action: z.literal('change_password'),
  currentPassword: z.string().min(1).max(128),
  newPassword: z.string().min(10, '新密碼長度至少 10 碼').max(128),
});

export function isStrongCoachPassword(pwd, username = '') {
  if (!pwd || pwd.length < 10) return false;
  if (pwd.toLowerCase() === String(username || '').toLowerCase() || pwd.toLowerCase() === 'mdjh') {
    return false;
  }
  return /[a-zA-Z]/.test(pwd) && /\d/.test(pwd);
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
    if (preBody.action === 'login') {
      const parsed = loginSchema.safeParse(preBody);
      if (!parsed.success) return jsonRes(400, { error: '請輸入有效帳號與密碼' });
      try {
        const anonDb = getAnonAuthClient();
        const { data: rpcOk, error: rpcErr } = await anonDb.rpc('verify_coach_login', {
          p_user: parsed.data.username,
          p_pass: parsed.data.password,
        });
        if (!rpcErr) {
          if (!rpcOk) return jsonRes(401, { error: '帳號或密碼錯誤' });
          const uname = parsed.data.username.toLowerCase();
          const profile = {
            username: uname,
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
          const precutover_token = issuePrecutoverToken({
            kind: 'staff',
            username: uname,
            display_name: profile.display_name,
            role: 'super_admin',
          });
          return jsonRes(200, {
            ok: true,
            cutoverPending: true,
            precutover_token,
            profile,
          });
        }
      } catch {
        // fall through to 503 if anon client or pepper not configured
      }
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

  const adminDb = getAdminDb();

  // 分支 A：教練登入
  if (body.action === 'login') {
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) return jsonRes(400, { error: '請輸入有效帳號與密碼' });

    const { username, password } = parsed.data;
    const unameKey = `coach:${username.toLowerCase()}`;
    const ipKey = `ip_coach:${getClientIpHash(req)}`;

    const [uRl, ipRl] = await Promise.all([
      checkRateLimit(adminDb, unameKey),
      checkRateLimit(adminDb, ipKey),
    ]);
    if (uRl.locked || ipRl.locked) {
      return jsonRes(429, { error: '登入錯誤次數過多，請 15 分鐘後再試' });
    }

    const { data: candidate, error: queryErr } = await adminDb
      .from('coach_accounts')
      .select(
        'id, username, display_name, password_hash, role, auth_user_id, allowed_group_ids, permissions, is_active, must_change_password'
      )
      .ilike('username', username.trim())
      .maybeSingle();

    if (queryErr) {
      if (queryErr.code === 'PGRST205' || queryErr.code === '42P01') {
        return jsonRes(503, {
          error: '資料庫尚未執行 migration_v4_01_security_core.sql',
          code: 'V4_CUTOVER_PENDING',
        });
      }
      console.error('[auth-coach] coach_accounts query error:', queryErr.code, queryErr.message);
      return jsonRes(500, {
        error: '系統驗證暫時異常，請稍後再試',
        code: 'AUTH_DB_ERROR',
      });
    }

    const passwordOk =
      Boolean(candidate?.password_hash) &&
      (await bcrypt.compare(password, candidate.password_hash).catch(() => false));
    const coach = passwordOk ? candidate : null;

    if (!coach || !coach.is_active) {
      await Promise.all([
        recordRateFailure(adminDb, unameKey, 5, 15),
        recordRateFailure(adminDb, ipKey, 20, 15),
      ]);
      await writeAuditLog(adminDb, req, {
        eventType: 'COACH_LOGIN_FAIL',
        actorRole: 'anon',
        actorLabel: username,
      });
      return jsonRes(401, { error: '帳號或密碼錯誤' });
    }

    await clearRateLimit(adminDb, unameKey);

    let shadowPassword;
    try {
      shadowPassword = hmacDerive('COACH_AUTH_PEPPER', `coach:${coach.id}`);
    } catch {
      return jsonRes(500, { error: '認證胡椒環境變數未正確設定' });
    }

    const shadowEmail = `coach_${coach.id}@coach.internal`;
    let authUserId = coach.auth_user_id;

    if (!authUserId) {
      const { data: created, error: createErr } = await adminDb.auth.admin.createUser({
        email: shadowEmail,
        password: shadowPassword,
        email_confirm: true,
        app_metadata: { app_role: 'coach', coach_id: coach.id, role: coach.role },
      });
      if (createErr) {
        console.error('[auth-coach] createUser error:', createErr.message);
        return jsonRes(500, { error: '認證系統初始化失敗' });
      }
      authUserId = created.user.id;
      await adminDb.from('coach_accounts').update({ auth_user_id: authUserId }).eq('id', coach.id);
    }

    // 平常登入直接 signInWithPassword，不每次寫入 auth.users；
    // 僅在簽入失敗時才做一次 updateUserById 懶修復並重試。
    const authClient = getAnonAuthClient();
    let { data: signData, error: signErr } = await authClient.auth.signInWithPassword({
      email: shadowEmail,
      password: shadowPassword,
    });
    if ((signErr || !signData?.session) && authUserId) {
      const { error: repairErr } = await adminDb.auth.admin.updateUserById(authUserId, {
        password: shadowPassword,
        app_metadata: { app_role: 'coach', coach_id: coach.id, role: coach.role },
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
      console.error('[auth-coach] signInWithPassword failed:', signErr?.message || 'no_session');
      return jsonRes(500, { error: '無法核發工作階段，請稍後再試' });
    }

    await adminDb
      .from('coach_accounts')
      .update({ last_login_at: new Date().toISOString() })
      .eq('id', coach.id);

    await writeAuditLog(adminDb, req, {
      eventType: 'COACH_LOGIN_OK',
      actorUserId: authUserId,
      actorRole: coach.role,
      actorLabel: coach.username,
    });

    return jsonRes(200, {
      access_token: signData.session.access_token,
      refresh_token: signData.session.refresh_token,
      profile: {
        id: coach.id,
        username: coach.username,
        display_name: coach.display_name,
        role: coach.role,
        allowed_group_ids: coach.allowed_group_ids,
        permissions: coach.permissions,
        must_change_password: coach.must_change_password,
      },
    });
  }

  // 分支 B：教練自行變更密碼
  if (body.action === 'change_password') {
    const caller = await verifyCaller(req);
    if (!caller.ok || caller.kind !== 'staff') {
      return jsonRes(caller.status || 401, { error: '請先以教練身分登入' });
    }

    const parsed = changePwdSchema.safeParse(body);
    if (!parsed.success) {
      return jsonRes(400, { error: parsed.error.issues[0]?.message || '密碼格式不符' });
    }

    const { currentPassword, newPassword } = parsed.data;
    if (!isStrongCoachPassword(newPassword, caller.coach.username)) {
      return jsonRes(400, {
        error: '新密碼須至少 10 碼且包含英文與數字，不可與帳號或預設密碼相同',
      });
    }

    const { data: currentRow } = await adminDb
      .from('coach_accounts')
      .select('id, password_hash')
      .eq('id', caller.coach.id)
      .maybeSingle();
    const curOk =
      Boolean(currentRow?.password_hash) &&
      (await bcrypt.compare(currentPassword, currentRow.password_hash).catch(() => false));
    if (!curOk) return jsonRes(401, { error: '目前密碼不正確' });

    const newHash = await bcrypt.hash(newPassword, 12);

    await adminDb
      .from('coach_accounts')
      .update({
        password_hash: newHash,
        must_change_password: false,
        updated_at: new Date().toISOString(),
      })
      .eq('id', caller.coach.id);

    await writeAuditLog(adminDb, req, {
      eventType: 'COACH_PASSWORD_CHANGED',
      actorUserId: caller.userId,
      actorRole: caller.coach.role,
      actorLabel: caller.coach.username,
    });

    return jsonRes(200, { ok: true });
  }

  return jsonRes(400, { error: '不支援的操作類型' });
}
