// 訓練日誌要讀的一段期間資料。只讀，不寫。
// Supabase 一次最多回 1000 列，全隊一個月就會超過，所以一律分頁讀完，不讓資料默默少一截。
import { dbLogToApp, isSchemaMissingError, isUuid, supabase } from './supabaseClient';
import { mapPainRow } from './athleteSelfService';
import { fetchTracking, mapCheckin, mapReply } from './checkinTrackService';

const PAGE = 900;

/** build(from, to) 回傳一頁的查詢；讀到不滿一頁為止 */
export async function readAllPages(build, size = PAGE) {
  const rows = [];
  for (let page = 0; ; page += 1) {
    const { data, error } = await build(page * size, (page + 1) * size - 1);
    if (error) {
      if (isSchemaMissingError(error)) return { rows: [], missing: true };
      throw error;
    }
    rows.push(...(data || []));
    if (!data || data.length < size) return { rows, missing: false };
  }
}

const range = (table, { from, to, athleteId, columns = '*', order = 'id', alive = false }) => readAllPages((a, b) => {
  let q = supabase.from(table).select(columns).gte('log_date', from).lte('log_date', to);
  if (alive) q = q.is('deleted_at', null);
  if (athleteId) q = q.eq('athlete_id', athleteId);
  return q.order('log_date', { ascending: true }).order(order, { ascending: true }).range(a, b);
});

/** logsTo：只補讀這天以前的訓練紀錄（近 60 天已經在手上）；不用補就傳 null */
export async function fetchJournalRange({ from, to, athleteId = null, logsTo = null }) {
  if (!supabase || (athleteId && !isUuid(athleteId))) {
    const t = supabase ? { checkins: [], replies: [], missing: false } : await fetchTracking({ from, to, athleteId });
    return { ...t, pains: [], logs: [], noteMissing: t.missing };
  }
  const [checkins, replies, pains, logs] = await Promise.all([
    range('athlete_checkins', { from, to, athleteId, order: 'athlete_id' }),
    range('checkin_replies', { from, to, athleteId }),
    range('athlete_pain_logs', { from, to, athleteId, alive: true, columns: 'id, athlete_id, log_date, site_code, site_label, side, pain_types, nrs, timing' }),
    logsTo && logsTo >= from ? range('training_logs', { from, to: logsTo, athleteId, alive: true }) : { rows: [], missing: false },
  ]);
  return {
    checkins: checkins.rows.map(mapCheckin),
    replies: replies.rows.map(mapReply).sort((a, b) => String(a.at).localeCompare(String(b.at))),
    pains: pains.rows.map(mapPainRow),
    logs: logs.rows.map((r) => ({ athleteId: r.athlete_id, log: dbLogToApp(r) })),
    noteMissing: checkins.missing,
  };
}
