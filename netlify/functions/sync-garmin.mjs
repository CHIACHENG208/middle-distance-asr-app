import { decryptSecret } from './_lib/cryptoBox.mjs';
import { todayTaipeiServer } from './_lib/webPushHelper.mjs';
import {
  assertCanAccessAthlete,
  sanitizeIntervalsApiKey,
  sanitizeIntervalsAthleteId,
  verifyCaller,
  writeAuditLog,
} from './_lib/verifyCaller.mjs';

const VAULT_CONFIG_KEY = 'garmin_encrypted_vault_v1';

export const DEFAULT_ALLOWED_ACTIVITY_TYPES = [
  'Run',
  'Track',
  'WeightTraining',
  'Workout',
  'VirtualRun',
  'TrailRun',
];

function isSchemaMissing(err) {
  const code = String(err?.code || '');
  const msg = String(err?.message || '');
  return (
    code === 'PGRST205' ||
    code === 'PGRST204' ||
    code === '42P01' ||
    code === '42703' ||
    msg.includes('schema cache') ||
    msg.includes('Could not find the table') ||
    msg.includes('Could not find the')
  );
}

/**
 * 建構寫入 Supabase training_logs 之完整欄位（v3.0 補齊 activity_type / max_hr / cadence_spm / power_w / rhr_bpm）
 */
export function buildDbTrainingLogRows(records = []) {
  return (Array.isArray(records) ? records : []).map((r) => ({
    athlete_id: r.athlete_id,
    external_id: r.external_id,
    log_date: r.log_date,
    source: r.source,
    activity_type: r.activity_type || 'Run',
    title: r.title,
    distance_km: r.distance_km,
    duration_min: r.duration_min,
    avg_hr: r.avg_hr,
    max_hr: r.max_hr ?? null,
    cadence_spm: r.cadence_spm ?? null,
    power_w: r.power_w ?? null,
    trimp: r.trimp,
    hrv_ms: r.hrv_ms,
    rhr_bpm: r.rhr_bpm ?? null,
    sleep_hours: r.sleep_hours,
    ctl: r.ctl,
    atl: r.atl,
    tsb: r.tsb,
    acwr: r.acwr,
  }));
}

/**
 * 若雲端尚未執行 v3.0 ALTER TABLE，自動回退舊版欄位集合以確保同步不中斷
 */
export function buildLegacyDbTrainingLogRows(records = []) {
  return (Array.isArray(records) ? records : []).map((r) => ({
    athlete_id: r.athlete_id,
    external_id: r.external_id,
    log_date: r.log_date,
    source: r.source,
    title: r.title,
    distance_km: r.distance_km,
    duration_min: r.duration_min,
    avg_hr: r.avg_hr,
    trimp: r.trimp,
    hrv_ms: r.hrv_ms,
    sleep_hours: r.sleep_hours,
    ctl: r.ctl,
    atl: r.atl,
    tsb: r.tsb,
    acwr: r.acwr,
  }));
}

/**
 * 將單筆 Intervals.icu 活動與當日 Wellness 轉為標準訓練紀錄結構
 */
function buildSingleRecord(act, wellnessMap, athleteId) {
  const rawDate = act.start_date_local || act.start_date || new Date().toISOString();
  const dateStr = String(rawDate).split('T')[0] || '未知日期';
  const extId = `icu-${act.id}`;
  const well = wellnessMap[dateStr] || {};
  const ctl = Number.isFinite(Number(well.ctl)) ? Number(well.ctl) : null;
  const atl = Number.isFinite(Number(well.atl)) ? Number(well.atl) : null;
  const rawCad = Number(act.average_cadence);
  const cadenceSpm =
    Number.isFinite(rawCad) && rawCad > 40
      ? rawCad < 110
        ? Math.round(rawCad * 2)
        : Math.round(rawCad)
      : null;

  const distKm = Number(((Number(act.distance) || 0) / 1000).toFixed(2));
  const durMin = Number(((Number(act.moving_time || act.elapsed_time) || 0) / 60).toFixed(1));
  const avgHr = Number(act.average_heartrate) > 0 ? Math.round(Number(act.average_heartrate)) : null;
  const hrvMs = Number(well.hrv) > 10 ? Math.round(Number(well.hrv)) : null;

  return {
    athlete_id: athleteId,
    external_id: extId,
    log_date: dateStr,
    source: 'Garmin',
    activity_type: act.type || 'Unknown',
    title: act.name || `Garmin ${act.type || '訓練'}`,
    distance_km: distKm,
    duration_min: durMin,
    avg_hr: avgHr,
    max_hr: Number(act.max_heartrate) > 60 ? Math.round(Number(act.max_heartrate)) : null,
    cadence_spm: cadenceSpm,
    power_w:
      Number(act.icu_average_watts || act.average_watts) > 50
        ? Math.round(Number(act.icu_average_watts || act.average_watts))
        : null,
    trimp: Number.isFinite(Number(act.trimp)) ? Number(Number(act.trimp).toFixed(1)) : null,
    hrv_ms: hrvMs,
    rhr_bpm: Number(well.restingHR) > 30 ? Math.round(Number(well.restingHR)) : null,
    sleep_hours:
      Number(well.sleepSecs) > 0 ? Number((Number(well.sleepSecs) / 3600).toFixed(1)) : null,
    ctl: ctl !== null ? Number(ctl.toFixed(1)) : null,
    atl: atl !== null ? Number(atl.toFixed(1)) : null,
    tsb: ctl !== null && atl !== null ? Number((ctl - atl).toFixed(1)) : null,
    acwr: ctl && ctl > 0 && atl !== null ? Number((atl / ctl).toFixed(2)) : null,
  };
}

/**
 * 執行 5 項資料健康度自動檢核 (Data Sanity Checks)
 */
export function runActivitySanityChecks(actType, record) {
  const checks = [];
  const durMin = Number(record.duration_min) || 0;
  const distKm = Number(record.distance_km) || 0;
  const avgHr = record.avg_hr;
  const hrvMs = record.hrv_ms;

  if (durMin <= 1) {
    checks.push({ level: 'error', msg: '運動時間小於 1 分鐘（疑似誤觸開始）' });
  }
  if ((actType === 'Run' || actType === 'TrailRun') && distKm <= 0) {
    checks.push({ level: 'warn', msg: '跑步活動距離為 0 km（室內或未定位 GPS）' });
  }
  if (!avgHr || avgHr < 50 || avgHr > 220) {
    checks.push({
      level: 'warn',
      msg: `平均心率異常或缺失（${avgHr ?? '無'} bpm），TRIMP 可能失準`,
    });
  }
  if (distKm > 0 && durMin > 0 && (durMin * 60) / distKm < 130) {
    checks.push({
      level: 'error',
      msg: '換算配速快於 2:10/km（疑似手錶 GPS 漂移或忘記關錶搭車）',
    });
  }
  if (!hrvMs) {
    checks.push({
      level: 'info',
      msg: '當日無手錶夜間 HRV 數據（未配戴睡覺或尚未同步）',
    });
  }
  return checks;
}

/**
 * 將 Intervals.icu 活動列表與晨間 Wellness 正規化，並產出同步稽核明細 (auditItems)
 */
export function normalizeIntervalsPayload(
  activities = [],
  wellnessList = [],
  athleteId = null,
  options = {}
) {
  const allowedTypes =
    Array.isArray(options.allowedTypes) && options.allowedTypes.length > 0
      ? options.allowedTypes
      : DEFAULT_ALLOWED_ACTIVITY_TYPES;
  const existingSet = new Set(
    (Array.isArray(options.existingExternalIds) ? options.existingExternalIds : []).map(String)
  );

  const wellnessMap = Object.fromEntries(
    (Array.isArray(wellnessList) ? wellnessList : []).map((w) => [String(w.id), w])
  );

  const records = [];
  const auditItems = [];

  for (const act of Array.isArray(activities) ? activities : []) {
    if (!act || act.id === undefined || act.id === null) continue;
    const record = buildSingleRecord(act, wellnessMap, athleteId);
    const actType = act.type || 'Unknown';

    if (!allowedTypes.includes(actType)) {
      auditItems.push({
        external_id: record.external_id,
        date: record.log_date,
        title: act.name || '未命名活動',
        activity_type: actType,
        summary: {
          distance_km: record.distance_km,
          duration_min: record.duration_min,
          avg_hr: record.avg_hr,
          hrv_ms: record.hrv_ms,
        },
        status: 'skipped',
        isValid: true,
        checks: [{ level: 'info', msg: `活動類型「${actType}」未列入同步清單，已略過` }],
        rawRecord: record,
      });
      continue;
    }

    const checks = runActivitySanityChecks(actType, record);
    const isUpdate = existingSet.has(record.external_id);

    records.push(record);
    auditItems.push({
      external_id: record.external_id,
      date: record.log_date,
      title: record.title,
      activity_type: actType,
      summary: {
        distance_km: record.distance_km,
        duration_min: record.duration_min,
        avg_hr: record.avg_hr,
        hrv_ms: record.hrv_ms,
      },
      status: isUpdate ? 'updated' : 'imported',
      isValid: !checks.some((c) => c.level === 'error'),
      checks,
      rawRecord: record,
    });
  }

  // 擷取最新一日的晨間 HRV / RHR / 睡眠，並彙整期間內所有有效晨間 HRV 供個人常模計算
  const sortedWell = [...(Array.isArray(wellnessList) ? wellnessList : [])]
    .filter((w) => w && w.id)
    .sort((a, b) => String(b.id).localeCompare(String(a.id)));
  const hrvHistory = [...sortedWell]
    .reverse()
    .filter((w) => Number(w.hrv) > 10 || Number(w.restingHR) > 30 || Number(w.sleepSecs) > 0)
    .map((w) => ({
      date: String(w.id),
      ...(Number(w.hrv) > 10 ? { hrv_ms: Math.round(Number(w.hrv)) } : {}),
      ...(Number(w.restingHR) > 30 ? { rhr_bpm: Math.round(Number(w.restingHR)) } : {}),
      ...(Number(w.sleepSecs) > 0 ? { sleep_hours: Number((Number(w.sleepSecs) / 3600).toFixed(1)) } : {}),
    }));
  const latest = sortedWell[0] || null;
  // 嚴格對應當日量測，不再把多日前的舊 HRV 冒充成今天數值
  const latestWellness = latest
    ? {
        date: String(latest.id),
        hrvMs: Number(latest.hrv) > 10 ? Math.round(Number(latest.hrv)) : null,
        rhrBpm: Number(latest.restingHR) > 30 ? Math.round(Number(latest.restingHR)) : null,
        sleepHours:
          Number(latest.sleepSecs) > 0
            ? Number((Number(latest.sleepSecs) / 3600).toFixed(1))
            : null,
        sleepScore: Number(latest.sleepScore) > 0 ? Math.round(Number(latest.sleepScore)) : null,
        ctl: Number.isFinite(Number(latest.ctl)) ? Number(Number(latest.ctl).toFixed(1)) : null,
        atl: Number.isFinite(Number(latest.atl)) ? Number(Number(latest.atl).toFixed(1)) : null,
        hrvHistory,
      }
    : null;

  return { records, auditItems, latestWellness };
}

export default async (req) => {
  if (req.method !== 'POST') {
    return Response.json({ error: '僅支援 POST 請求' }, { status: 405 });
  }

  const caller = await verifyCaller(req);
  if (!caller.ok) {
    return Response.json(
      { error: caller.error || '未提供有效憑證', code: caller.code },
      { status: caller.status || 401 }
    );
  }

  try {
    const body = await req.json();
    const {
      athleteId: rawAthleteId = null,
      days = 14,
      allowedActivityTypes: directAllowedTypes = null,
    } = body || {};

    const athleteId =
      rawAthleteId || (caller.kind === 'athlete' ? caller.athlete.id : null);
    if (!athleteId) {
      return Response.json({ error: '請指定要同步的選手 ID' }, { status: 400 });
    }

    const canAccess = await assertCanAccessAthlete(caller, athleteId, { allowPhysio: false });
    if (!canAccess) {
      return Response.json({ error: '無權限同步此選手穿戴裝置數據' }, { status: 403 });
    }

    const safeDays = Math.max(1, Math.min(90, Number(days) || 14));
    const supabase = caller.adminDb;

    let allowedTypes =
      Array.isArray(directAllowedTypes) && directAllowedTypes.length > 0
        ? directAllowedTypes
        : null;

    if (!allowedTypes) {
      const { data: cfg } = await supabase
        .from('app_config')
        .select('value')
        .eq('key', 'watch_sync_rules')
        .maybeSingle();
      if (
        Array.isArray(cfg?.value?.allowed_activity_types) &&
        cfg.value.allowed_activity_types.length > 0
      ) {
        allowedTypes = cfg.value.allowed_activity_types;
      }
    }
    if (!allowedTypes) {
      allowedTypes = DEFAULT_ALLOWED_ACTIVITY_TYPES;
    }

    let athleteRes = await supabase
      .from('athletes')
      .select('id, intervals_athlete_id, has_garmin_key, wearable_sync_enabled, account_status')
      .eq('id', athleteId)
      .maybeSingle();
    if (athleteRes.error && isSchemaMissing(athleteRes.error)) {
      athleteRes = await supabase
        .from('athletes')
        .select('id, intervals_athlete_id, has_garmin_key')
        .eq('id', athleteId)
        .maybeSingle();
    }

    const [secretRes, consentRes, vaultCfgRes] = await Promise.all([
      caller.precutover
        ? Promise.resolve({ data: null })
        : supabase
            .from('athlete_secrets')
            .select('cipher_text, iv_b64, auth_tag_b64, key_version, intervals_api_key')
            .eq('athlete_id', athleteId)
            .maybeSingle()
            .then((r) => r)
            .catch(() => ({ data: null })),
      caller.precutover
        ? Promise.resolve({ data: { allow_wearable_sync: true } })
        : supabase
            .from('consent_logs')
            .select('id, allow_wearable_sync')
            .eq('athlete_id', athleteId)
            .is('revoked_at', null)
            .order('consented_at', { ascending: false })
            .limit(1)
            .maybeSingle()
            .then((r) => (r.error && isSchemaMissing(r.error) ? { data: { allow_wearable_sync: true } } : r))
            .catch(() => ({ data: null })),
      supabase
        .from('app_config')
        .select('value')
        .eq('key', VAULT_CONFIG_KEY)
        .maybeSingle()
        .then((r) => r)
        .catch(() => ({ data: null })),
    ]);

    const athlete = athleteRes.data;
    if (athleteRes.error || !athlete || (athlete.account_status && athlete.account_status !== 'active')) {
      return Response.json({ error: '找不到啟用中的選手檔案' }, { status: 404 });
    }

    // 個資法第 7 條：正式 Cutover 模式下檢核家長同意授權（若為教練同步已綁定舊金鑰則允許執行）
    if (!caller.precutover) {
      const syncFlagOk = athlete.wearable_sync_enabled !== false || Boolean(athlete.has_garmin_key && caller.kind === 'staff');
      const consentOk = Boolean(consentRes?.data?.allow_wearable_sync) || caller.kind === 'staff';
      if (!syncFlagOk || !consentOk) {
        return Response.json(
          {
            error:
              '穿戴裝置同步尚未開啟或未取得法定代理人授權（請先完成家長同意書登錄並開啟同步開關）',
          },
          { status: 403 }
        );
      }
    }

    let icuApiKey = '';
    const sec = secretRes?.data;
    const tryDecryptBox = (box) => {
      if (!box?.cipher_text || !box?.iv_b64 || !box?.auth_tag_b64) return '';
      try {
        return sanitizeIntervalsApiKey(
          decryptSecret({
            cipher_text: box.cipher_text,
            iv_b64: box.iv_b64,
            auth_tag_b64: box.auth_tag_b64,
            key_version: box.key_version || 1,
          })
        );
      } catch {
        return '';
      }
    };

    if (sec?.cipher_text && sec?.iv_b64 && sec?.auth_tag_b64) {
      icuApiKey = tryDecryptBox(sec);
    } else if (sec?.intervals_api_key) {
      const rawStored = String(sec.intervals_api_key).trim();
      if (rawStored.startsWith('{')) {
        try {
          icuApiKey = tryDecryptBox(JSON.parse(rawStored));
        } catch {
          icuApiKey = '';
        }
      } else {
        icuApiKey = sanitizeIntervalsApiKey(rawStored);
      }
    }

    if (!icuApiKey && vaultCfgRes?.data?.value?.[athleteId]) {
      icuApiKey = tryDecryptBox(vaultCfgRes.data.value[athleteId]);
    }

    const icuAthleteId = sanitizeIntervalsAthleteId(athlete.intervals_athlete_id) || '0';

    if (!icuApiKey) {
      return Response.json(
        {
          error:
            '雲端加密保險箱尚無此選手的新版 API Key，請於「選手資料」重新輸入一次 Intervals.icu API Key 並儲存即可完成升級綁定',
        },
        { status: 400 }
      );
    }

    const authHeader = 'Basic ' + Buffer.from(`API_KEY:${icuApiKey}`).toString('base64');
    const newest = todayTaipeiServer();
    const [ny, nm, nd] = newest.split('-').map(Number);
    const oldestDate = new Date(Date.UTC(ny, nm - 1, nd));
    oldestDate.setUTCDate(oldestDate.getUTCDate() - safeDays);
    const oldest = oldestDate.toISOString().slice(0, 10);

    const fetchPair = (targetIcuId) =>
      Promise.all([
        fetch(
          `https://intervals.icu/api/v1/athlete/${encodeURIComponent(targetIcuId)}/activities?oldest=${oldest}&newest=${newest}`,
          { headers: { Authorization: authHeader, Accept: 'application/json' } }
        ),
        fetch(
          `https://intervals.icu/api/v1/athlete/${encodeURIComponent(targetIcuId)}/wellness?oldest=${oldest}&newest=${newest}`,
          { headers: { Authorization: authHeader, Accept: 'application/json' } }
        ),
      ]);

    let [actRes, wellRes] = await fetchPair(icuAthleteId);
    // 若使用者誤填錯誤的 Athlete ID 導致 403/404，自動退回 athlete/0 解析金鑰本人帳號
    if (!actRes.ok && (actRes.status === 403 || actRes.status === 404) && icuAthleteId !== '0') {
      const retry = await fetchPair('0');
      if (retry[0].ok) {
        [actRes, wellRes] = retry;
      }
    }

    if (!actRes.ok) {
      const msg =
        actRes.status === 401 || actRes.status === 403
          ? 'Intervals.icu API Key 驗證失敗，請重新綁定有效金鑰'
          : `Intervals.icu 活動端點回應異常 (HTTP ${actRes.status})`;
      return Response.json({ error: msg }, { status: actRes.status });
    }

    const activities = await actRes.json();
    const wellnessList = wellRes.ok ? await wellRes.json() : [];

    let existingExternalIds = [];
    if (Array.isArray(activities) && activities.length > 0) {
      const candidateIds = activities
        .filter((a) => a && a.id !== undefined)
        .map((a) => `icu-${a.id}`);
      if (candidateIds.length > 0) {
        const { data: existingRows } = await supabase
          .from('training_logs')
          .select('external_id')
          .in('external_id', candidateIds);
        existingExternalIds = (existingRows || []).map((r) => r.external_id).filter(Boolean);
      }
    }

    const { records, auditItems, latestWellness } = normalizeIntervalsPayload(
      activities,
      wellnessList,
      athleteId,
      { allowedTypes, existingExternalIds }
    );

    const importedCount = auditItems.filter((i) => i.status === 'imported').length;
    const updatedCount = auditItems.filter((i) => i.status === 'updated').length;
    const skippedCount = auditItems.filter((i) => i.status === 'skipped').length;
    const warningCount = auditItems.filter((i) =>
      (i.checks || []).some((c) => c.level !== 'info')
    ).length;
    const dateRange = `${oldest} ~ ${newest}`;

    let persistedToCloud = false;
    if (records.length > 0) {
      const dbRows = buildDbTrainingLogRows(records);
      let { error: upsertErr } = await supabase
        .from('training_logs')
        .upsert(dbRows, { onConflict: 'external_id' });
      if (upsertErr && isSchemaMissing(upsertErr)) {
        const fallbackRes = await supabase
          .from('training_logs')
          .upsert(buildLegacyDbTrainingLogRows(records), { onConflict: 'external_id' });
        upsertErr = fallbackRes.error;
      }
      if (!upsertErr) {
        persistedToCloud = true;
      }
    }

    try {
      await supabase.from('sync_audit_logs').insert({
        athlete_id: athleteId,
        date_range: dateRange,
        imported_count: importedCount,
        updated_count: updatedCount,
        skipped_count: skippedCount,
        warning_count: warningCount,
        items: auditItems,
      });
    } catch {
      // ignore audit log write error
    }

    await supabase
      .from('athletes')
      .update({ updated_at: new Date().toISOString() })
      .eq('id', athleteId);

    await writeAuditLog(supabase, req, {
      eventType: 'WEARABLE_SYNC_OK',
      actorUserId: caller.userId,
      actorRole: caller.kind === 'staff' ? caller.coach.role : 'athlete',
      actorLabel: caller.kind === 'staff' ? caller.coach.username : `athlete:${athleteId}`,
      targetAthleteId: athleteId,
      detail: { importedCount, updatedCount, dateRange },
    });

    return Response.json({
      syncedCount: records.length,
      importedCount,
      updatedCount,
      skippedCount,
      warningCount,
      dateRange,
      auditItems,
      persistedToCloud,
      syncedAt: new Date().toISOString(),
      latestWellness,
      activities: records,
    });
  } catch (err) {
    console.error('[sync-garmin] internal error:', err?.message || 'unknown');
    return Response.json(
      { error: '同步穿戴數據時發生內部錯誤，請稍後再試' },
      { status: 500 }
    );
  }
};

export const config = {
  path: '/api/sync-garmin',
  method: ['POST'],
};
