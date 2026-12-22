import {
  callProtectedApi,
  isFunctionsEndpointUnavailable,
  isLocalDevHost,
  isSchemaMissingError,
  isSupabaseConfigured,
  isUuid,
  savePrecutoverToken,
  supabase,
} from './core';

export async function verifyCoachLogin(username, password) {
  const u = String(username || '').trim();
  const p = String(password || '');
  if (!u || !p) return { ok: false, error: '請輸入帳號與密碼' };

  const tryLegacyOrLocalDev = async () => {
    if (supabase) {
      const { data: rpcOk, error } = await supabase.rpc('verify_coach_login', {
        p_user: u,
        p_pass: p,
      });
      if (!error) {
        return {
          ok: Boolean(rpcOk),
          source: 'legacy_rpc_pre_cutover',
          cutoverPending: true,
          error: rpcOk ? null : '帳號或密碼錯誤',
        };
      }
    }
    if (import.meta.env.DEV && isLocalDevHost() && u.toLowerCase() === 'mdjh' && p === 'mdjh') {
      return {
        ok: true,
        source: 'local_dev_preview',
        cutoverPending: true,
      };
    }
    return null;
  };

  try {
    const res = await fetch('/api/auth-coach', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'login', username: u, password: p }),
    });
    const isJson = String(res.headers?.get?.('content-type') || '').includes('application/json');
    const data = isJson ? await res.json().catch(() => ({})) : {};

    if (res.ok && isJson && data?.access_token && data?.refresh_token) {
      if (supabase) {
        await supabase.auth.setSession({
          access_token: data.access_token,
          refresh_token: data.refresh_token,
        });
      }
      return {
        ok: true,
        source: 'v4_jwt',
        profile: data.profile || null,
      };
    }

    if (res.ok && isJson && data?.precutover_token) {
      savePrecutoverToken(data.precutover_token);
      return {
        ok: true,
        source: 'v4_precutover_hmac',
        cutoverPending: Boolean(data.cutoverPending),
        profile: data.profile || null,
      };
    }

    if (isFunctionsEndpointUnavailable(res, data)) {
      const fallback = await tryLegacyOrLocalDev();
      if (fallback) return fallback;
    }

    return {
      ok: false,
      status: res.status,
      error: data?.error || '帳號或密碼錯誤',
    };
  } catch {
    if (import.meta.env.DEV && isLocalDevHost()) {
      const fallback = await tryLegacyOrLocalDev();
      if (fallback) return fallback;
    }
    return {
      ok: false,
      source: 'network_unavailable',
      error: '無法連線後端認證服務，請確認網路連線',
    };
  }
}

export async function updateCoachPassword(oldPass, newPass) {
  const res = await callProtectedApi('/api/auth-coach', {
    action: 'change_password',
    currentPassword: String(oldPass || ''),
    newPassword: String(newPass || ''),
  });

  if (res.ok && res.data?.ok) return true;

  if (
    (res.status === 404 || (res.status === 503 && res.data?.code === 'V4_CUTOVER_PENDING')) &&
    supabase
  ) {
    const { data, error } = await supabase.rpc('update_coach_password', {
      p_old_pass: String(oldPass || ''),
      p_new_pass: String(newPass || ''),
    });
    if (error) throw error;
    return Boolean(data);
  }

  throw new Error(res.data?.error || '更新密碼失敗');
}

export async function fetchMyCoachProfileDetailed() {
  if (!supabase) return { profile: null, error: new Error('Supabase not configured') };
  try {
    const { data, error } = await supabase.rpc('get_my_coach_profile');
    if (error) return { profile: null, error };
    const profile = Array.isArray(data) ? data[0] || null : data || null;
    return { profile, error: null };
  } catch (err) {
    return { profile: null, error: err };
  }
}

export async function fetchMyCoachProfile() {
  const { profile } = await fetchMyCoachProfileDetailed();
  return profile;
}

export async function fetchTeamBests() {
  if (!isSupabaseConfigured || !supabase) return null;
  const { data, error } = await supabase.rpc('get_team_bests');
  if (error) {
    if (isSchemaMissingError(error)) return null;
    throw error;
  }
  if (!Array.isArray(data)) return [];
  return data.map((r) => ({
    athleteKey: r.athlete_key,
    maskedName: r.masked_name || '選手',
    groupId: r.group_id || '',
    sex: r.sex || '',
    grade: r.grade || '',
    event: r.event || '',
    mark: r.mark || '',
    markDate: r.mark_date || '',
    isMe: Boolean(r.is_me),
  }));
}

export async function fetchAthleteConsents(athleteId) {
  if (!supabase || !isUuid(athleteId)) return [];
  const { data, error } = await supabase
    .from('consent_logs')
    .select('*')
    .eq('athlete_id', athleteId)
    .order('consented_at', { ascending: false });
  if (error) {
    if (isSchemaMissingError(error)) return [];
    throw error;
  }
  return data || [];
}

export async function fetchActiveConsentMap() {
  if (!supabase) return { schemaReady: false, map: {} };
  const { data, error } = await supabase
    .from('consent_logs')
    .select('id, athlete_id, policy_version, allow_wearable_sync, post_graduation_action')
    .is('revoked_at', null)
    .order('consented_at', { ascending: true });
  if (error) {
    if (isSchemaMissingError(error)) return { schemaReady: false, map: {} };
    return { schemaReady: true, map: {} };
  }
  const map = {};
  for (const row of data || []) {
    map[row.athlete_id] = row;
  }
  return { schemaReady: true, map };
}

export async function insertAthleteConsent(payload) {
  if (!supabase) throw new Error('尚未連線 Supabase');
  const { data, error } = await supabase
    .from('consent_logs')
    .insert(payload)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function revokeAthleteConsent(consentId) {
  if (!supabase || !isUuid(consentId)) return;
  const { error } = await supabase
    .from('consent_logs')
    .update({ revoked_at: new Date().toISOString() })
    .eq('id', consentId);
  if (error) throw error;
}
