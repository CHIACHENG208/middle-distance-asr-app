/** 訓練紀錄：資料庫列 ↔ App 的欄位對照，不連線 */
import { toNumberOrNull } from '../../utils/nullableNumber';
import { todayTaipei } from '../../utils/taipeiDate';

export function dbLogToApp(row) {
  return {
    id: row.id,
    externalId: row.external_id || null,
    date: row.log_date,
    source: row.source || 'Manual',
    activityType: row.activity_type || undefined,
    note: row.title || '一般訓練',
    distanceKm: row.distance_km !== null && row.distance_km !== undefined ? Number(row.distance_km) : undefined,
    durationMin: row.duration_min !== null && row.duration_min !== undefined ? Number(row.duration_min) : 0,
    avgHr: row.avg_hr !== null && row.avg_hr !== undefined ? Number(row.avg_hr) : 0,
    maxHr: row.max_hr !== null && row.max_hr !== undefined ? Number(row.max_hr) : undefined,
    cadenceSpm: row.cadence_spm !== null && row.cadence_spm !== undefined ? Number(row.cadence_spm) : undefined,
    powerW: row.power_w !== null && row.power_w !== undefined ? Number(row.power_w) : undefined,
    // 沒有回報就是 null；不再補 4 分強度與 1 分痠痛（U1）
    cr10: toNumberOrNull(row.cr10),
    doms: toNumberOrNull(row.doms),
    shoeName: row.shoe_name || undefined,
    hrvMs: row.hrv_ms !== null && row.hrv_ms !== undefined ? Number(row.hrv_ms) : undefined,
    rhrBpm: row.rhr_bpm !== null && row.rhr_bpm !== undefined ? Number(row.rhr_bpm) : undefined,
    sleepHours: row.sleep_hours !== null && row.sleep_hours !== undefined ? Number(row.sleep_hours) : undefined,
    trimp: row.trimp !== null && row.trimp !== undefined ? Number(row.trimp) : undefined,
    srpeLoad: row.srpe_load !== null && row.srpe_load !== undefined ? Number(row.srpe_load) : undefined,
    effectiveLoad: row.effective_load !== null && row.effective_load !== undefined ? Number(row.effective_load) : undefined,
    loadSource: row.load_source || undefined,
    hooperSleep: row.hooper_sleep !== null && row.hooper_sleep !== undefined ? Number(row.hooper_sleep) : undefined,
    hooperFatigue: row.hooper_fatigue !== null && row.hooper_fatigue !== undefined ? Number(row.hooper_fatigue) : undefined,
    hooperStress: row.hooper_stress !== null && row.hooper_stress !== undefined ? Number(row.hooper_stress) : undefined,
    plyoPvl: row.plyo_pvl !== null && row.plyo_pvl !== undefined ? Number(row.plyo_pvl) : undefined,
    sprintHssd90: row.sprint_hssd_90 !== null && row.sprint_hssd_90 !== undefined ? Number(row.sprint_hssd_90) : undefined,
    sprintSel: row.sprint_sel !== null && row.sprint_sel !== undefined ? Number(row.sprint_sel) : undefined,
    sessionResult: row.session_result || undefined,
  };
}

export function appLogToDb(athleteId, log, { includeV3Columns = true, includeSessionResult = true } = {}) {
  const payload = {
    athlete_id: athleteId,
    log_date: log.date || todayTaipei(),
    source: log.source || 'Manual',
    title: log.note || log.title || '一般訓練',
    distance_km: Number(log.distanceKm) > 0 ? Number(log.distanceKm) : null,
    duration_min: Number(log.durationMin) > 0 ? Number(log.durationMin) : null,
    avg_hr: Number(log.avgHr) > 0 ? Math.round(Number(log.avgHr)) : null,
    cr10: toNumberOrNull(log.cr10) !== null ? Math.max(0, Math.min(10, Math.round(Number(log.cr10)))) : null,
    doms: Number(log.doms) >= 1 ? Math.min(5, Math.round(Number(log.doms))) : null,
    shoe_name: log.shoeName || null,
    hrv_ms: Number(log.hrvMs) > 10 ? Math.round(Number(log.hrvMs)) : null,
    sleep_hours: Number(log.sleepHours) > 0 ? Number(log.sleepHours) : null,
    trimp: toNumberOrNull(log.trimp),
  };
  if (includeV3Columns) {
    if (log.activityType) payload.activity_type = log.activityType;
    if (Number(log.maxHr) > 60) payload.max_hr = Math.round(Number(log.maxHr));
    if (Number(log.cadenceSpm) > 40) payload.cadence_spm = Math.round(Number(log.cadenceSpm));
    if (Number(log.powerW) > 30) payload.power_w = Math.round(Number(log.powerW));
    if (Number(log.rhrBpm) > 25) payload.rhr_bpm = Math.round(Number(log.rhrBpm));
    if (toNumberOrNull(log.srpeLoad) !== null) payload.srpe_load = Number(log.srpeLoad);
    if (toNumberOrNull(log.effectiveLoad) !== null) payload.effective_load = Number(log.effectiveLoad);
    if (log.loadSource) payload.load_source = log.loadSource;
    if (Number(log.hooperSleep) >= 1) payload.hooper_sleep = Math.round(Number(log.hooperSleep));
    if (Number(log.hooperFatigue) >= 1) payload.hooper_fatigue = Math.round(Number(log.hooperFatigue));
    if (Number(log.hooperStress) >= 1) payload.hooper_stress = Math.round(Number(log.hooperStress));
    if (Number(log.plyoPvl) > 0) payload.plyo_pvl = Number(log.plyoPvl);
    if (Number(log.sprintHssd90) > 0) payload.sprint_hssd_90 = Number(log.sprintHssd90);
    if (Number(log.sprintSel) > 0) payload.sprint_sel = Number(log.sprintSel);
  }
  if (includeSessionResult && log.sessionResult) payload.session_result = log.sessionResult;
  if (log.externalId) payload.external_id = log.externalId;
  return payload;
}
