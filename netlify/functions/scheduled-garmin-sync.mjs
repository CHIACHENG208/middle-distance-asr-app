/**
 * Netlify Scheduled Function：Garmin / Intervals.icu 每日自動排程同步 (v4.0 合規強化版)
 * 每日台灣時間 07:00 (23:00 UTC) 與 21:00 (13:00 UTC) 僅同步：
 * 1) account_status = 'active' 且 wearable_sync_enabled = true（主動 Opt-in）
 * 2) consent_logs 具未撤回且 allow_wearable_sync = true 之法定代理人授權
 * 3) 金鑰統一自 athlete_secrets AES-256-GCM 密文解密讀取
 */
import { decryptSecret } from './_lib/cryptoBox.mjs';
import { getAdminDb, hasServiceRoleConfig } from './_lib/verifyCaller.mjs';
import { todayTaipeiServer } from './_lib/webPushHelper.mjs';
import {
  buildDbTrainingLogRows,
  buildLegacyDbTrainingLogRows,
  DEFAULT_ALLOWED_ACTIVITY_TYPES,
  normalizeIntervalsPayload,
} from './sync-garmin.mjs';

export const config = {
  schedule: '0 23,13 * * *',
};

export default async function handler() {
  if (!hasServiceRoleConfig()) {
    console.warn('[scheduled-garmin-sync] 缺少 SUPABASE_SERVICE_ROLE_KEY，略過排程。');
    return new Response(JSON.stringify({ ok: false, reason: 'missing_service_role' }), {
      status: 200,
    });
  }

  const supabase = getAdminDb();
  const [{ data: athletes }, secretsRes, consentsRes, { data: rulesCfg }] = await Promise.all([
    supabase
      .from('athletes')
      .select('id, intervals_athlete_id, wearable_sync_enabled, account_status, telemetry')
      .eq('account_status', 'active')
      .eq('wearable_sync_enabled', true)
      .is('deleted_at', null),
    supabase
      .from('athlete_secrets')
      .select('athlete_id, cipher_text, iv_b64, auth_tag_b64, key_version, intervals_api_key')
      .then((r) => r)
      .catch(() => ({ data: [] })),
    supabase
      .from('consent_logs')
      .select('athlete_id, allow_wearable_sync')
      .eq('allow_wearable_sync', true)
      .is('revoked_at', null)
      .then((r) => r)
      .catch(() => ({ data: [] })),
    supabase.from('app_config').select('value').eq('key', 'watch_sync_rules').maybeSingle(),
  ]);

  const consentedIds = new Set((consentsRes?.data || []).map((c) => c.athlete_id));
  const secretRowMap = new Map((secretsRes?.data || []).map((s) => [s.athlete_id, s]));

  const allowedTypes =
    Array.isArray(rulesCfg?.value?.allowed_activity_types) &&
    rulesCfg.value.allowed_activity_types.length > 0
      ? rulesCfg.value.allowed_activity_types
      : DEFAULT_ALLOWED_ACTIVITY_TYPES;

  const newest = todayTaipeiServer();
  const [ny, nm, nd] = newest.split('-').map(Number);
  const oldestDate = new Date(Date.UTC(ny, nm - 1, nd));
  oldestDate.setUTCDate(oldestDate.getUTCDate() - 7);
  const oldest = oldestDate.toISOString().slice(0, 10);

  let syncedAthletes = 0;
  let totalImported = 0;

  for (const ath of athletes || []) {
    if (!consentedIds.has(ath.id)) continue;
    const sec = secretRowMap.get(ath.id);
    if (!sec) continue;

    let apiKey = '';
    try {
      if (sec.cipher_text && sec.iv_b64 && sec.auth_tag_b64) {
        apiKey = decryptSecret({
          cipher_text: sec.cipher_text,
          iv_b64: sec.iv_b64,
          auth_tag_b64: sec.auth_tag_b64,
          key_version: sec.key_version || 1,
        });
      } else if (sec.intervals_api_key) {
        apiKey = sec.intervals_api_key;
      }
    } catch {
      continue;
    }
    if (!apiKey) continue;

    const icuId = ath.intervals_athlete_id || '0';
    const authHeader = 'Basic ' + Buffer.from(`API_KEY:${apiKey}`).toString('base64');

    try {
      const [actRes, wellRes] = await Promise.all([
        fetch(
          `https://intervals.icu/api/v1/athlete/${encodeURIComponent(icuId)}/activities?oldest=${oldest}&newest=${newest}`,
          { headers: { Authorization: authHeader, Accept: 'application/json' } }
        ),
        fetch(
          `https://intervals.icu/api/v1/athlete/${encodeURIComponent(icuId)}/wellness?oldest=${oldest}&newest=${newest}`,
          { headers: { Authorization: authHeader, Accept: 'application/json' } }
        ),
      ]);
      if (!actRes.ok) continue;

      const activities = await actRes.json();
      const wellnessList = wellRes.ok ? await wellRes.json() : [];
      const { records, latestWellness } = normalizeIntervalsPayload(activities, wellnessList, ath.id, {
        allowedTypes,
        existingExternalIds: [],
      });

      if (records.length > 0) {
        const fullRows = buildDbTrainingLogRows(records);
        const { error } = await supabase
          .from('training_logs')
          .upsert(fullRows, { onConflict: 'external_id' });
        if (error) {
          await supabase
            .from('training_logs')
            .upsert(buildLegacyDbTrainingLogRows(records), { onConflict: 'external_id' });
        }
        totalImported += records.length;
      }

      // 同步落盤每日晨間 Wellness（含沒運動的休息日 HRV / RHR / 睡眠）
      if (latestWellness) {
        const prevTel = ath.telemetry && typeof ath.telemetry === 'object' ? ath.telemetry : {};
        const prevHist = Array.isArray(prevTel.hrv?.wellnessHistory) ? prevTel.hrv.wellnessHistory : [];
        const mergedMap = new Map(prevHist.map((x) => [String(x.date), x]));
        for (const w of latestWellness.hrvHistory || []) {
          mergedMap.set(String(w.date), { ...(mergedMap.get(String(w.date)) || {}), ...w });
        }
        const mergedHist = [...mergedMap.values()]
          .sort((a, b) => String(a.date).localeCompare(String(b.date)))
          .slice(-90);
        await supabase
          .from('athletes')
          .update({
            telemetry: {
              ...prevTel,
              lastGarminSyncAt: new Date().toISOString(),
              hrv: {
                ...(prevTel.hrv || {}),
                ...(latestWellness.hrvMs != null ? { todayRmssd: latestWellness.hrvMs } : {}),
                ...(latestWellness.rhrBpm != null ? { todayRhr: latestWellness.rhrBpm } : {}),
                wellnessHistory: mergedHist,
              },
              sleep: {
                ...(prevTel.sleep || {}),
                ...(latestWellness.sleepHours != null ? { hours: latestWellness.sleepHours } : {}),
                ...(latestWellness.sleepScore != null ? { score: latestWellness.sleepScore } : {}),
              },
            },
          })
          .eq('id', ath.id);
      }
      syncedAthletes += 1;
    } catch {
      console.error('[scheduled-garmin-sync] single athlete sync failed');
    }
  }

  return new Response(
    JSON.stringify({ ok: true, syncedAthletes, totalImported, dateRange: `${oldest}~${newest}` }),
    { status: 200, headers: { 'Content-Type': 'application/json' } }
  );
}
