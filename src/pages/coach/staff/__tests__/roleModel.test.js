import { describe, expect, it } from 'vitest';
import { parseRoleChoice, roleChoiceOf, roleNameOf, roleOptions, countAccountsUsing } from '../roleModel';
import { describeAuditRow } from '../auditLogModel';
import { defaultPermsFor, templatePerms } from '../../../../../netlify/functions/_lib/roleTemplates.mjs';

const TPL = { id: '9b2f6c1e-0000-4000-8000-000000000001', name: '助理教練', base_role: 'physio', permissions: { can_edit_plans: true } };

describe('自訂角色', () => {
  it('選單包含內建與自訂角色', () => {
    const opts = roleOptions([TPL]).map((o) => o.value);
    expect(opts).toEqual(['builtin:coach', 'builtin:physio', `tpl:${TPL.id}`]);
  });

  it('選項值與帳號欄位互轉', () => {
    expect(parseRoleChoice(`tpl:${TPL.id}`)).toEqual({ role_template_id: TPL.id });
    expect(parseRoleChoice('builtin:physio')).toEqual({ role: 'physio', role_template_id: null });
    expect(roleChoiceOf({ role: 'physio', role_template_id: TPL.id }, [TPL])).toBe(`tpl:${TPL.id}`);
    // 角色被刪除時退回內建層級
    expect(roleChoiceOf({ role: 'physio', role_template_id: TPL.id }, [])).toBe('builtin:physio');
  });

  it('列表顯示角色名稱', () => {
    expect(roleNameOf({ role: 'physio', role_template_id: TPL.id }, [TPL])).toBe('助理教練');
    expect(roleNameOf({ role: 'coach' }, [TPL])).toBe('分組教練');
    expect(roleNameOf({ role: 'super_admin' }, [])).toBe('總管');
    expect(countAccountsUsing(TPL.id, [{ role_template_id: TPL.id }, { role_template_id: null }])).toBe(1);
  });

  it('角色權限 = 層級預設 + 勾選；不認得的權限忽略', () => {
    expect(defaultPermsFor('physio').can_edit_athletes).toBe(false);
    const perms = templatePerms({ ...TPL, permissions: { can_edit_plans: true, hack: true } });
    expect(perms.can_edit_plans).toBe(true);
    expect(perms.can_edit_athletes).toBe(false);
    expect('hack' in perms).toBe(false);
  });

  it('稽核日誌顯示角色事件', () => {
    const row = describeAuditRow({ id: 1, event_type: 'ROLE_CREATED', actor_role: 'super_admin', actor_label: 'mdjh', detail: { name: '隊醫' } }, new Map(), new Map());
    expect(row.eventLabel).toBe('新增自訂角色');
    expect(row.target).toBe('角色 隊醫');
  });
});
