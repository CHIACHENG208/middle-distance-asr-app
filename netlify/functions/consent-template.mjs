import { getAdminDb, hasServiceRoleConfig } from './_lib/verifyCaller.mjs';

/** 同意書現在的內容。家長沒有帳號，讀不到 app_config，所以只把這一項公開；歷史版本和修改人不給 */
export async function readConsentTemplate(adminDb) {
  const { data, error } = await adminDb.from('app_config').select('value').eq('key', 'consent_template').maybeSingle();
  if (error) throw error;
  if (!data?.value || typeof data.value !== 'object') return null;
  const { title, version, nonMedicalNotice, items, sections, footerNote } = data.value;
  return { title, version, nonMedicalNotice, items, sections, footerNote };
}

export default async () => {
  if (!hasServiceRoleConfig()) return Response.json({ error: '後端金鑰還沒設定' }, { status: 503 });
  try {
    return Response.json({ ok: true, template: await readConsentTemplate(getAdminDb()) }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err) {
    console.error('[consent-template] error:', err?.message || 'unknown');
    return Response.json({ error: '同意書讀不到，等一下再試' }, { status: 500 });
  }
};

export const config = { path: '/api/consent-template', method: ['GET'] };
