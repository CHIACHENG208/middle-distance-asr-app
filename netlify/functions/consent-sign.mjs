import { createHash } from 'node:crypto';
import { getAdminDb, hasServiceRoleConfig } from './_lib/verifyCaller.mjs';
import { readConsentTemplate } from './consent-template.mjs';
import { todayTaipeiServer } from './_lib/webPushHelper.mjs';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * 家長／法定代理人線上簽署同意書 API（POST /api/consent-sign）
 * - 供家長從教練分享之連結或 /legal 頁直接線上親簽，無需先登入教練帳號
 * - 透過 SUPABASE_SERVICE_ROLE_KEY 寫入 consent_logs（consent_channel = 'guardian_online'）
 */
export default async (req) => {
  if (req.method !== 'POST') {
    return Response.json({ error: '僅支援 POST 請求' }, { status: 405 });
  }
  if (!hasServiceRoleConfig()) {
    return Response.json(
      { error: '後端認證金鑰尚未設定，請聯繫教練確認伺服器設定' },
      { status: 503 }
    );
  }

  let body;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: '請求格式錯誤' }, { status: 400 });
  }

  const athleteId = String(body?.athleteId || '').trim();
  const guardianName = String(body?.guardianName || '').trim().slice(0, 40);
  const guardianRelation = String(body?.guardianRelation || '法定代理人（父母）').trim().slice(0, 40);
  const policyVersion = String(body?.policyVersion || '2026.12-v1').trim().slice(0, 32);
  const allowWearableSync = Boolean(body?.allowWearableSync);
  const postGraduationAction =
    body?.postGraduationAction === 'hard_delete' ? 'hard_delete' : 'anonymize';
  const signatureDataUrl = String(body?.signatureDataUrl || '');

  if (!UUID_RE.test(athleteId)) {
    return Response.json({ error: '請先選擇正確的選手' }, { status: 400 });
  }
  if (!guardianName || guardianName.length < 2) {
    return Response.json({ error: '請填寫法定代理人姓名（至少 2 字）' }, { status: 400 });
  }
  if (!signatureDataUrl.startsWith('data:image/png;base64,') || signatureDataUrl.length < 200) {
    return Response.json({ error: '請在簽名區親筆簽名後再送出' }, { status: 400 });
  }
  if (signatureDataUrl.length > 350000) {
    return Response.json({ error: '簽名圖檔過大，請清除後重新簽名' }, { status: 400 });
  }

  try {
    const adminDb = getAdminDb();
    const { data: athlete, error: athErr } = await adminDb
      .from('athletes')
      .select('id, name, account_status')
      .eq('id', athleteId)
      .is('deleted_at', null)
      .maybeSingle();

    if (athErr) throw athErr;
    if (!athlete) {
      return Response.json({ error: '找不到對應的選手資料' }, { status: 404 });
    }

    // 家長打開之後教練又改了內容：請他重看，不能把沒看過的版本記成同意
    const currentVersion = String((await readConsentTemplate(adminDb))?.version || '2026.12-v1');
    if (policyVersion !== currentVersion) {
      return Response.json({ error: '同意書剛更新過，請重新整理頁面，看過新的內容再簽。' }, { status: 409 });
    }

    const today = todayTaipeiServer();
    const sigHash = createHash('sha256')
      .update(`${athleteId}:${guardianName}:${today}:${signatureDataUrl.slice(0, 256)}`)
      .digest('hex')
      .slice(0, 8)
      .toUpperCase();
    const refNo = `ESIGN-${today.replace(/-/g, '')}-${sigHash}`;

    const insertRow = {
      athlete_id: athleteId,
      policy_version: policyVersion,
      consent_channel: 'guardian_online',
      guardian_name: guardianName,
      guardian_relation: guardianRelation,
      allow_wearable_sync: allowWearableSync,
      post_graduation_action: postGraduationAction,
      paper_ref_no: refNo,
      verified_by: null,
    };

    const { data: inserted, error: insErr } = await adminDb
      .from('consent_logs')
      .insert(insertRow)
      .select('id, athlete_id, policy_version, guardian_name, guardian_relation, allow_wearable_sync, post_graduation_action, paper_ref_no, consented_at')
      .single();

    if (insErr) throw insErr;

    return Response.json({
      ok: true,
      receipt: {
        id: inserted?.id || null,
        refNo,
        signedDate: today,
        consentedAt: inserted?.consented_at || new Date().toISOString(),
        policyVersion,
        guardianName,
        guardianRelation,
        allowWearableSync,
        postGraduationAction,
      },
    });
  } catch (err) {
    console.error('[consent-sign] error:', err?.message || 'unknown');
    return Response.json({ error: '線上簽署儲存失敗，請稍後再試或改用紙本簽署' }, { status: 500 });
  }
};

export const config = {
  path: '/api/consent-sign',
  method: ['POST'],
};
