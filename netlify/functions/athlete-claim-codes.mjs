import { z } from 'zod';
import { hashClaimCode, normalizeClaimCode } from './_lib/claimCode.mjs';
import { assertCanAccessAthlete, jsonRes, verifyCaller, writeAuditLog } from './_lib/verifyCaller.mjs';

// 教練設定選手開通碼（學號）。只回報「有沒有設定」，不回傳開通碼本身。

const VALID_DAYS = 365;

const reqSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('status') }),
  z.object({
    action: z.literal('set'),
    items: z.array(z.object({ athleteId: z.string().uuid(), code: z.string().max(40) })).min(1).max(100),
  }),
]);

export async function handler(event) {
  if (event.httpMethod !== 'POST') return jsonRes(405, { error: 'Method Not Allowed' });

  const caller = await verifyCaller(event);
  if (!caller.ok) return jsonRes(caller.status || 401, { error: caller.error, code: caller.code });
  const { coach, adminDb } = caller;
  const allowed =
    caller.kind === 'staff' &&
    (coach.role === 'super_admin' || coach.permissions?.can_edit_athletes || coach.permissions?.can_manage_consent);
  if (!allowed) return jsonRes(403, { error: '帳號沒有設定開通碼的權限' });

  let parsed;
  try {
    parsed = reqSchema.safeParse(JSON.parse(event.body || '{}'));
  } catch {
    return jsonRes(400, { error: '無效的 JSON 請求' });
  }
  if (!parsed.success) return jsonRes(400, { error: '請求參數格式不符' });

  if (parsed.data.action === 'status') {
    const { data, error } = await adminDb.from('athlete_claim_tokens').select('athlete_id, expires_at');
    if (error) return jsonRes(500, { error: '讀取開通碼狀態失敗' });
    const now = Date.now();
    return jsonRes(200, {
      ready: (data || []).filter((r) => new Date(r.expires_at).getTime() > now).map((r) => r.athlete_id),
    });
  }

  const rows = parsed.data.items.map((i) => ({ athleteId: i.athleteId, code: normalizeClaimCode(i.code) }));
  if (rows.some((r) => !r.code)) return jsonRes(400, { error: '開通碼須為 4 至 20 碼英文或數字' });
  if (new Set(rows.map((r) => r.athleteId)).size !== rows.length) return jsonRes(400, { error: '同一位選手出現兩次' });

  const access = await Promise.all(rows.map((r) => assertCanAccessAthlete(caller, r.athleteId, { allowPhysio: false })));
  if (access.includes(false)) return jsonRes(403, { error: '名單中有您未被授權管理的選手' });

  let payload;
  try {
    const now = new Date();
    payload = rows.map((r) => ({
      athlete_id: r.athleteId,
      token_hash: hashClaimCode(r.athleteId, r.code),
      expires_at: new Date(now.getTime() + VALID_DAYS * 86_400_000).toISOString(),
      created_by: coach.id,
      created_at: now.toISOString(),
    }));
  } catch {
    return jsonRes(500, { error: '認證胡椒環境變數未正確設定' });
  }
  const { error } = await adminDb.from('athlete_claim_tokens').upsert(payload);
  if (error) return jsonRes(500, { error: '儲存開通碼失敗' });

  await Promise.all(
    rows.map((r) =>
      writeAuditLog(adminDb, event, {
        eventType: 'ATHLETE_CLAIM_CODE_ISSUED',
        actorUserId: caller.userId,
        actorRole: coach.role,
        actorLabel: coach.username,
        targetAthleteId: r.athleteId,
      })
    )
  );
  return jsonRes(200, { ok: true, saved: rows.map((r) => r.athleteId) });
}
