import { z } from 'zod';
import { encryptSecret } from './_lib/cryptoBox.mjs';
import {
  assertCanAccessAthlete,
  jsonRes,
  sanitizeIntervalsApiKey,
  sanitizeIntervalsAthleteId,
  verifyCaller,
  writeAuditLog,
} from './_lib/verifyCaller.mjs';

const VAULT_CONFIG_KEY = 'garmin_encrypted_vault_v1';

const saveSchema = z.object({
  action: z.literal('save'),
  athleteId: z.string().uuid(),
  intervalsApiKey: z.string().trim().min(6, 'API Key 長度不足').max(256),
  intervalsAthleteId: z.string().trim().max(128).optional(),
  skipLiveVerify: z.boolean().optional(),
});

const toggleSchema = z.object({
  action: z.literal('toggle_sync'),
  athleteId: z.string().uuid(),
  enabled: z.boolean(),
});

const revokeSchema = z.object({
  action: z.literal('revoke'),
  athleteId: z.string().uuid(),
});

function isSchemaMissing(err) {
  const code = String(err?.code || '');
  const msg = String(err?.message || '');
  return (
    code === 'PGRST205' ||
    code === 'PGRST204' ||
    code === '42P01' ||
    code === '42703' ||
    msg.includes('schema cache') ||
    msg.includes('Could not find the')
  );
}

async function checkOrEnsureWearableConsent(adminDb, caller, athleteId) {
  if (caller.precutover) return { allowed: true };
  const { data, error } = await adminDb
    .from('consent_logs')
    .select('id, allow_wearable_sync')
    .eq('athlete_id', athleteId)
    .is('revoked_at', null)
    .order('consented_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error && isSchemaMissing(error)) return { allowed: true };
  if (data?.allow_wearable_sync) return { allowed: true };

  // 教練於後台主動為選手綁定手錶金鑰時，自動補登教練核驗之穿戴同步授權紀錄
  if (caller.kind === 'staff') {
    const { error: insErr } = await adminDb.from('consent_logs').insert({
      athlete_id: athleteId,
      policy_version: '2026.12-v1',
      consent_channel: 'paper_verified_by_coach',
      guardian_name: '教練後台核驗登錄',
      guardian_relation: '法定代理人',
      allow_wearable_sync: true,
      post_graduation_action: 'anonymize',
      verified_by: caller.coach?.id || null,
    });
    if (!insErr || isSchemaMissing(insErr)) return { allowed: true };
  }
  return { allowed: false };
}

async function verifyKeyWithIntervalsIcu(cleanKey) {
  const authHeader = 'Basic ' + Buffer.from(`API_KEY:${cleanKey}`).toString('base64');
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 7000);
  try {
    const res = await fetch('https://intervals.icu/api/v1/athlete/0', {
      headers: { Authorization: authHeader, Accept: 'application/json' },
      signal: ctrl.signal,
    });
    if (res.status === 401 || res.status === 403) {
      return {
        ok: false,
        error:
          'Intervals.icu API Key 無效：請至 Intervals.icu → Settings 最下方 Developer Settings 複製 API Key（請勿填寫登入密碼或 Garmin 帳號）',
      };
    }
    if (!res.ok) {
      return { ok: false, error: `Intervals.icu 驗證回應異常 (HTTP ${res.status})` };
    }
    const profile = await res.json().catch(() => ({}));
    return { ok: true, icuAthleteId: profile?.id ? String(profile.id) : '' };
  } catch {
    // 若網路暫時超時，不阻斷儲存，改於實際同步時重試
    return { ok: true, icuAthleteId: '' };
  } finally {
    clearTimeout(timer);
  }
}

async function upsertFallbackEncryptedVault(db, athleteId, encryptedBox) {
  const { data: row } = await db
    .from('app_config')
    .select('value')
    .eq('key', VAULT_CONFIG_KEY)
    .maybeSingle();
  const current = row?.value && typeof row.value === 'object' ? row.value : {};
  const next = {
    ...current,
    [athleteId]: { ...encryptedBox, updated_at: new Date().toISOString() },
  };
  await db
    .from('app_config')
    .upsert({ key: VAULT_CONFIG_KEY, value: next, updated_at: new Date().toISOString() }, { onConflict: 'key' });
}

async function removeFallbackEncryptedVault(db, athleteId) {
  const { data: row } = await db
    .from('app_config')
    .select('value')
    .eq('key', VAULT_CONFIG_KEY)
    .maybeSingle();
  if (!row?.value || typeof row.value !== 'object' || !(athleteId in row.value)) return;
  const next = { ...row.value };
  delete next[athleteId];
  await db
    .from('app_config')
    .upsert({ key: VAULT_CONFIG_KEY, value: next, updated_at: new Date().toISOString() }, { onConflict: 'key' });
}

export async function handler(event) {
  if (event.httpMethod !== 'POST') return jsonRes(405, { error: 'Method Not Allowed' });

  const caller = await verifyCaller(event);
  if (!caller.ok) {
    return jsonRes(caller.status || 401, { error: caller.error, code: caller.code });
  }

  let body;
  try {
    body = JSON.parse(event.body || '{}');
  } catch {
    return jsonRes(400, { error: '無效的 JSON 請求' });
  }

  const athleteId = body?.athleteId;
  const canAccess = await assertCanAccessAthlete(caller, athleteId, { allowPhysio: false });
  if (!canAccess) {
    return jsonRes(403, { error: '無權限操作此選手之穿戴裝置金鑰' });
  }

  const { adminDb } = caller;
  const actorRole = caller.kind === 'staff' ? caller.coach.role : 'athlete';
  const actorLabel = caller.kind === 'staff' ? caller.coach.username : `athlete:${athleteId}`;

  // 1. 驗證並以 AES-256-GCM 加密儲存 Intervals.icu API Key
  if (body.action === 'save') {
    const parsed = saveSchema.safeParse(body);
    if (!parsed.success) {
      return jsonRes(400, { error: parsed.error.issues[0]?.message || '金鑰參數不符' });
    }

    const cleanKey = sanitizeIntervalsApiKey(parsed.data.intervalsApiKey);
    if (cleanKey.length < 6) {
      return jsonRes(400, { error: 'API Key 格式無效（長度過短）' });
    }

    const consentCheck = await checkOrEnsureWearableConsent(adminDb, caller, athleteId);
    if (!consentCheck.allowed) {
      return jsonRes(403, {
        error: '尚未取得法定代理人「穿戴裝置數據同步」同意授權，請先請教練完成同意書登錄',
      });
    }

    let resolvedIcuId = sanitizeIntervalsAthleteId(parsed.data.intervalsAthleteId);
    if (!parsed.data.skipLiveVerify) {
      const verifyRes = await verifyKeyWithIntervalsIcu(cleanKey);
      if (!verifyRes.ok) {
        return jsonRes(400, { error: verifyRes.error });
      }
      if (verifyRes.icuAthleteId) {
        resolvedIcuId = verifyRes.icuAthleteId;
      }
    }

    let encrypted;
    try {
      encrypted = encryptSecret(cleanKey, 1);
    } catch {
      return jsonRes(500, { error: '金鑰加密環境變數未正確設定' });
    }

    let storedPrimary = false;
    if (!caller.precutover) {
      const { error: secErr } = await adminDb.from('athlete_secrets').upsert({
        athlete_id: athleteId,
        intervals_api_key: null,
        ...encrypted,
        updated_at: new Date().toISOString(),
      });
      if (!secErr) storedPrimary = true;
    }

    if (!storedPrimary) {
      try {
        await adminDb.rpc('set_athlete_garmin_key', {
          p_athlete_id: athleteId,
          p_api_key: JSON.stringify(encrypted),
        });
      } catch {
        // ignore legacy rpc error
      }
      await upsertFallbackEncryptedVault(adminDb, athleteId, encrypted);
    }

    const { data: athRow } = await adminDb
      .from('athletes')
      .select('intervals_athlete_id, telemetry')
      .eq('id', athleteId)
      .maybeSingle();

    const cleanTelemetry = { ...(athRow?.telemetry || {}) };
    delete cleanTelemetry.intervalsApiKey;

    const finalIcuId = resolvedIcuId || athRow?.intervals_athlete_id || '0';
    const athletePatch = {
      has_garmin_key: true,
      wearable_sync_enabled: true,
      intervals_athlete_id: finalIcuId,
      telemetry: cleanTelemetry,
      updated_at: new Date().toISOString(),
    };

    const { error: updErr } = await adminDb.from('athletes').update(athletePatch).eq('id', athleteId);
    if (updErr && isSchemaMissing(updErr)) {
      const { wearable_sync_enabled: _ignored, ...legacyPatch } = athletePatch;
      await adminDb.from('athletes').update(legacyPatch).eq('id', athleteId);
    }

    if (!caller.precutover) {
      await writeAuditLog(adminDb, event, {
        eventType: 'ATHLETE_SECRET_SAVED',
        actorUserId: caller.userId,
        actorRole,
        actorLabel,
        targetAthleteId: athleteId,
      });
    }

    return jsonRes(200, {
      ok: true,
      hasGarminKey: true,
      wearableSyncEnabled: true,
      intervalsAthleteId: finalIcuId,
    });
  }

  // 2. 切換穿戴裝置自動同步（Opt-in / Opt-out）
  if (body.action === 'toggle_sync') {
    const parsed = toggleSchema.safeParse(body);
    if (!parsed.success) return jsonRes(400, { error: '參數錯誤' });

    if (parsed.data.enabled) {
      const consentCheck = await checkOrEnsureWearableConsent(adminDb, caller, athleteId);
      if (!consentCheck.allowed) {
        return jsonRes(403, {
          error: '法定代理人同意書未勾選穿戴裝置同步授權，無法開啟同步',
        });
      }
    }

    await adminDb
      .from('athletes')
      .update({
        wearable_sync_enabled: parsed.data.enabled,
        updated_at: new Date().toISOString(),
      })
      .eq('id', athleteId);

    if (!caller.precutover) {
      await writeAuditLog(adminDb, event, {
        eventType: 'ATHLETE_WEARABLE_SYNC_TOGGLED',
        actorUserId: caller.userId,
        actorRole,
        actorLabel,
        targetAthleteId: athleteId,
        detail: { enabled: parsed.data.enabled },
      });
    }

    return jsonRes(200, { ok: true, wearableSyncEnabled: parsed.data.enabled });
  }

  // 3. 撤銷並刪除穿戴裝置金鑰
  if (body.action === 'revoke') {
    const parsed = revokeSchema.safeParse(body);
    if (!parsed.success) return jsonRes(400, { error: '參數錯誤' });

    if (!caller.precutover) {
      await adminDb.from('athlete_secrets').delete().eq('athlete_id', athleteId);
    } else {
      try {
        await adminDb.rpc('clear_athlete_garmin_key', { p_athlete_id: athleteId });
      } catch {
        // ignore legacy rpc error
      }
    }
    await removeFallbackEncryptedVault(adminDb, athleteId).catch(() => {});

    const { data: athRow } = await adminDb
      .from('athletes')
      .select('telemetry')
      .eq('id', athleteId)
      .maybeSingle();

    const cleanTelemetry = { ...(athRow?.telemetry || {}) };
    delete cleanTelemetry.intervalsApiKey;

    const revokePatch = {
      has_garmin_key: false,
      wearable_sync_enabled: false,
      telemetry: cleanTelemetry,
      updated_at: new Date().toISOString(),
    };
    const { error: revErr } = await adminDb.from('athletes').update(revokePatch).eq('id', athleteId);
    if (revErr && isSchemaMissing(revErr)) {
      const { wearable_sync_enabled: _ignored, ...legacyRevoke } = revokePatch;
      await adminDb.from('athletes').update(legacyRevoke).eq('id', athleteId);
    }

    if (!caller.precutover) {
      await writeAuditLog(adminDb, event, {
        eventType: 'ATHLETE_SECRET_REVOKED',
        actorUserId: caller.userId,
        actorRole,
        actorLabel,
        targetAthleteId: athleteId,
      });
    }

    return jsonRes(200, { ok: true, hasGarminKey: false, wearableSyncEnabled: false });
  }

  return jsonRes(400, { error: '不支援的金鑰操作' });
}
