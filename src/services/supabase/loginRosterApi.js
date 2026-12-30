/** 登入頁的選手名單（姓名已遮蔽） */
import { fetchAthletes } from './athletesApi';
import { isSchemaMissingError, maskDisplayName, supabase } from './core';

export async function fetchLoginRoster() {
  if (!supabase) return { roster: [], isMaskedRpc: false };
  const { data, error } = await supabase.rpc('get_login_roster');
  if (!error && Array.isArray(data)) {
    return {
      isMaskedRpc: true,
      roster: data.map((r) => ({
        id: r.id,
        name: r.masked_name || '選手',
        maskedName: r.masked_name || '選手',
        groupId: r.group_id || 'distance',
        hasPin: Boolean(r.has_pin),
        hasConsent: Boolean(r.has_consent),
      })),
    };
  }

  // Cutover Step 1 SQL 尚未執行前之安全脫敏降級（仍強制遮罩姓名且不拉取日誌／生理數據）
  if (error && isSchemaMissingError(error)) {
    const light = await fetchAthletes({ lightweightOnly: true }).catch(() => []);
    return {
      isMaskedRpc: false,
      roster: light.map((a) => ({
        id: a.id,
        name: maskDisplayName(a.name),
        maskedName: maskDisplayName(a.name),
        groupId: a.groupId || 'distance',
        grade: a.grade || '',
        hasPin: Boolean(a.hasPin),
        hasConsent: false,
      })),
    };
  }
  return { roster: [], isMaskedRpc: false };
}
