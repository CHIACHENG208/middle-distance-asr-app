/**
 * Netlify Scheduled Function：每日 20:00（台北時間，UTC 12:00）自動提醒未回報選手
 * 僅針對已主動開啟手機推播通知（push_subscriptions）且當日還沒自己回報的在職選手發送（只有手錶紀錄也會提醒）。
 */
import { getAdminDb, hasServiceRoleConfig } from './_lib/verifyCaller.mjs';
import {
  getVapidConfig,
  reportedAthleteIds,
  sendPushToSubscriptions,
  todayTaipeiServer,
} from './_lib/webPushHelper.mjs';

export const config = {
  schedule: '0 12 * * *',
};

export default async function handler() {
  if (!hasServiceRoleConfig() || !getVapidConfig().configured) {
    return new Response(JSON.stringify({ ok: false, reason: 'not_configured' }), { status: 200 });
  }

  const adminDb = getAdminDb();
  const todayIso = todayTaipeiServer();

  const [{ data: subs, error: subErr }, { data: todayLogs }, { data: todayLeaves }] = await Promise.all([
    adminDb
      .from('push_subscriptions')
      .select('athlete_id, endpoint, p256dh, auth')
      .eq('user_role', 'athlete')
      .not('athlete_id', 'is', null),
    adminDb.from('training_logs').select('athlete_id, source, cr10').eq('log_date', todayIso).is('deleted_at', null),
    adminDb
      .from('athlete_leave_logs')
      .select('athlete_id')
      .neq('status', 'cancelled')
      .lte('start_date', todayIso)
      .gte('end_date', todayIso),
  ]);

  if (subErr || !subs || subs.length === 0) {
    return new Response(JSON.stringify({ ok: true, sent: 0 }), { status: 200 });
  }

  const checkedIds = reportedAthleteIds(todayLogs);
  const onLeaveIds = new Set((todayLeaves || []).map((l) => l.athlete_id));
  const pendingSubs = subs.filter(
    (s) => !checkedIds.has(s.athlete_id) && !onLeaveIds.has(s.athlete_id)
  );
  if (pendingSubs.length === 0) {
    return new Response(JSON.stringify({ ok: true, sent: 0 }), { status: 200 });
  }

  const result = await sendPushToSubscriptions(adminDb, pendingSubs, {
    title: '明德田徑｜今日 20 秒回報提醒',
    body: '今天還沒填訓練與身體狀態回報喔，點我 20 秒完成！',
    url: '/athlete/checkin',
    tag: `mdjh-daily-checkin-${todayIso}`,
  });

  return new Response(JSON.stringify({ ok: result.ok, date: todayIso, ...result }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
}
