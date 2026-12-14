/**
 * MDJH v4.0 Cutover Step 4 一次性金鑰加密遷移腳本
 * 用途：將 athlete_secrets 與 athletes.telemetry 內既有明文 Intervals.icu API Key
 *       以 AES-256-GCM (SECRETS_ENCRYPTION_KEY_V1) 轉為密文落庫，並徹底清空明文欄位。
 * 執行方式：
 *   VITE_SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... SECRETS_ENCRYPTION_KEY_V1=... node scripts/encrypt-legacy-secrets.mjs
 */
import { createClient } from '@supabase/supabase-js';
import { encryptSecret } from '../netlify/functions/_lib/cryptoBox.mjs';

async function main() {
  const url = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    console.error('缺少 VITE_SUPABASE_URL 或 SUPABASE_SERVICE_ROLE_KEY');
    process.exit(1);
  }

  const db = createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const [{ data: athletes, error: athErr }, { data: secrets, error: secErr }] = await Promise.all([
    db.from('athletes').select('id, name, telemetry'),
    db.from('athlete_secrets').select('athlete_id, intervals_api_key, cipher_text'),
  ]);

  if (athErr) throw athErr;
  if (secErr) throw secErr;

  const secretByAth = new Map((secrets || []).map((s) => [s.athlete_id, s]));
  let migrated = 0;

  for (const ath of athletes || []) {
    const row = secretByAth.get(ath.id);
    const plain =
      (row && !row.cipher_text && row.intervals_api_key ? row.intervals_api_key : '') ||
      ath.telemetry?.intervalsApiKey ||
      '';
    if (!plain) continue;

    const box = encryptSecret(plain, 1);
    const { error: upErr } = await db.from('athlete_secrets').upsert({
      athlete_id: ath.id,
      intervals_api_key: null,
      ...box,
      updated_at: new Date().toISOString(),
    });
    if (upErr) throw upErr;

    if (ath.telemetry?.intervalsApiKey) {
      const nextTel = { ...ath.telemetry };
      delete nextTel.intervalsApiKey;
      await db.from('athletes').update({ telemetry: nextTel, has_garmin_key: true }).eq('id', ath.id);
    }
    migrated += 1;
  }

  // 確保所有已存在密文列之舊明文欄位皆清空為 NULL
  await db
    .from('athlete_secrets')
    .update({ intervals_api_key: null })
    .not('cipher_text', 'is', null)
    .not('intervals_api_key', 'is', null);

  console.log(`[v4.0 encrypt-legacy-secrets] 完成：共加密並清除明文 ${migrated} 位選手之穿戴金鑰。`);
}

main().catch((err) => {
  console.error('[v4.0 encrypt-legacy-secrets] 失敗:', err.message);
  process.exit(1);
});
