import { formatTaipeiDateTime } from '../../../utils/taipeiDate';

// 資安稽核日誌的顯示邏輯：事件中文名稱、操作者與對象（選手顯示姓名）

export const AUDIT_EVENT_LABELS = {
  ATHLETE_LOGIN_OK: '選手登入',
  ATHLETE_LOGIN_FAIL: '選手登入失敗（PIN 錯誤）',
  ATHLETE_PIN_INITIALIZED: '選手首次設定 PIN',
  ATHLETE_PIN_RESET: '重設選手 PIN',
  ATHLETE_CLAIM_CODE_ISSUED: '設定選手開通碼',
  ATHLETE_CLAIM_FAIL: '開通碼輸入錯誤',
  ATHLETE_SECRET_SAVED: '儲存手錶同步金鑰',
  ATHLETE_SECRET_REVOKED: '移除手錶同步金鑰',
  ATHLETE_WEARABLE_SYNC_TOGGLED: '切換手錶同步',
  WEARABLE_SYNC_OK: '手錶資料同步',
  ATHLETE_DATA_EXPORTED: '匯出選手個資',
  ATHLETE_ANONYMIZED: '選手資料去識別化',
  ATHLETE_HARD_DELETED: '永久刪除選手資料',
  COACH_LOGIN_OK: '教練／防護員登入',
  COACH_LOGIN_FAIL: '教練／防護員登入失敗',
  COACH_CREATED: '建立教練／防護員帳號',
  COACH_PASSWORD_CHANGED: '修改自己的密碼',
  COACH_PWD_RESET: '重設教練／防護員密碼',
  COACH_UNLOCKED: '解除帳號鎖定',
  COACH_UPDATED: '修改人員角色或權限',
  COACH_DISABLED: '停用人員帳號',
  ROLE_CREATED: '新增自訂角色',
  ROLE_UPDATED: '修改自訂角色',
  ROLE_DELETED: '刪除自訂角色',
};

export const AUDIT_ROLE_LABELS = {
  super_admin: '總管',
  coach: '教練',
  physio: '防護員',
  athlete: '選手',
  anon: '未登入',
  system: '系統',
};

const ATHLETE_LABEL_RE = /^athlete:([0-9a-f-]{36})$/i;

export function eventLabelOf(eventType) {
  return AUDIT_EVENT_LABELS[eventType] || eventType || '—';
}

export function roleLabelOf(role) {
  return AUDIT_ROLE_LABELS[role] || role || '—';
}

/** 建立選手查詢表：id → { name, grade, groupName } */
export function buildAthleteIndex(athletes = [], trainingGroups = []) {
  const groupName = new Map((trainingGroups || []).map((g) => [g.id, g.short_name || g.name]));
  const index = new Map();
  for (const a of athletes || []) {
    if (!a?.id) continue;
    index.set(a.id, {
      name: a.name || '（未命名）',
      grade: a.grade || '',
      groupName: groupName.get(a.groupId || 'distance') || '',
    });
  }
  return index;
}

/** 選手顯示文字：姓名（年級・組別）；找不到時說明可能已移除或去識別化 */
export function athleteText(athleteId, athleteIndex) {
  if (!athleteId) return '';
  const a = athleteIndex?.get(athleteId);
  if (!a) return `已移除或去識別化的選手（${String(athleteId).slice(0, 8)}）`;
  const extra = [a.grade, a.groupName].filter(Boolean).join('・');
  return extra ? `${a.name}（${extra}）` : a.name;
}

function actorAthleteId(log) {
  const m = ATHLETE_LABEL_RE.exec(String(log?.actor_label || ''));
  if (m) return m[1];
  return log?.actor_role === 'athlete' ? log?.target_athlete_id || null : null;
}

/** 操作者：角色＋是誰 */
export function actorText(log, athleteIndex, staffByUsername = new Map()) {
  const role = log?.actor_role;
  const label = log?.actor_label || '';
  if (role === 'athlete') {
    return `選手｜${athleteText(actorAthleteId(log), athleteIndex) || '未知選手'}`;
  }
  if (role === 'anon') {
    if (log?.event_type === 'ATHLETE_LOGIN_FAIL') return '未登入（嘗試以選手身分登入）';
    return label ? `未登入｜嘗試帳號 ${label}` : '未登入';
  }
  const staff = staffByUsername.get(label);
  const who = staff?.display_name && staff.display_name !== label ? `${label}（${staff.display_name}）` : label;
  return who ? `${roleLabelOf(role)}｜${who}` : roleLabelOf(role);
}

/** 對象：被操作的選手或帳號；選手自己的操作顯示「本人」 */
export function targetText(log, athleteIndex) {
  const targetId = log?.target_athlete_id;
  if (targetId) {
    if (log?.actor_role === 'athlete' && actorAthleteId(log) === targetId) return '本人';
    return athleteText(targetId, athleteIndex);
  }
  const username = log?.detail?.targetUsername;
  if (username) return `帳號 ${username}`;
  if (String(log?.event_type || '').startsWith('ROLE_') && log?.detail?.name) return `角色 ${log.detail.name}`;
  return '—';
}

export function describeAuditRow(log, athleteIndex, staffByUsername) {
  return {
    id: log?.id,
    timeText: formatTaipeiDateTime(log?.occurred_at),
    eventLabel: eventLabelOf(log?.event_type),
    eventCode: log?.event_type || '',
    actor: actorText(log, athleteIndex, staffByUsername),
    target: targetText(log, athleteIndex),
    ipHash: log?.source_ip_hash || '-',
  };
}
