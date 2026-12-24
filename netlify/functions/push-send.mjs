import {
  getAdminDb,
  hasServiceRoleConfig,
  verifyCaller,
} from './_lib/verifyCaller.mjs';
import {
  getVapidConfig,
  reportedAthleteIds,
  sendPushToSubscriptions,
  todayTaipeiServer,
} from './_lib/webPushHelper.mjs';

export const config = {
  path: '/api/push-send',
  method: 'POST',
};

function respond(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

export default async function handler(req) {
  if (req.method !== 'POST') {
    return respond(405, { ok: false, error: 'Method Not Allowed' });
  }

  if (!hasServiceRoleConfig()) {
    return respond(503, { ok: false, error: '後端認證金鑰尚未設定' });
  }

  const auth = await verifyCaller(req);
  if (!auth.ok) {
    return respond(auth.status || 401, { ok: false, error: auth.error || '未授權存取' });
  }
  if (auth.kind !== 'staff') {
    return respond(403, { ok: false, error: '僅限教練或防護員發送團隊推播通知' });
  }

  const vapid = getVapidConfig();

  let body;
  try {
    body = await req.json();
  } catch {
    return respond(400, { ok: false, error: '無效的 JSON 請求格式' });
  }

  const action = String(body?.action || 'remind_unchecked').trim();
  const adminDb = getAdminDb();
  const allowedGroups = Array.isArray(auth.coach?.allowed_group_ids)
    ? auth.coach.allowed_group_ids
    : null;

  let athQuery = adminDb
    .from('athletes')
    .select('id, name, group_id')
    .is('deleted_at', null);
  if (body?.groupId && body.groupId !== 'all') {
    athQuery = athQuery.eq('group_id', String(body.groupId));
  }
  if (allowedGroups && allowedGroups.length > 0) {
    athQuery = athQuery.in('group_id', allowedGroups);
  }
  const { data: scopedAthletes, error: athErr } = await athQuery;
  if (athErr) {
    return respond(500, { ok: false, error: athErr.message });
  }

  const scopedIds = (scopedAthletes || []).map((a) => a.id);

  // 教練端推播管理中心：查詢推播環境、資料表與已訂閱選手名單
  if (action === 'team_summary') {
    const { data: subs, error: subErr } = await adminDb
      .from('push_subscriptions')
      .select('athlete_id, user_role')
      .eq('user_role', 'athlete');
    const tableMissing = Boolean(
      subErr &&
        (String(subErr.code) === '42P01' ||
          String(subErr.code) === 'PGRST205' ||
          String(subErr.message || '').includes('push_subscriptions'))
    );
    if (subErr && !tableMissing) {
      return respond(500, { ok: false, error: subErr.message });
    }
    const subSet = new Set((subs || []).map((s) => s.athlete_id).filter(Boolean));
    const subscribedAthletes = (scopedAthletes || [])
      .filter((a) => subSet.has(a.id))
      .map((a) => ({ id: a.id, name: a.name, groupId: a.group_id }));
    return respond(200, {
      ok: true,
      configured: vapid.configured,
      tableMissing,
      totalAthletes: scopedIds.length,
      subscribedCount: subscribedAthletes.length,
      subscribedAthletes,
    });
  }

  if (scopedIds.length === 0) {
    return respond(200, { ok: true, sent: 0, targetCount: 0, message: '範圍內無選手' });
  }

  if (!vapid.configured) {
    return respond(503, { ok: false, error: '後端尚未設定 VAPID 推播金鑰（請於 Netlify 設定 VAPID_PUBLIC_KEY 與 VAPID_PRIVATE_KEY）' });
  }

  if (action === 'remind_unchecked') {
    const todayIso = todayTaipeiServer();
    const [{ data: todayLogs }, { data: subs, error: subErr }, { data: todayLeaves }] = await Promise.all([
      adminDb
        .from('training_logs')
        .select('athlete_id, source, cr10')
        .eq('log_date', todayIso)
        .is('deleted_at', null)
        .in('athlete_id', scopedIds),
      adminDb
        .from('push_subscriptions')
        .select('athlete_id, endpoint, p256dh, auth')
        .eq('user_role', 'athlete')
        .in('athlete_id', scopedIds),
      adminDb
        .from('athlete_leave_logs')
        .select('athlete_id')
        .neq('status', 'cancelled')
        .lte('start_date', todayIso)
        .gte('end_date', todayIso)
        .in('athlete_id', scopedIds),
    ]);

    if (subErr) {
      return respond(500, { ok: false, error: subErr.message });
    }

    const checkedIds = reportedAthleteIds(todayLogs);
    const onLeaveIds = new Set((todayLeaves || []).map((l) => l.athlete_id));
    const targetSubs = (subs || []).filter(
      (s) => !checkedIds.has(s.athlete_id) && !onLeaveIds.has(s.athlete_id)
    );

    if (targetSubs.length === 0) {
      return respond(200, {
        ok: true,
        sent: 0,
        targetCount: 0,
        message: '目前沒有需要提醒的已訂閱未回報選手',
      });
    }

    const res = await sendPushToSubscriptions(adminDb, targetSubs, {
      title: String(body?.title || '明德田徑｜今日 20 秒回報提醒'),
      body: String(body?.body || '今天還沒填訓練與身體狀態回報喔，點我 20 秒完成！'),
      url: '/athlete/checkin',
      tag: `mdjh-checkin-${todayIso}`,
    });

    return respond(200, {
      ok: res.ok,
      ...res,
      targetCount: new Set(targetSubs.map((s) => s.athlete_id)).size,
    });
  }

  if (action === 'broadcast') {
    const title = String(body?.title || '').trim();
    const msgBody = String(body?.body || '').trim();
    if (!title || !msgBody) {
      return respond(400, { ok: false, error: '請填寫通知標題與內容' });
    }

    let targetIds = scopedIds;
    if (Array.isArray(body?.athleteIds) && body.athleteIds.length > 0) {
      const requested = new Set(body.athleteIds);
      targetIds = scopedIds.filter((id) => requested.has(id));
    }

    const coachUsername = auth.coach?.username || 'coach';
    const includeSelf = body?.includeSelf !== false;

    const [{ data: athSubs, error: subErr }, { data: selfSubs }] = await Promise.all([
      targetIds.length > 0
        ? adminDb
            .from('push_subscriptions')
            .select('athlete_id, endpoint, p256dh, auth')
            .eq('user_role', 'athlete')
            .in('athlete_id', targetIds)
        : Promise.resolve({ data: [], error: null }),
      includeSelf
        ? adminDb
            .from('push_subscriptions')
            .select('endpoint, p256dh, auth')
            .eq('user_role', 'coach')
            .eq('coach_username', coachUsername)
        : Promise.resolve({ data: [] }),
    ]);

    if (subErr) {
      return respond(500, { ok: false, error: subErr.message });
    }

    const athleteSubList = athSubs || [];
    const coachSubList = selfSubs || [];
    const seenEndpoints = new Set();
    const combinedSubs = [];
    for (const s of [...athleteSubList, ...coachSubList]) {
      if (!s?.endpoint || seenEndpoints.has(s.endpoint)) continue;
      seenEndpoints.add(s.endpoint);
      combinedSubs.push(s);
    }

    if (combinedSubs.length === 0) {
      return respond(200, {
        ok: true,
        sent: 0,
        athleteSent: 0,
        coachCopySent: 0,
        targetCount: 0,
        message: '選取的選手尚未開啟手機推播通知（請先請選手在首頁按「開啟手機通知」）',
      });
    }

    const res = await sendPushToSubscriptions(adminDb, combinedSubs, {
      title,
      body: msgBody,
      url: String(body?.url || '/athlete/today'),
      tag: String(body?.tag || 'mdjh-broadcast'),
    });

    const athleteCount = new Set(athleteSubList.map((s) => s.athlete_id).filter(Boolean)).size;
    return respond(200, {
      ok: res.ok,
      ...res,
      targetCount: athleteCount,
      athleteSubCount: athleteSubList.length,
      coachCopyCount: coachSubList.length,
    });
  }

  return respond(400, { ok: false, error: `不支援的操作：${action}` });
}
