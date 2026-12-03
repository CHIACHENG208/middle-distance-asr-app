import { createClient } from '@supabase/supabase-js';

function getEnv(key) {
  return globalThis.Netlify?.env?.get?.(key) ?? process.env[key] ?? '';
}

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
    msg.includes('schema cache') ||
    msg.includes('Could not find the table')
  );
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
    .filter((w) => Number(w.hrv) > 10)
    .map((w) => ({ date: String(w.id), hrv_ms: Math.round(Number(w.hrv)) }));
  const latestWithHrv = sortedWell.find((w) => Number(w.hrv) > 10) || sortedWell[0] || null;
  const latest = sortedWell[0] || null;
  const latestWellness = latest
    ? {
        date: String(latest.id),
        hrvMs:
          Number(latest.hrv) > 10
            ? Math.round(Number(latest.hrv))
            : Number(latestWithHrv?.hrv) > 10
              ? Math.round(Number(latestWithHrv.hrv))
              : null,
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

  try {
    const body = await req.json();
    const {
      athleteId = null,
      days = 14,
      intervalsAthleteId: directAthleteId = '',
      intervalsApiKey: directApiKey = '',
      allowedActivityTypes: directAllowedTypes = null,
    } = body || {};

    const safeDays = Math.max(1, Math.min(90, Number(days) || 14));
    const rawSupabaseUrl = (getEnv('SUPABASE_URL') || getEnv('VITE_SUPABASE_URL') || '')
      .trim()
      .replace(/\/rest\/v1\/?$/i, '')
      .replace(/\/+$/, '');
    const supabaseKey = (
      getEnv('SUPABASE_SERVICE_ROLE_KEY') ||
      getEnv('SUPABASE_ANON_KEY') ||
      getEnv('VITE_SUPABASE_ANON_KEY') ||
      ''
    ).trim();
    const hasCloudDb = Boolean(rawSupabaseUrl && supabaseKey);

    let icuAthleteId = String(directAthleteId || '').trim();
    let icuApiKey = String(directApiKey || '').trim();
    let allowedTypes =
      Array.isArray(directAllowedTypes) && directAllowedTypes.length > 0
        ? directAllowedTypes
        : null;
    let supabase = null;

    if (hasCloudDb) {
      supabase = createClient(rawSupabaseUrl, supabaseKey);

      // 1. 讀取教練設定允許同步的手錶活動類型（app_config.watch_sync_rules）
      if (!allowedTypes) {
        const { data: cfg } = await supabase
          .from('app_config')
          .select('value')
          .eq('key', 'watch_sync_rules')
          .maybeSingle();
        if (Array.isArray(cfg?.value?.allowed_activity_types) && cfg.value.allowed_activity_types.length > 0) {
          allowedTypes = cfg.value.allowed_activity_types;
        }
      }

      if (athleteId) {
        const { data: athlete, error } = await supabase
          .from('athletes')
          .select('id, intervals_athlete_id, telemetry')
          .eq('id', athleteId)
          .maybeSingle();

        if (!error && athlete) {
          icuAthleteId = athlete.intervals_athlete_id || icuAthleteId;
          icuApiKey = athlete.telemetry?.intervalsApiKey || icuApiKey;
        }
      }
    }

    if (!allowedTypes) {
      allowedTypes = DEFAULT_ALLOWED_ACTIVITY_TYPES;
    }

    // Intervals.icu API 支援 athlete_id = '0' 自動解析為該 API Key 擁有者帳號
    if (!icuAthleteId && icuApiKey) {
      icuAthleteId = '0';
    }

    if (!icuApiKey) {
      return Response.json(
        {
          error: '選手尚未完成 Garmin / Intervals.icu 帳號綁定（缺少 API Key）',
        },
        { status: 400 }
      );
    }

    const authHeader = 'Basic ' + Buffer.from(`API_KEY:${icuApiKey}`).toString('base64');
    const oldest = new Date(Date.now() - safeDays * 86400000).toISOString().split('T')[0];
    const newest = new Date().toISOString().split('T')[0];

    const [actRes, wellRes] = await Promise.all([
      fetch(
        `https://intervals.icu/api/v1/athlete/${encodeURIComponent(icuAthleteId)}/activities?oldest=${oldest}&newest=${newest}`,
        { headers: { Authorization: authHeader, Accept: 'application/json' } }
      ),
      fetch(
        `https://intervals.icu/api/v1/athlete/${encodeURIComponent(icuAthleteId)}/wellness?oldest=${oldest}&newest=${newest}`,
        { headers: { Authorization: authHeader, Accept: 'application/json' } }
      ),
    ]);

    if (!actRes.ok) {
      const msg =
        actRes.status === 401 || actRes.status === 403
          ? 'Intervals.icu API Key 驗證失敗，請檢查選手綁定金鑰'
          : `Intervals.icu 活動端點回應異常 (HTTP ${actRes.status})`;
      return Response.json({ error: msg }, { status: actRes.status });
    }

    const activities = await actRes.json();
    const wellnessList = wellRes.ok ? await wellRes.json() : [];

    // 2. 查詢已存在的 external_id，區分「新增 (imported)」或「更新 (updated)」
    let existingExternalIds = [];
    if (supabase && Array.isArray(activities) && activities.length > 0) {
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

    // 3. 寫入 training_logs 與 sync_audit_logs
    let persistedToCloud = false;
    if (supabase && athleteId) {
      if (records.length > 0) {
        const dbRows = records.map((r) => ({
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
        const { error: upsertErr } = await supabase
          .from('training_logs')
          .upsert(dbRows, { onConflict: 'external_id' });
        if (!upsertErr) {
          persistedToCloud = true;
        }
      }

      const { error: auditErr } = await supabase.from('sync_audit_logs').insert({
        athlete_id: athleteId,
        date_range: dateRange,
        imported_count: importedCount,
        updated_count: updatedCount,
        skipped_count: skippedCount,
        warning_count: warningCount,
        items: auditItems,
      });
      if (auditErr && !isSchemaMissing(auditErr)) {
        // 不阻斷同步主流程
      }

      await supabase
        .from('athletes')
        .update({ updated_at: new Date().toISOString() })
        .eq('id', athleteId);
    }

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
    return Response.json(
      { error: err?.message || '同步 Garmin 數據時發生未預期錯誤' },
      { status: 500 }
    );
  }
};

export const config = {
  path: '/api/sync-garmin',
  method: ['POST'],
};
