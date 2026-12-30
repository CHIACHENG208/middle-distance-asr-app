/**
 * Garmin / Intervals.icu 自動同步客戶端服務
 * 呼叫 Netlify Function (/api/sync-garmin)，支援依運動類型篩選、檢查結果報告與 externalId 去重合併
 */

import { mergeWellness } from '../engine/core/morningReading';
import { callProtectedApi } from '../services/supabaseClient';

export async function requestGarminSync(
  athlete,
  { days = 14, allowedActivityTypes = null } = {}
) {
  const payload = {
    athleteId: athlete.id,
    days,
    allowedActivityTypes,
  };

  const res = await callProtectedApi('/api/sync-garmin', payload);
  if (!res.ok) {
    throw new Error(res.data?.error || `同步端點回應錯誤 (HTTP ${res.status})`);
  }
  return res.data;
}

export function rawSyncRecordToAppLog(act) {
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
    // 手錶量不到自覺強度與痠痛，留空等選手回報；不用心率推估（U1）
    cr10: null,
    doms: null,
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
    const mapped = rawSyncRecordToAppLog(act);
    if (act.external_id && byExternalId.has(act.external_id)) {
      const idx = byExternalId.get(act.external_id);
      const prev = nextLogsList[idx];
      nextLogsList[idx] = {
        ...prev,
        // 重新同步只更新手錶量得到的數值，不把選手已回報的強度、痠痛蓋成空白
        ...Object.fromEntries(Object.entries(mapped).filter(([, v]) => v !== null && v !== undefined)),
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
  const { hrv: nextHrv, sleep: nextSleep } = mergeWellness(athlete, well);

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

/**
 * 打開「手錶匯入檢查」時要顯示哪一份：正在看這位選手有內容的那份就留著，
 * 不然用最近一次同步的紀錄；都沒有才是空的。別位選手的不可留在畫面上。
 */
export function auditReportToOpen(current, target, history = []) {
  if (current?.athleteId === target.id && current.items?.length) return current;
  const latest = history[0];
  return {
    ...(latest ? { id: latest.id } : {}),
    athleteId: target.id,
    athleteName: target.name,
    dateRange: latest?.date_range || '',
    syncedAt: latest ? latest.synced_at : target.lastGarminSyncAt || null,
    items: Array.isArray(latest?.items) ? latest.items : [],
  };
}
