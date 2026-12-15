import webpush from 'web-push';
import { getEnvVar } from './cryptoBox.mjs';

export function getVapidConfig() {
  const publicKey = String(getEnvVar('VAPID_PUBLIC_KEY') || getEnvVar('VITE_VAPID_PUBLIC_KEY') || '').trim();
  const privateKey = String(getEnvVar('VAPID_PRIVATE_KEY') || '').trim();
  const subject = String(getEnvVar('VAPID_SUBJECT') || 'mailto:mdjh-track@chiachengtrainingplan.netlify.app').trim();
  return {
    publicKey,
    privateKey,
    subject,
    configured: Boolean(publicKey && privateKey),
  };
}

export function todayTaipeiServer() {
  const now = new Date();
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Taipei',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return fmt.format(now);
}

/**
 * 批次發送 Web Push 通知並自動清理已失效（HTTP 404 / 410）之訂閱端點
 */
export async function sendPushToSubscriptions(adminDb, subscriptions = [], payload = {}) {
  const cfg = getVapidConfig();
  if (!cfg.configured) {
    return { ok: false, error: '尚未於 Netlify 設定 VAPID_PUBLIC_KEY 與 VAPID_PRIVATE_KEY', sent: 0, failed: 0, cleaned: 0 };
  }

  webpush.setVapidDetails(cfg.subject, cfg.publicKey, cfg.privateKey);

  const bodyStr = JSON.stringify({
    title: String(payload.title || '明德田徑訓練系統').slice(0, 80),
    body: String(payload.body || '').slice(0, 240),
    url: String(payload.url || '/athlete/today'),
    tag: String(payload.tag || 'mdjh-push'),
  });

  let sent = 0;
  let failed = 0;
  const expiredEndpoints = [];

  await Promise.all(
    (subscriptions || []).map(async (sub) => {
      if (!sub?.endpoint || !sub?.p256dh || !sub?.auth) return;
      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.p256dh, auth: sub.auth },
          },
          bodyStr,
          { TTL: 3600 }
        );
        sent += 1;
      } catch (err) {
        const status = Number(err?.statusCode || 0);
        if (status === 404 || status === 410) {
          expiredEndpoints.push(sub.endpoint);
        } else {
          failed += 1;
        }
      }
    })
  );

  let cleaned = 0;
  if (expiredEndpoints.length > 0 && adminDb) {
    try {
      await adminDb.from('push_subscriptions').delete().in('endpoint', expiredEndpoints);
      cleaned = expiredEndpoints.length;
    } catch {
      // ignore cleanup failure
    }
  }

  return { ok: true, sent, failed, cleaned };
}
