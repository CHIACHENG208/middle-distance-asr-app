import crypto from 'node:crypto';
import { z } from 'zod';
import {
  assertCanAccessAthlete,
  clearRateLimit,
  jsonRes,
  verifyCaller,
  writeAuditLog,
} from './_lib/verifyCaller.mjs';

const reqSchema = z.object({
  action: z.enum([
    'generate_claim_code',
    'reset_pin',
    'export_data',
    'anonymize',
    'hard_delete',
  ]),
  athleteId: z.string().uuid(),
});

function generateClaimCode(length = 6) {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.randomBytes(length);
  let code = '';
  for (let i = 0; i < length; i += 1) {
    code += alphabet[bytes[i] % alphabet.length];
  }
  return code;
}

export default async function handler(req) {
  if (req.method !== 'POST') return jsonRes(405, { error: 'Method Not Allowed' });

  const caller = await verifyCaller(req);
  if (!caller.ok) {
    return jsonRes(caller.status || 401, { error: caller.error, code: caller.code });
  }

  let body;
  try {
    body = await req.json();
  } catch {
    return jsonRes(400, { error: '無效的 JSON 請求' });
  }

  const parsed = reqSchema.safeParse(body);
  if (!parsed.success) return jsonRes(400, { error: '請求參數格式不符' });

  const { action, athleteId } = parsed.data;
  const { adminDb } = caller;

  // export_data 允許選手本人或具備 can_export_data 之教練／總管；其餘皆限授權教練／總管
  if (action === 'export_data') {
    const canAccess = await assertCanAccessAthlete(caller, athleteId, { allowPhysio: false });
    if (!canAccess) return jsonRes(403, { error: '無權限匯出此選手個人資料' });
    if (
      caller.kind === 'staff' &&
      caller.coach.role !== 'super_admin' &&
      !caller.coach.permissions?.can_export_data
    ) {
      return jsonRes(403, { error: '您的帳號未開啟「匯出個人資料」權限，請洽 mdjh 總管' });
    }
  } else {
    if (caller.kind !== 'staff') {
      return jsonRes(403, { error: '僅限授權教練帳號執行此管理操作' });
    }
    const canAccess = await assertCanAccessAthlete(caller, athleteId, { allowPhysio: false });
    if (!canAccess) {
      return jsonRes(403, { error: '您未被授權管理此組別之選手' });
    }
  }

  const { data: target } = await adminDb
    .from('athletes')
    .select('*')
    .eq('id', athleteId)
    .maybeSingle();
  if (!target) return jsonRes(404, { error: '找不到指定選手檔案' });

  const actorRole = caller.kind === 'staff' ? caller.coach.role : 'athlete';
  const actorLabel = caller.kind === 'staff' ? caller.coach.username : `athlete:${athleteId}`;

  // 1. 產生 6 碼一次性開通碼（24 小時有效）
  if (action === 'generate_claim_code') {
    const coach = caller.coach;
    if (
      coach.role !== 'super_admin' &&
      !coach.permissions?.can_edit_athletes &&
      !coach.permissions?.can_manage_consent
    ) {
      return jsonRes(403, { error: '帳號無配發開通碼權限' });
    }

    const claimCode = generateClaimCode(6);
    const tokenHash = crypto.createHash('sha256').update(claimCode).digest('hex');
    const expiresAt = new Date(Date.now() + 24 * 3600_000).toISOString();

    const { error } = await adminDb.from('athlete_claim_tokens').upsert({
      athlete_id: athleteId,
      token_hash: tokenHash,
      expires_at: expiresAt,
      created_by: coach.id,
      created_at: new Date().toISOString(),
    });
    if (error) return jsonRes(500, { error: '寫入開通碼失敗' });

    await writeAuditLog(adminDb, req, {
      eventType: 'ATHLETE_CLAIM_CODE_ISSUED',
      actorUserId: caller.userId,
      actorRole,
      actorLabel,
      targetAthleteId: athleteId,
    });

    return jsonRes(200, { ok: true, claimCode, expiresAt });
  }

  // 2. 清除選手舊 PIN 並強制踢出所有已登入裝置
  if (action === 'reset_pin') {
    const coach = caller.coach;
    if (coach.role !== 'super_admin' && !coach.permissions?.can_edit_athletes) {
      return jsonRes(403, { error: '帳號無重設選手 PIN 權限' });
    }

    await adminDb.from('athlete_pins').delete().eq('athlete_id', athleteId);
    await adminDb.from('athletes').update({ has_pin: false }).eq('id', athleteId);
    await clearRateLimit(adminDb, `ath:${athleteId}`);

    if (target.auth_user_id) {
      await adminDb.auth.admin.signOut(target.auth_user_id, 'global').catch(() => {});
    }

    await writeAuditLog(adminDb, req, {
      eventType: 'ATHLETE_PIN_RESET',
      actorUserId: caller.userId,
      actorRole,
      actorLabel,
      targetAthleteId: athleteId,
    });

    return jsonRes(200, { ok: true });
  }

  // 3. 個資法第 3 條：當事人個人資料可攜匯出（排除任何內部密文／雜湊）
  if (action === 'export_data') {
    const safeQuery = async (table) => {
      try {
        const { data } = await adminDb.from(table).select('*').eq('athlete_id', athleteId);
        return data || [];
      } catch {
        return [];
      }
    };

    const [consents, trainingLogs, assessments, redflagLogs, competitionResults, checkins, checkinReplies] =
      await Promise.all([
        safeQuery('consent_logs'),
        safeQuery('training_logs'),
        safeQuery('assessment_logs'),
        safeQuery('daily_redflag_logs'),
        safeQuery('competition_results'),
        safeQuery('athlete_checkins'),
        safeQuery('checkin_replies'),
      ]);

    const safeTelemetry = { ...(target.telemetry || {}) };
    delete safeTelemetry.intervalsApiKey;

    const bundle = {
      exportedAt: new Date().toISOString(),
      schemaVersion: 'MDJH-PDPA-EXPORT-v4.0',
      athlete: {
        id: target.id,
        name: target.name,
        group_id: target.group_id,
        grade: target.grade,
        sex: target.sex,
        age: target.age,
        main_event: target.main_event,
        account_status: target.account_status,
        wearable_sync_enabled: target.wearable_sync_enabled,
        telemetry: safeTelemetry,
        specialty_metrics: target.specialty_metrics || {},
      },
      consents,
      trainingLogs,
      assessments,
      redflagLogs,
      competitionResults,
      checkins,
      checkinReplies,
    };

    await writeAuditLog(adminDb, req, {
      eventType: 'ATHLETE_DATA_EXPORTED',
      actorUserId: caller.userId,
      actorRole,
      actorLabel,
      targetAthleteId: athleteId,
    });

    return jsonRes(200, { ok: true, bundle });
  }

  // 4. 個資法第 11 條：畢業／退隊去識別化統計封存（僅限 mdjh super_admin）
  if (action === 'anonymize') {
    if (caller.coach.role !== 'super_admin') {
      return jsonRes(403, { error: '僅限 mdjh 總管帳號執行離隊去識別化封存' });
    }

    await Promise.all([
      adminDb.from('athlete_secrets').delete().eq('athlete_id', athleteId),
      adminDb.from('athlete_pins').delete().eq('athlete_id', athleteId),
      adminDb.from('athlete_claim_tokens').delete().eq('athlete_id', athleteId),
      // 自己寫的話可能認得出是誰，離隊封存時一起刪
      adminDb.from('athlete_checkins').delete().eq('athlete_id', athleteId),
      adminDb.from('checkin_replies').delete().eq('athlete_id', athleteId),
      adminDb
        .from('consent_logs')
        .update({ revoked_at: new Date().toISOString() })
        .eq('athlete_id', athleteId)
        .is('revoked_at', null),
    ]);

    if (target.auth_user_id) {
      await adminDb.auth.admin.signOut(target.auth_user_id, 'global').catch(() => {});
      await adminDb.auth.admin.deleteUser(target.auth_user_id).catch(() => {});
    }

    const scrubbedTelemetry = { ...(target.telemetry || {}) };
    delete scrubbedTelemetry.classSeat;
    delete scrubbedTelemetry.coachNotes;
    delete scrubbedTelemetry.injuryNotes;
    delete scrubbedTelemetry.intervalsApiKey;

    await adminDb
      .from('athletes')
      .update({
        name: `離隊封存_${athleteId.slice(0, 6)}`,
        account_status: 'anonymized',
        auth_user_id: null,
        has_pin: false,
        has_garmin_key: false,
        wearable_sync_enabled: false,
        intervals_athlete_id: null,
        coach_notes: null,
        telemetry: scrubbedTelemetry,
        updated_at: new Date().toISOString(),
      })
      .eq('id', athleteId);

    await writeAuditLog(adminDb, req, {
      eventType: 'ATHLETE_ANONYMIZED',
      actorUserId: caller.userId,
      actorRole,
      actorLabel,
      targetAthleteId: athleteId,
    });

    return jsonRes(200, { ok: true });
  }

  // 5. 個資法第 11 條：完整硬刪除（僅限 mdjh super_admin）
  if (action === 'hard_delete') {
    if (caller.coach.role !== 'super_admin') {
      return jsonRes(403, { error: '僅限 mdjh 總管帳號執行個人資料硬刪除' });
    }

    if (target.auth_user_id) {
      await adminDb.auth.admin.signOut(target.auth_user_id, 'global').catch(() => {});
      await adminDb.auth.admin.deleteUser(target.auth_user_id).catch(() => {});
    }

    await writeAuditLog(adminDb, req, {
      eventType: 'ATHLETE_HARD_DELETED',
      actorUserId: caller.userId,
      actorRole,
      actorLabel,
      targetAthleteId: athleteId,
    });

    const { error: delErr } = await adminDb.from('athletes').delete().eq('id', athleteId);
    if (delErr) return jsonRes(500, { error: '刪除選手紀錄失敗' });

    return jsonRes(200, { ok: true });
  }

  return jsonRes(400, { error: '不支援的處置操作' });
}
