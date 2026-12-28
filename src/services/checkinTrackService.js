// 回報時間、選手想跟教練說的話、教練回應（athlete_checkins、checkin_replies，見 migration_v6_8）。
// 時間由資料庫記，不用手機的時鐘；只有離線補送才帶手機時間，並會註明。
// 沒接雲端（示範模式）時存在這台裝置，方便試用。
import { supabase, isSchemaMissingError, isUuid } from './supabaseClient';
import { coachBroadcastPush } from './pushNotificationService';

const DEMO_KEY = 'mdjh_checkin_tracking_demo_v1';
export const NOTE_MAX = 200;
export const REPLY_MAX = 300;

export const mapCheckin = (r) => ({
  athleteId: r.athlete_id, date: r.log_date, preAt: r.pre_at, postAt: r.post_first_at, lastAt: r.post_last_at,
  filledBy: r.filled_by, offline: Boolean(r.was_offline), note: r.note || '', noteAt: r.note_at,
});
export const mapReply = (r) => ({
  id: r.id, athleteId: r.athlete_id, date: r.log_date, body: r.body || '', coachId: r.coach_id, coachName: r.coach_name, at: r.created_at, readAt: r.read_at,
});

function readDemo() {
  try {
    return { checkins: [], replies: [], ...JSON.parse(window.localStorage.getItem(DEMO_KEY) || '{}') };
  } catch {
    return { checkins: [], replies: [] };
  }
}
function writeDemo(change) {
  const next = change(readDemo());
  try {
    window.localStorage.setItem(DEMO_KEY, JSON.stringify(next));
  } catch { /* 示範模式存不了就只在這次有效 */ }
}

/** 讀一段日期。missing：資料表還沒建立 */
export async function fetchTracking({ from, to, athleteId = null }) {
  if (!supabase) {
    const keep = (r) => r.log_date >= from && r.log_date <= to && (!athleteId || r.athlete_id === athleteId);
    const all = readDemo();
    return { checkins: all.checkins.filter(keep).map(mapCheckin), replies: all.replies.filter(keep).map(mapReply), missing: false };
  }
  const read = (table) => {
    const q = supabase.from(table).select('*').gte('log_date', from).lte('log_date', to);
    return athleteId ? q.eq('athlete_id', athleteId) : q;
  };
  const [a, b] = await Promise.all([read('athlete_checkins'), read('checkin_replies').order('created_at', { ascending: true })]);
  const error = a.error || b.error;
  if (error && isSchemaMissingError(error)) return { checkins: [], replies: [], missing: true };
  if (error) throw error;
  return { checkins: (a.data || []).map(mapCheckin), replies: (b.data || []).map(mapReply), missing: false };
}

/** note：undefined 不動，空字串清掉。offlineAt：離線時填的時間 */
export async function recordCheckin(athleteId, { date, timing, note, offlineAt = null, byCoach = false }) {
  const text = note === undefined || note === null ? null : String(note).trim().slice(0, NOTE_MAX);
  if (!supabase) {
    const now = new Date().toISOString();
    writeDemo((all) => {
      const old = all.checkins.find((r) => r.athlete_id === athleteId && r.log_date === date) || { athlete_id: athleteId, log_date: date };
      const post = timing === 'post';
      const row = {
        ...old,
        pre_at: old.pre_at || (post ? null : now),
        post_first_at: old.post_first_at || (post ? now : null),
        post_last_at: post ? now : old.post_last_at || null,
        filled_by: post && old.filled_by !== 'athlete' ? (byCoach ? 'coach' : 'athlete') : old.filled_by || null,
        ...(text !== null && !byCoach ? { note: text || null, note_at: text ? now : null } : {}),
      };
      return { ...all, checkins: [...all.checkins.filter((r) => r !== old && !(r.athlete_id === athleteId && r.log_date === date)), row] };
    });
    return true;
  }
  if (!isUuid(athleteId)) return false;
  const { error } = await supabase.rpc('record_checkin', {
    p_athlete_id: athleteId, p_log_date: date, p_timing: timing, p_note: byCoach ? null : text, p_offline_at: offlineAt,
  });
  if (error) throw error;
  return true;
}

/** 重送也不會成功的錯誤（沒有同意書、內容不合規定、資料表還沒建） */
export function isFinalTrackingError(err) {
  return ['42501', '22023'].includes(String(err?.code || '')) || isSchemaMissingError(err);
}

/** 教練回應；body 空白＝看過了。只有真的寫了字才推播，推播不帶內容 */
export async function replyCheckin(athleteId, date, body = '') {
  const text = String(body).trim().slice(0, REPLY_MAX);
  if (!supabase) {
    const row = { id: `demo-${Date.now()}`, athlete_id: athleteId, log_date: date, body: text || null, coach_id: 'demo', coach_name: '教練', created_at: new Date().toISOString(), read_at: null };
    writeDemo((all) => ({ ...all, replies: [...all.replies, row] }));
    return mapReply(row);
  }
  const { data, error } = await supabase.rpc('reply_checkin', { p_athlete_id: athleteId, p_log_date: date, p_body: text || null });
  if (error) throw error;
  if (text) {
    coachBroadcastPush({ title: '教練回你了', body: '打開看教練說了什麼', url: '/athlete/today', athleteIds: [athleteId], includeSelf: false }).catch(() => null); // 沒開通知的人下次打開就會看到
  }
  return mapReply(Array.isArray(data) ? data[0] : data);
}

export async function deleteReply(id) {
  if (!supabase) {
    writeDemo((all) => ({ ...all, replies: all.replies.filter((r) => r.id !== id) }));
    return true;
  }
  const { data, error } = await supabase.rpc('delete_checkin_reply', { p_id: id });
  if (error) throw error;
  return Boolean(data);
}

export async function markRepliesRead(athleteId) {
  if (!supabase) {
    const now = new Date().toISOString();
    writeDemo((all) => ({ ...all, replies: all.replies.map((r) => (r.athlete_id === athleteId && !r.read_at ? { ...r, read_at: now } : r)) }));
    return;
  }
  const { error } = await supabase.rpc('mark_replies_read', { p_athlete_id: athleteId });
  if (error) throw error;
}
