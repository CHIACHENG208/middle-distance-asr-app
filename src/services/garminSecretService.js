/**
 * Garmin / Intervals.icu API 金鑰加密存取與 Opt-in 控制服務 (v4.0)
 * 全面改經 POST /api/athlete-secrets 驗證呼叫者身分、家長同意授權並以 AES-256-GCM 加密寫入 athlete_secrets
 */
import { callProtectedApi, isUuid } from './supabaseClient';

export async function saveAthleteGarminKeySecure(athleteId, apiKey, intervalsAthleteId = '') {
  if (!isUuid(athleteId)) return { storedInVault: false };
  const cleanKey = String(apiKey || '').trim();
  const res = await callProtectedApi('/api/athlete-secrets', {
    action: 'save',
    athleteId,
    intervalsApiKey: cleanKey,
    intervalsAthleteId: String(intervalsAthleteId || '').trim() || undefined,
  });
  if (res.ok) {
    return {
      storedInVault: true,
      hasKey: true,
      wearableSyncEnabled: Boolean(res.data?.wearableSyncEnabled),
      intervalsAthleteId: res.data?.intervalsAthleteId || '',
    };
  }
  throw new Error(res.data?.error || '儲存加密穿戴裝置金鑰失敗');
}

export async function toggleAthleteWearableSyncSecure(athleteId, enabled) {
  if (!isUuid(athleteId)) throw new Error('無效的選手 ID');
  const res = await callProtectedApi('/api/athlete-secrets', {
    action: 'toggle_sync',
    athleteId,
    enabled: Boolean(enabled),
  });
  if (!res.ok) {
    throw new Error(res.data?.error || '切換穿戴同步狀態失敗');
  }
  return Boolean(res.data?.wearableSyncEnabled);
}

export async function clearAthleteGarminKeySecure(athleteId) {
  if (!isUuid(athleteId)) return { storedInVault: false };
  const res = await callProtectedApi('/api/athlete-secrets', {
    action: 'revoke',
    athleteId,
  });
  if (res.ok) return { storedInVault: true, hasKey: false, wearableSyncEnabled: false };
  throw new Error(res.data?.error || '撤銷穿戴裝置金鑰失敗');
}
