import {
  getAdminDb,
  getHeader,
  hasServiceRoleConfig,
  verifyCaller,
} from './_lib/verifyCaller.mjs';
import { getVapidConfig, sendPushToSubscriptions } from './_lib/webPushHelper.mjs';

export const config = {
  path: '/api/push-subscribe',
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

function isTableMissing(err) {
  const code = String(err?.code || '');
  const msg = String(err?.message || '');
  return code === '42P01' || code === 'PGRST205' || msg.includes('push_subscriptions');
}

export default async function handler(req) {
  if (req.method !== 'POST') {
    return respond(405, { ok: false, error: 'Method Not Allowed' });
  }

  if (!hasServiceRoleConfig()) {
    return respond(503, { ok: false, error: '後端認證金鑰尚未設定' });
  }

  let body;
  try {
    body = await req.json();
  } catch {
    return respond(400, { ok: false, error: '無效的 JSON 請求格式' });
  }

  const auth = await verifyCaller(req);
  if (!auth.ok) {
    return respond(auth.status || 401, { ok: false, error: auth.error || '未授權存取' });
  }

  const action = String(body?.action || 'status').trim();
  const vapid = getVapidConfig();

  if (action === 'get_public_key') {
    return respond(200, {
      ok: true,
      configured: vapid.configured,
      publicKey: vapid.publicKey || '',
    });
  }

  const adminDb = getAdminDb();
  const isAthlete = auth.caller.kind === 'athlete';
  const userRole = isAthlete ? 'athlete' : 'coach';
  const athleteId = isAthlete ? auth.caller.athleteId : null;
  const coachUsername = isAthlete ? null : auth.caller.coach?.username || 'coach';

  if (action === 'status') {
    let q = adminDb.from('push_subscriptions').select('id, endpoint', { count: 'exact' });
    q = isAthlete ? q.eq('athlete_id', athleteId) : q.eq('coach_username', coachUsername);
    const { data, count, error } = await q;
    if (error) {
      if (isTableMissing(error)) {
        return respond(200, {
          ok: true,
          configured: vapid.configured,
          publicKey: vapid.publicKey || '',
          tableMissing: true,
          subscribedCount: 0,
        });
      }
      return respond(500, { ok: false, error: error.message });
    }
    return respond(200, {
      ok: true,
      configured: vapid.configured,
      publicKey: vapid.publicKey || '',
      tableMissing: false,
      subscribedCount: Number(count ?? data?.length ?? 0),
    });
  }

  if (action === 'subscribe') {
    const sub = body?.subscription || {};
    const endpoint = String(sub.endpoint || '').trim();
    const p256dh = String(sub.keys?.p256dh || '').trim();
    const authKey = String(sub.keys?.auth || '').trim();

    if (!endpoint.startsWith('https://') || !p256dh || !authKey) {
      return respond(400, { ok: false, error: '無效的瀏覽器推播訂閱資訊' });
    }

    const row = {
      user_role: userRole,
      athlete_id: athleteId,
      coach_username: coachUsername,
      endpoint,
      p256dh,
      auth: authKey,
      user_agent: getHeader(req, 'user-agent').slice(0, 200),
      updated_at: new Date().toISOString(),
    };

    const { error } = await adminDb
      .from('push_subscriptions')
      .upsert(row, { onConflict: 'endpoint' });

    if (error) {
      if (isTableMissing(error)) {
        return respond(503, {
          ok: false,
          code: 'PUSH_TABLE_MISSING',
          error: '尚未於 Supabase 執行 migration_v4_10_web_push.sql',
        });
      }
      return respond(500, { ok: false, error: error.message });
    }

    return respond(200, { ok: true, subscribed: true });
  }

  if (action === 'unsubscribe') {
    const endpoint = String(body?.endpoint || '').trim();
    if (!endpoint) {
      return respond(400, { ok: false, error: '缺少推播端點' });
    }
    let q = adminDb.from('push_subscriptions').delete().eq('endpoint', endpoint);
    q = isAthlete ? q.eq('athlete_id', athleteId) : q.eq('coach_username', coachUsername);
    const { error } = await q;
    if (error && !isTableMissing(error)) {
      return respond(500, { ok: false, error: error.message });
    }
    return respond(200, { ok: true, subscribed: false });
  }

  if (action === 'send_test') {
    if (!vapid.configured) {
      return respond(503, { ok: false, error: '後端尚未設定 VAPID 推播金鑰' });
    }
    let q = adminDb.from('push_subscriptions').select('endpoint, p256dh, auth');
    q = isAthlete ? q.eq('athlete_id', athleteId) : q.eq('coach_username', coachUsername);
    const { data: subs, error } = await q;
    if (error) {
      return respond(500, { ok: false, error: error.message });
    }
    if (!subs || subs.length === 0) {
      return respond(404, { ok: false, error: '此帳號尚未訂閱手機通知，請先開啟推播通知' });
    }
    const result = await sendPushToSubscriptions(adminDb, subs, {
      title: '明德田徑｜通知測試成功',
      body: '這支手機已成功開啟推播通知，之後將即時收到回報與賽務提醒！',
      url: isAthlete ? '/athlete/today' : '/coach/overview',
      tag: 'mdjh-test-push',
    });
    return respond(200, { ok: result.ok, ...result });
  }

  return respond(400, { ok: false, error: `不支援的操作：${action}` });
}
