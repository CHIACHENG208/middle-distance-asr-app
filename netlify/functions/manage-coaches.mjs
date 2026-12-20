import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { clearRateLimit, jsonRes, verifyCaller, writeAuditLog } from './_lib/verifyCaller.mjs';
import {
  ROLE_ACTIONS,
  defaultPermsFor,
  handleRoleAction,
  listTemplates,
  loadTemplate,
  permissionsSchema,
  templatePerms,
} from './_lib/roleTemplates.mjs';

const createSchema = z.object({
  action: z.literal('create'),
  username: z
    .string()
    .trim()
    .min(2)
    .max(32)
    .regex(/^[a-zA-Z0-9_.-]+$/, '帳號僅限英數字、底線與連字號'),
  display_name: z.string().trim().min(1).max(40),
  role: z.enum(['coach', 'physio']),
  role_template_id: z.string().uuid().nullable().optional(),
  allowed_group_ids: z.array(z.string().trim().min(1)).nullable().optional(),
  permissions: permissionsSchema.optional(),
});

const updateSchema = z.object({
  action: z.literal('update'),
  coachId: z.string().uuid(),
  display_name: z.string().trim().min(1).max(40).optional(),
  role: z.enum(['super_admin', 'coach', 'physio']).optional(),
  role_template_id: z.string().uuid().nullable().optional(),
  allowed_group_ids: z.array(z.string().trim().min(1)).nullable().optional(),
  permissions: permissionsSchema.optional(),
  is_active: z.boolean().optional(),
});

const idOnlySchema = z.object({
  action: z.enum(['reset_password', 'unlock']),
  coachId: z.string().uuid(),
});

function generateInitialPassword(length = 10) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  const bytes = crypto.randomBytes(length);
  let out = '';
  for (let i = 0; i < length; i += 1) {
    out += chars[bytes[i] % chars.length];
  }
  // 確保必含至少 1 個字母與 1 個數字
  if (!/\d/.test(out)) out = `${out.slice(0, -1)}7`;
  if (!/[a-zA-Z]/.test(out)) out = `M${out.slice(1)}`;
  return out;
}

export default async function handler(req) {
  if (req.method !== 'POST') return jsonRes(405, { error: 'Method Not Allowed' });

  const caller = await verifyCaller(req);
  if (!caller.ok) return jsonRes(caller.status || 401, { error: caller.error });
  if (caller.kind !== 'staff' || caller.coach.role !== 'super_admin') {
    return jsonRes(403, { error: '僅限 mdjh 總管帳號執行人員與權限管理' });
  }

  let body;
  try {
    body = await req.json();
  } catch {
    return jsonRes(400, { error: '無效的 JSON 請求' });
  }

  const { adminDb, coach: actor } = caller;

  // 1. 列出全體教練與防護員帳號（排除 password_hash）
  if (body.action === 'list') {
    const baseCols =
      'id, username, display_name, role, allowed_group_ids, permissions, is_active, must_change_password, last_login_at, created_at, updated_at';
    const fetchCoaches = async () => {
      const withRole = await adminDb
        .from('coach_accounts')
        .select(`${baseCols}, role_template_id`)
        .order('created_at', { ascending: true });
      // 尚未執行 migration_v4_08 時沒有 role_template_id 欄位，改用舊欄位
      if (withRole.error && String(withRole.error.code) === '42703') {
        return adminDb.from('coach_accounts').select(baseCols).order('created_at', { ascending: true });
      }
      return withRole;
    };
    const [{ data: coaches, error }, { data: audits }, roleTemplates] = await Promise.all([
      fetchCoaches(),
      adminDb
        .from('security_audit_logs')
        .select(
          'id, occurred_at, event_type, actor_role, actor_label, target_athlete_id, source_ip_hash, detail'
        )
        .order('occurred_at', { ascending: false })
        .limit(100),
      listTemplates(adminDb),
    ]);
    if (error) return jsonRes(500, { error: '讀取人員清單失敗' });
    return jsonRes(200, { coaches: coaches || [], auditLogs: audits || [], roleTemplates });
  }

  // 2. 新增教練／防護員帳號
  if (body.action === 'create') {
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) {
      return jsonRes(400, { error: parsed.error.issues[0]?.message || '輸入欄位格式錯誤' });
    }
    const { username, display_name, allowed_group_ids, permissions, role_template_id } = parsed.data;
    let { role } = parsed.data;
    let basePerms = defaultPermsFor(role);
    if (role_template_id) {
      const template = await loadTemplate(adminDb, role_template_id);
      if (!template) return jsonRes(400, { error: '找不到指定的角色' });
      role = template.base_role;
      basePerms = templatePerms(template);
    }
    const tempPassword = generateInitialPassword(10);

    const pwdHash = await bcrypt.hash(tempPassword, 12);

    const { data: created, error: insErr } = await adminDb
      .from('coach_accounts')
      .insert({
        username: username.toLowerCase(),
        display_name,
        password_hash: pwdHash,
        role,
        allowed_group_ids:
          Array.isArray(allowed_group_ids) && allowed_group_ids.length > 0
            ? allowed_group_ids
            : null,
        permissions: { ...basePerms, ...(permissions || {}) },
        ...(role_template_id ? { role_template_id } : {}),
        is_active: true,
        must_change_password: true,
        created_by: actor.id,
      })
      .select('id, username, display_name, role, allowed_group_ids, permissions, is_active')
      .single();

    if (insErr) {
      const isDup = String(insErr.code || '') === '23505';
      return jsonRes(isDup ? 409 : 500, {
        error: isDup ? '此帳號名稱已存在，請改用其他代號' : '建立帳號失敗',
      });
    }

    await writeAuditLog(adminDb, req, {
      eventType: 'COACH_CREATED',
      actorUserId: caller.userId,
      actorRole: actor.role,
      actorLabel: actor.username,
      detail: { targetCoachId: created.id, targetUsername: created.username, role: created.role },
    });

    return jsonRes(200, { coach: created, initialPassword: tempPassword });
  }

  // 3. 更新教練權限／組別／停用（禁止將 mdjh 降權或停用）
  if (body.action === 'update') {
    const parsed = updateSchema.safeParse(body);
    if (!parsed.success) return jsonRes(400, { error: '更新參數格式不符' });

    const { data: target } = await adminDb
      .from('coach_accounts')
      .select('id, username, role, auth_user_id, permissions, is_active')
      .eq('id', parsed.data.coachId)
      .maybeSingle();
    if (!target) return jsonRes(404, { error: '找不到指定帳號' });

    const isMdjhRoot = target.username.toLowerCase() === 'mdjh' || target.role === 'super_admin';
    if (isMdjhRoot) {
      if (parsed.data.is_active === false || (parsed.data.role && parsed.data.role !== 'super_admin')) {
        return jsonRes(400, { error: '系統保護：禁止將 mdjh 總管帳號停用或降權' });
      }
    }

    const patch = { updated_at: new Date().toISOString() };
    if (parsed.data.display_name !== undefined) patch.display_name = parsed.data.display_name;
    if (parsed.data.role !== undefined && !isMdjhRoot) patch.role = parsed.data.role;
    if (parsed.data.allowed_group_ids !== undefined && !isMdjhRoot) {
      patch.allowed_group_ids =
        Array.isArray(parsed.data.allowed_group_ids) && parsed.data.allowed_group_ids.length > 0
          ? parsed.data.allowed_group_ids
          : null;
    }
    if (parsed.data.permissions !== undefined && !isMdjhRoot) {
      patch.permissions = { ...(target.permissions || {}), ...parsed.data.permissions };
    }
    if (parsed.data.role_template_id !== undefined && !isMdjhRoot) {
      if (parsed.data.role_template_id) {
        const template = await loadTemplate(adminDb, parsed.data.role_template_id);
        if (!template) return jsonRes(400, { error: '找不到指定的角色' });
        // 改用自訂角色：層級與權限都跟著角色
        patch.role = template.base_role;
        patch.permissions = templatePerms(template);
        patch.role_template_id = template.id;
      } else {
        // 改回內建角色：保留目前權限，層級依傳入的 role
        patch.role_template_id = null;
        if (parsed.data.role) patch.permissions = defaultPermsFor(parsed.data.role);
      }
    }
    if (parsed.data.is_active !== undefined && !isMdjhRoot) {
      patch.is_active = parsed.data.is_active;
    }

    const { error: updErr } = await adminDb.from('coach_accounts').update(patch).eq('id', target.id);
    if (updErr) return jsonRes(500, { error: '更新帳號設定失敗' });

    // 若真的變更了教練角色，同步更新影子帳號的 app_metadata（平常登入不再寫入 auth.users）
    if (patch.role && patch.role !== target.role && target.auth_user_id) {
      await adminDb.auth.admin
        .updateUserById(target.auth_user_id, {
          app_metadata: { app_role: 'coach', coach_id: target.id, role: patch.role },
        })
        .catch((err) => console.error('[manage-coaches] sync role metadata failed:', err?.message));
    }

    // 若停用帳號，立即全域踢出所有既有連線
    if (patch.is_active === false && target.auth_user_id) {
      await adminDb.auth.admin.signOut(target.auth_user_id, 'global').catch(() => {});
    }

    await writeAuditLog(adminDb, req, {
      eventType: patch.is_active === false ? 'COACH_DISABLED' : 'COACH_UPDATED',
      actorUserId: caller.userId,
      actorRole: actor.role,
      actorLabel: actor.username,
      detail: { targetCoachId: target.id, targetUsername: target.username, patch },
    });

    return jsonRes(200, { ok: true });
  }

  // 4. 重設教練臨時密碼並踢出舊連線
  if (body.action === 'reset_password') {
    const parsed = idOnlySchema.safeParse(body);
    if (!parsed.success) return jsonRes(400, { error: '參數錯誤' });

    const { data: target } = await adminDb
      .from('coach_accounts')
      .select('id, username, auth_user_id')
      .eq('id', parsed.data.coachId)
      .maybeSingle();
    if (!target) return jsonRes(404, { error: '找不到指定帳號' });

    const tempPassword = generateInitialPassword(10);
    const pwdHash = await bcrypt.hash(tempPassword, 12);
    await adminDb
      .from('coach_accounts')
      .update({
        password_hash: pwdHash,
        must_change_password: true,
        updated_at: new Date().toISOString(),
      })
      .eq('id', target.id);

    await clearRateLimit(adminDb, `coach:${target.username.toLowerCase()}`);
    if (target.auth_user_id) {
      await adminDb.auth.admin.signOut(target.auth_user_id, 'global').catch(() => {});
    }

    await writeAuditLog(adminDb, req, {
      eventType: 'COACH_PWD_RESET',
      actorUserId: caller.userId,
      actorRole: actor.role,
      actorLabel: actor.username,
      detail: { targetCoachId: target.id, targetUsername: target.username },
    });

    return jsonRes(200, { ok: true, initialPassword: tempPassword });
  }

  // 5. 手動解除錯誤鎖定
  if (body.action === 'unlock') {
    const parsed = idOnlySchema.safeParse(body);
    if (!parsed.success) return jsonRes(400, { error: '參數錯誤' });

    const { data: target } = await adminDb
      .from('coach_accounts')
      .select('id, username')
      .eq('id', parsed.data.coachId)
      .maybeSingle();
    if (!target) return jsonRes(404, { error: '找不到指定帳號' });

    await clearRateLimit(adminDb, `coach:${target.username.toLowerCase()}`);
    await writeAuditLog(adminDb, req, {
      eventType: 'COACH_UNLOCKED',
      actorUserId: caller.userId,
      actorRole: actor.role,
      actorLabel: actor.username,
      detail: { targetCoachId: target.id, targetUsername: target.username },
    });
    return jsonRes(200, { ok: true });
  }

  // 6. 自訂角色：新增、修改、刪除
  if (ROLE_ACTIONS.includes(body.action)) {
    return handleRoleAction(body, { adminDb, event: req, caller, actor });
  }

  return jsonRes(400, { error: '不支援的管理操作' });
}
