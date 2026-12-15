// 人員角色：內建（分組教練、運動防護員）＋ 總管自訂角色

export const PERM_LABELS = [
  { key: 'can_edit_athletes', label: '編輯選手資料' },
  { key: 'can_edit_plans', label: '編排課表／測驗' },
  { key: 'can_manage_consent', label: '登錄家長同意書' },
  { key: 'can_edit_config', label: '修改系統設定' },
  { key: 'can_export_data', label: '匯出個人資料 JSON' },
];

export const BASE_LEVELS = [
  { id: 'coach', label: '同教練', hint: '可新增、修改訓練資料' },
  { id: 'physio', label: '同防護員', hint: '訓練資料唯讀；痛點紀錄可看可改' },
];

const BUILTIN = {
  coach: '分組教練',
  physio: '運動防護員',
  super_admin: '總管',
};

/** 下拉選單的選項值：內建角色為 builtin:coach，自訂角色為 tpl:<id> */
export function roleOptions(templates = []) {
  return [
    { value: 'builtin:coach', label: `${BUILTIN.coach}（內建）` },
    { value: 'builtin:physio', label: `${BUILTIN.physio}（內建）` },
    ...(templates || []).map((tpl) => ({
      value: `tpl:${tpl.id}`,
      label: `${tpl.name}（${baseLevelLabel(tpl.base_role)}）`,
    })),
  ];
}

export function baseLevelLabel(baseRole) {
  return BASE_LEVELS.find((l) => l.id === baseRole)?.label || '同教練';
}

/** 選項值 → 送給後端的欄位 */
export function parseRoleChoice(value) {
  if (typeof value === 'string' && value.startsWith('tpl:')) {
    return { role_template_id: value.slice(4) };
  }
  const role = value === 'builtin:physio' ? 'physio' : 'coach';
  return { role, role_template_id: null };
}

/** 帳號目前的選項值 */
export function roleChoiceOf(coach, templates = []) {
  if (coach?.role_template_id && (templates || []).some((t) => t.id === coach.role_template_id)) {
    return `tpl:${coach.role_template_id}`;
  }
  return coach?.role === 'physio' ? 'builtin:physio' : 'builtin:coach';
}

/** 帳號的角色名稱（列表徽章用） */
export function roleNameOf(coach, templates = []) {
  if (coach?.role === 'super_admin') return BUILTIN.super_admin;
  const tpl = (templates || []).find((t) => t.id === coach?.role_template_id);
  if (tpl) return tpl.name;
  return BUILTIN[coach?.role] || coach?.role || '—';
}

export function countAccountsUsing(templateId, coaches = []) {
  return (coaches || []).filter((c) => c.role_template_id === templateId).length;
}
