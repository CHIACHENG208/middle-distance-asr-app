import { todayTaipei } from '../../utils/taipeiDate';

/**
 * 把雲端的每日身體檢核掛到選手資料上（只放在記憶體，不會寫回 athletes 列）。
 * - redflags：最近一次檢核勾選的警訊。7 天內沒有新的回報就繼續保留，不因隔天沒填就消失。
 * - todayCheck：今天的四題與疼痛題；今天沒填就是 null。
 * rows 為 null 代表讀取失敗：保留 undefined，讓後面知道「不知道」，而不是「沒事」。
 */
export function attachDailyChecks(athletes = [], rows = [], today = todayTaipei()) {
  if (!Array.isArray(rows)) return athletes.map((a) => ({ ...a, todayCheck: undefined }));
  const latest = new Map();
  for (const row of rows) {
    const prev = latest.get(row.athlete_id);
    if (row.log_date <= today && (!prev || row.log_date >= prev.log_date)) latest.set(row.athlete_id, row);
  }
  return athletes.map((athlete) => {
    const row = latest.get(athlete.id);
    if (!row) return { ...athlete, todayCheck: null };
    const raw = row.hooper_raw || {};
    return {
      ...athlete,
      redflags: row.redflags || {},
      todayCheck:
        row.log_date === today
          ? {
              date: row.log_date,
              sleep: raw.sleep ?? null,
              fatigue: raw.fatigue ?? null,
              doms: raw.doms ?? null,
              stress: raw.stress ?? null,
              hasPain: typeof raw.hasPain === 'boolean' ? raw.hasPain : null,
              redflags: row.redflags || {},
            }
          : null,
    };
  });
}
