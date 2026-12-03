/**
 * Garmin / Intervals.icu 自動同步客戶端服務
 * 呼叫 Netlify Function (/api/sync-garmin)，支援依運動類型篩選、正確性檢核報告與 externalId 去重合併
 */

export async function requestGarminSync(
  athlete,
  { days = 14, allowedActivityTypes = null } = {}
) {
  const payload = {
    athleteId: athlete.id,
    days,
    intervalsAthleteId: athlete.intervalsAthleteId || '0',
    intervalsApiKey: athlete.intervalsApiKey || '',
    allowedActivityTypes,
  };

  const res = await fetch('/api/sync-garmin', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `同步端點回應錯誤 (HTTP ${res.status})`);
  }
  return data;
}

export function rawSyncRecordToAppLog(act, fallbackDoms = 1) {
  const avgHr = Number(act.avg_hr) > 0 ? Math.round(Number(act.avg_hr)) : 0;
  return {
    id: act.id || act.external_id || `garmin-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    externalId: act.external_id || null,
    date: act.log_date,
    source: 'Garmin',
    activityType: act.activity_type || 'Run',
    note: act.title || 'Garmin 訓練紀錄',
    distanceKm: Number(act.distance_km) || 0,
    durationMin: Number(act.duration_min) || 0,
    avgHr,
    maxHr: act.max_hr || undefined,
    cadenceSpm: act.cadence_spm || undefined,
    powerW: act.power_w || undefined,
    trimp: act.trimp ?? undefined,
    hrvMs: Number(act.hrv_ms) > 10 ? Number(act.hrv_ms) : undefined,
    sleepHours: Number(act.sleep_hours) > 0 ? Number(act.sleep_hours) : undefined,
    cr10: avgHr >= 170 ? 8 : avgHr >= 158 ? 6 : avgHr >= 145 ? 4 : 3,
    borg: avgHr > 0 ? Math.min(19, Math.max(10, Math.round(avgHr / 10))) : 12,
    doms: fallbackDoms || 1,
  };
}

/**
 * 將 /api/sync-garmin 回傳的活動與晨間 Wellness 合併至選手狀態（支援 externalId 去重與數值更新）
 */
export function mergeSyncedGarminData(athlete, syncResult) {
  const existingLogs = Array.isArray(athlete.trainingLog) ? athlete.trainingLog : [];
  const byExternalId = new Map();
  existingLogs.forEach((l, idx) => {
    if (l.externalId) byExternalId.set(l.externalId, idx);
  });

  const incoming = Array.isArray(syncResult?.activities) ? syncResult.activities : [];
  const nextLogsList = [...existingLogs];
  let addedCount = 0;
  let updatedCount = 0;

  for (const act of incoming) {
    const mapped = rawSyncRecordToAppLog(act, athlete.subjective?.doms || 1);
    if (act.external_id && byExternalId.has(act.external_id)) {
      const idx = byExternalId.get(act.external_id);
      const prev = nextLogsList[idx];
      nextLogsList[idx] = {
        ...prev,
        ...mapped,
        id: prev.id || mapped.id,
        // 保留既有手動備註若標題相同
        note: prev.source === 'Manual' ? prev.note : mapped.note,
      };
      updatedCount += 1;
    } else {
      nextLogsList.push(mapped);
      if (act.external_id) byExternalId.set(act.external_id, nextLogsList.length - 1);
      addedCount += 1;
    }
  }

  const nextLogs = nextLogsList.sort((a, b) => String(a.date).localeCompare(String(b.date)));

  const well = syncResult?.latestWellness;
  const nextHrv = well
    ? {
        ...athlete.hrv,
        todayRmssd: well.hrvMs ?? athlete.hrv?.todayRmssd,
        todayRhr: well.rhrBpm ?? athlete.hrv?.todayRhr,
        wellnessHistory: Array.isArray(well.hrvHistory)
          ? well.hrvHistory
          : athlete.hrv?.wellnessHistory,
      }
    : athlete.hrv;

  const nextSleep = well
    ? {
        ...athlete.sleep,
        hours: well.sleepHours ?? athlete.sleep?.hours,
        score: well.sleepScore ?? athlete.sleep?.score,
      }
    : athlete.sleep;

  return {
    addedCount,
    updatedCount,
    updatedAthlete: {
      ...athlete,
      hrv: nextHrv,
      sleep: nextSleep,
      trainingLog: nextLogs,
      lastGarminSyncAt: syncResult?.syncedAt || new Date().toISOString(),
    },
  };
}
