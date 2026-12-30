/** 備份檔：還原前的檢查、匯出成 JSON */
import { normalizeAthleteTelemetry } from '../../engine/metricsEngine';
import { todayTaipei } from '../taipeiDate';
import { normalizeAppConfig } from './appConfigNormalize';
import { SCHEMA_VERSION } from './appState';

export function validateBackupPayload(data) {
  if (!data || typeof data !== 'object') {
    return { ok: false, error: 'JSON 格式錯誤：頂層必須為物件。' };
  }
  if (!Array.isArray(data.athletes) || data.athletes.length === 0) {
    return { ok: false, error: '備份檔缺少有效的選手名單（athletes）。' };
  }
  if (!Array.isArray(data.workouts) || data.workouts.length === 0) {
    return { ok: false, error: '備份檔缺少有效的課表庫（workouts）。' };
  }

  for (const a of data.athletes) {
    if (
      !a.id ||
      !a.name ||
      // 沒測過的測驗值是空的，備份一樣要能還原
      !a.masMethod ||
      !a.mssMethod
    ) {
      return { ok: false, error: `選手資料欄位不完整：${a.name || '未命名選手'}` };
    }
  }
  for (const w of data.workouts) {
    if (!w.id || !w.name || !w.goal || !Array.isArray(w.segments) || w.segments.length === 0) {
      return { ok: false, error: `課表資料欄位不完整：${w.name || '未命名課表'}` };
    }
  }

  if (data.weeklyPlan !== undefined) {
    if (!data.weeklyPlan || !Array.isArray(data.weeklyPlan.days) || data.weeklyPlan.days.length !== 7) {
      return { ok: false, error: '備份檔中的週課表結構無效（須包含 7 天設定）。' };
    }
  }

  return {
    ok: true,
    data: {
      ...data,
      athletes: data.athletes.map(normalizeAthleteTelemetry),
      appConfig: normalizeAppConfig(data.appConfig),
    },
  };
}

export function exportBackupJson({
  athletes,
  workouts,
  selectedAthleteId,
  weeklyPlan,
  weeklyHistory,
  appConfig,
  completedSessions,
}) {
  const payload = {
    schemaVersion: SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    athletes,
    workouts,
    selectedAthleteId,
    weeklyPlan,
    weeklyHistory,
    appConfig: normalizeAppConfig(appConfig),
    completedSessions: completedSessions || {},
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const dateTag = todayTaipei();
  a.href = url;
  a.download = `mingde-track-backup-${dateTag}.json`;
  a.click();
  URL.revokeObjectURL(url);
}
