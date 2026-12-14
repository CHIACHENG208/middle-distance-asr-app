import { z } from 'zod';
import { encryptSecret } from './_lib/cryptoBox.mjs';
import {
  assertCanAccessAthlete,
  jsonRes,
  verifyCaller,
  writeAuditLog,
} from './_lib/verifyCaller.mjs';

const saveSchema = z.object({
  action: z.literal('save'),
  athleteId: z.string().uuid(),
  intervalsApiKey: z.string().trim().min(8, 'API Key 長度不足').max(256),
  intervalsAthleteId: z.string().trim().max(64).optional(),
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

async function hasWearableConsent(adminDb, athleteId) {
  const { data } = await adminDb
    .from('consent_logs')
    .select('id, allow_wearable_sync')
    .eq('athlete_id', athleteId)
    .is('revoked_at', null)
    .order('consented_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  return Boolean(data?.allow_wearable_sync);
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

  // 1. 加密儲存 Intervals.icu API Key（強制檢查家長同意書 allow_wearable_sync）
  if (body.action === 'save') {
    const parsed = saveSchema.safeParse(body);
    if (!parsed.success) {
      return jsonRes(400, { error: parsed.error.issues[0]?.message || '金鑰參數不符' });
    }

    const consentAllowed = await hasWearableConsent(adminDb, athleteId);
    if (!consentAllowed) {
      return jsonRes(403, {
        error: '尚未取得法定代理人「穿戴裝置數據同步」同意授權，請先完成同意書登錄',
      });
    }

    let encrypted;
    try {
      encrypted = encryptSecret(parsed.data.intervalsApiKey, 1);
    } catch {
      return jsonRes(500, { error: '金鑰加密環境變數未正確設定' });
    }

    const { error: secErr } = await adminDb.from('athlete_secrets').upsert({
      athlete_id: athleteId,
      intervals_api_key: null,
      ...encrypted,
      updated_at: new Date().toISOString(),
    });
    if (secErr) return jsonRes(500, { error: '儲存加密金鑰失敗' });

    const { data: athRow } = await adminDb
      .from('athletes')
      .select('intervals_athlete_id, telemetry')
      .eq('id', athleteId)
      .maybeSingle();

    const cleanTelemetry = { ...(athRow?.telemetry || {}) };
    delete cleanTelemetry.intervalsApiKey;

    const athletePatch = {
      has_garmin_key: true,
      wearable_sync_enabled: true,
      telemetry: cleanTelemetry,
      updated_at: new Date().toISOString(),
    };
    if (parsed.data.intervalsAthleteId !== undefined) {
      athletePatch.intervals_athlete_id = parsed.data.intervalsAthleteId || null;
    }

    await adminDb.from('athletes').update(athletePatch).eq('id', athleteId);

    await writeAuditLog(adminDb, event, {
      eventType: 'ATHLETE_SECRET_SAVED',
      actorUserId: caller.userId,
      actorRole,
      actorLabel,
      targetAthleteId: athleteId,
    });

    return jsonRes(200, { ok: true, hasGarminKey: true, wearableSyncEnabled: true });
  }

  // 2. 選手／教練切換穿戴裝置自動同步（Opt-in / Opt-out）
  if (body.action === 'toggle_sync') {
    const parsed = toggleSchema.safeParse(body);
    if (!parsed.success) return jsonRes(400, { error: '參數錯誤' });

    if (parsed.data.enabled) {
      const consentAllowed = await hasWearableConsent(adminDb, athleteId);
      if (!consentAllowed) {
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

    await writeAuditLog(adminDb, event, {
      eventType: 'ATHLETE_WEARABLE_SYNC_TOGGLED',
      actorUserId: caller.userId,
      actorRole,
      actorLabel,
      targetAthleteId: athleteId,
      detail: { enabled: parsed.data.enabled },
    });

    return jsonRes(200, { ok: true, wearableSyncEnabled: parsed.data.enabled });
  }

  // 3. 撤銷並刪除穿戴裝置金鑰
  if (body.action === 'revoke') {
    const parsed = revokeSchema.safeParse(body);
    if (!parsed.success) return jsonRes(400, { error: '參數錯誤' });

    await adminDb.from('athlete_secrets').delete().eq('athlete_id', athleteId);

    const { data: athRow } = await adminDb
      .from('athletes')
      .select('telemetry')
      .eq('id', athleteId)
      .maybeSingle();

    const cleanTelemetry = { ...(athRow?.telemetry || {}) };
    delete cleanTelemetry.intervalsApiKey;

    await adminDb
      .from('athletes')
      .update({
        has_garmin_key: false,
        wearable_sync_enabled: false,
        telemetry: cleanTelemetry,
        updated_at: new Date().toISOString(),
      })
      .eq('id', athleteId);

    await writeAuditLog(adminDb, event, {
      eventType: 'ATHLETE_SECRET_REVOKED',
      actorUserId: caller.userId,
      actorRole,
      actorLabel,
      targetAthleteId: athleteId,
    });

    return jsonRes(200, { ok: true, hasGarminKey: false, wearableSyncEnabled: false });
  }

  return jsonRes(400, { error: '不支援的金鑰操作' });
}
