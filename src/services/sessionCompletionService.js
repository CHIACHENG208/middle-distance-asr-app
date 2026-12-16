/**
 * 選手完訓點名雲端同步服務 (P0-2)
 * 優先讀寫 session_completions 表，若尚未執行 SQL 遷移則無痛降級寫入 app_config.session_completions_map
 */
import { isSchemaMissingError, isUuid, supabase, updateAppConfig } from './supabaseClient';
import { buildCompletionKey, upgradeCompletionMap } from '../utils/completionKey';
import { getWeekStartMonday } from '../utils/weeklySheetsEngine';

export { buildCompletionKey, upgradeCompletionMap };

export async function fetchCloudSessionCompletions(weekStart = getWeekStartMonday(), fallbackConfig = null) {
  if (!supabase) return { map: {}, schemaReady: false };

  // 同時抓取本週與上週完訓紀錄，確保跨週邊界不丟資料
  const prevMon = new Date(`${weekStart}T00:00:00Z`);
  prevMon.setUTCDate(prevMon.getUTCDate() - 7);
  const cutoffWeek = prevMon.toISOString().slice(0, 10);

  const { data, error } = await supabase
    .from('session_completions')
    .select('athlete_id, week_start, day_key, session_id, completed, completed_at')
    .gte('week_start', cutoffWeek);

  if (!error && Array.isArray(data)) {
    const map = {};
    for (const row of data) {
      // 取消完成的也要帶回來，否則在別台裝置取消後，這台仍顯示已完成
      map[buildCompletionKey(row.athlete_id, row.week_start, row.day_key, row.session_id)] = {
        completed: Boolean(row.completed),
        weekStart: row.week_start,
        completedAt: row.completed_at,
      };
    }
    return { map, schemaReady: true };
  }

  if (error && !isSchemaMissingError(error)) {
    throw error;
  }

  const mirror = fallbackConfig?.session_completions_map;
  return {
    map: upgradeCompletionMap(mirror),
    schemaReady: false,
  };
}

export async function saveCloudSessionCompletion({
  athleteId,
  dayKey,
  sessionId,
  completed,
  weekStart = getWeekStartMonday(),
  fullMapSnapshot = null,
}) {
  if (!supabase) return { synced: false };

  if (isUuid(athleteId)) {
    const { error } = await supabase.from('session_completions').upsert(
      {
        athlete_id: athleteId,
        week_start: weekStart,
        day_key: dayKey,
        session_id: String(sessionId),
        completed: Boolean(completed),
        completed_at: new Date().toISOString(),
      },
      { onConflict: 'athlete_id,week_start,day_key,session_id' }
    );
    if (!error) return { synced: true, source: 'table' };
    if (!isSchemaMissingError(error)) throw error;
  }

  // 降級同步至 app_config.session_completions_map，確保未執行 SQL 前教練與手機端即可即時同步
  if (fullMapSnapshot && typeof fullMapSnapshot === 'object') {
    await updateAppConfig('session_completions_map', fullMapSnapshot);
    return { synced: true, source: 'app_config' };
  }
  return { synced: false };
}
