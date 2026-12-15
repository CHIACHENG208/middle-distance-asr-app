import { z } from 'zod';
import { jsonRes, writeAuditLog } from './verifyCaller.mjs';

// 自訂人員角色（名稱 + 資料層級 + 功能權限）。只由 manage-coaches 在總管驗證後呼叫。

export const PERMISSION_KEYS = [
  'can_edit_athletes',
  'can_edit_plans',
  'can_manage_consent',
  'can_edit_config',
  'can_export_data',
];

export const permissionsSchema = z
  .object(Object.fromEntries(PERMISSION_KEYS.map((k) => [k, z.boolean()])))
  .partial();

/** 各資料層級的預設功能權限 */
export function defaultPermsFor(baseRole) {
  const coach = baseRole !== 'physio';
  return {
    can_edit_athletes: coach,
    can_edit_plans: coach,
    can_manage_consent: false,
    can_edit_config: false,
    can_export_data: false,
  };
}

/** 角色的完整權限：層級預設 + 角色勾選 */
export function templatePerms(template) {
  const picked = Object.fromEntries(
    Object.entries(template?.permissions || {}).filter(
      ([k, v]) => PERMISSION_KEYS.includes(k) && typeof v === 'boolean'
    )
  );
  return { ...defaultPermsFor(template?.base_role), ...picked };
}

export async function loadTemplate(adminDb, id) {
  const { data } = await adminDb
    .from('staff_role_templates')
    .select('id, name, base_role, permissions')
    .eq('id', id)
    .maybeSingle();
  return data || null;
}

export async function listTemplates(adminDb) {
  const { data, error } = await adminDb
    .from('staff_role_templates')
    .select('id, name, base_role, permissions, created_at, updated_at')
    .order('created_at', { ascending: true });
  return error ? [] : data || [];
}

const nameSchema = z.string().trim().min(1, '請輸入角色名稱').max(20, '角色名稱最多 20 個字');
const createRoleSchema = z.object({
  action: z.literal('create_role'),
  name: nameSchema,
  base_role: z.enum(['coach', 'physio']),
  permissions: permissionsSchema.optional(),
});
const updateRoleSchema = z.object({
  action: z.literal('update_role'),
  roleId: z.string().uuid(),
  name: nameSchema.optional(),
  base_role: z.enum(['coach', 'physio']).optional(),
  permissions: permissionsSchema.optional(),
});
const deleteRoleSchema = z.object({ action: z.literal('delete_role'), roleId: z.string().uuid() });

export const ROLE_ACTIONS = ['create_role', 'update_role', 'delete_role'];

/** 把角色的層級與權限套用到所有使用此角色的帳號（總管帳號不受影響） */
async function syncAccounts(adminDb, template) {
  await adminDb
    .from('coach_accounts')
    .update({
      role: template.base_role,
      permissions: templatePerms(template),
      updated_at: new Date().toISOString(),
    })
    .eq('role_template_id', template.id)
    .neq('role', 'super_admin');
}

export async function handleRoleAction(body, { adminDb, event, caller, actor }) {
  const audit = (eventType, detail) =>
    writeAuditLog(adminDb, event, {
      eventType,
      actorUserId: caller.userId,
      actorRole: actor.role,
      actorLabel: actor.username,
      detail,
    });

  if (body.action === 'create_role') {
    const parsed = createRoleSchema.safeParse(body);
    if (!parsed.success) return jsonRes(400, { error: parsed.error.issues[0]?.message || '角色資料格式錯誤' });
    const { name, base_role, permissions } = parsed.data;
    const { data, error } = await adminDb
      .from('staff_role_templates')
      .insert({ name, base_role, permissions: { ...defaultPermsFor(base_role), ...(permissions || {}) } })
      .select('id, name, base_role, permissions')
      .single();
    if (error) {
      const dup = String(error.code || '') === '23505';
      return jsonRes(dup ? 409 : 500, { error: dup ? '已經有同名的角色' : '新增角色失敗' });
    }
    await audit('ROLE_CREATED', { roleId: data.id, name: data.name, base_role: data.base_role });
    return jsonRes(200, { role: data });
  }

  if (body.action === 'update_role') {
    const parsed = updateRoleSchema.safeParse(body);
    if (!parsed.success) return jsonRes(400, { error: parsed.error.issues[0]?.message || '角色資料格式錯誤' });
    const current = await loadTemplate(adminDb, parsed.data.roleId);
    if (!current) return jsonRes(404, { error: '找不到這個角色' });
    const patch = { updated_at: new Date().toISOString() };
    if (parsed.data.name !== undefined) patch.name = parsed.data.name;
    if (parsed.data.base_role !== undefined) patch.base_role = parsed.data.base_role;
    if (parsed.data.permissions !== undefined) {
      patch.permissions = { ...(current.permissions || {}), ...parsed.data.permissions };
    }
    const { data, error } = await adminDb
      .from('staff_role_templates')
      .update(patch)
      .eq('id', current.id)
      .select('id, name, base_role, permissions')
      .single();
    if (error) {
      const dup = String(error.code || '') === '23505';
      return jsonRes(dup ? 409 : 500, { error: dup ? '已經有同名的角色' : '更新角色失敗' });
    }
    await syncAccounts(adminDb, data);
    await audit('ROLE_UPDATED', { roleId: data.id, name: data.name, patch });
    return jsonRes(200, { role: data });
  }

  if (body.action === 'delete_role') {
    const parsed = deleteRoleSchema.safeParse(body);
    if (!parsed.success) return jsonRes(400, { error: '參數錯誤' });
    const current = await loadTemplate(adminDb, parsed.data.roleId);
    if (!current) return jsonRes(404, { error: '找不到這個角色' });
    // 使用中的帳號會保留目前的層級與權限，只是不再屬於這個角色（資料表設定 ON DELETE SET NULL）
    const { error } = await adminDb.from('staff_role_templates').delete().eq('id', current.id);
    if (error) return jsonRes(500, { error: '刪除角色失敗' });
    await audit('ROLE_DELETED', { roleId: current.id, name: current.name });
    return jsonRes(200, { ok: true });
  }

  return jsonRes(400, { error: '不支援的角色操作' });
}
