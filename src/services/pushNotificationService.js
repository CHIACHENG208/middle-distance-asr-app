import { callProtectedApi } from './supabaseClient';

/** 將 VAPID Base64URL 公鑰轉為 PushManager.subscribe 所需之 Uint8Array */
export function urlBase64ToUint8Array(base64String) {
  const clean = String(base64String || '').trim();
  const padding = '='.repeat((4 - (clean.length % 4)) % 4);
  const base64 = (clean + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData =
    typeof atob === 'function'
      ? atob(base64)
      : Buffer.from(base64, 'base64').toString('binary');
  const output = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i += 1) {
    output[i] = rawData.charCodeAt(i);
  }
  return output;
}

/** 偵測目前裝置與瀏覽器的 Web Push 推播支援狀態（純函式可測） */
export function detectPushSupport(env = {}) {
  const win = env.window ?? (typeof window !== 'undefined' ? window : null);
  const nav = env.navigator ?? (typeof navigator !== 'undefined' ? navigator : null);
  if (!win || !nav) {
    return { supported: false, reason: 'ssr', needsIosInstall: false, permission: 'default' };
  }

  const ua = String(nav.userAgent || '');
  const isIos = /iphone|ipad|ipod/i.test(ua);
  const isStandalone = Boolean(
    nav.standalone || win.matchMedia?.('(display-mode: standalone)')?.matches
  );

  if (isIos && !isStandalone) {
    return {
      supported: false,
      reason: 'ios_needs_home_screen',
      needsIosInstall: true,
      permission: 'default',
    };
  }

  const hasApis = Boolean(
    'serviceWorker' in nav && 'PushManager' in win && 'Notification' in win
  );
  if (!hasApis) {
    return {
      supported: false,
      reason: 'browser_unsupported',
      needsIosInstall: false,
      permission: 'default',
    };
  }

  return {
    supported: true,
    reason: 'ok',
    needsIosInstall: false,
    permission: win.Notification?.permission || 'default',
  };
}

export async function fetchPushStatus() {
  const res = await callProtectedApi('/api/push-subscribe', { action: 'status' });
  if (!res.ok) {
    throw new Error(res.data?.error || '無法讀取推播狀態');
  }
  return res.data;
}

export async function getCurrentBrowserSubscription() {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return null;
  const reg = await navigator.serviceWorker.ready;
  return reg.pushManager.getSubscription();
}

export async function subscribeBrowserPush(publicKey) {
  const support = detectPushSupport();
  if (!support.supported) {
    throw new Error(
      support.needsIosInstall
        ? '請先點 Safari 下方「分享 → 加入主畫面」，再從桌面圖示開啟即可啟用通知'
        : '此瀏覽器不支援手機推播通知'
    );
  }

  const permission = await window.Notification.requestPermission();
  if (permission !== 'granted') {
    throw new Error('尚未允許通知權限，請至瀏覽器或手機設定開啟通知');
  }

  const reg = await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (!sub) {
    sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(publicKey),
    });
  }

  const res = await callProtectedApi('/api/push-subscribe', {
    action: 'subscribe',
    subscription: sub.toJSON(),
  });
  if (!res.ok) {
    throw new Error(res.data?.error || '儲存推播訂閱失敗');
  }
  return sub;
}

export async function unsubscribeBrowserPush() {
  const sub = await getCurrentBrowserSubscription();
  const endpoint = sub?.endpoint || '';
  if (sub) {
    await sub.unsubscribe().catch(() => {}); // 瀏覽器端退訂失敗仍繼續清除雲端訂閱紀錄
  }
  if (endpoint) {
    await callProtectedApi('/api/push-subscribe', {
      action: 'unsubscribe',
      endpoint,
    });
  }
  return true;
}

export async function sendSelfTestPush() {
  const res = await callProtectedApi('/api/push-subscribe', { action: 'send_test' });
  if (!res.ok) {
    throw new Error(res.data?.error || '測試通知發送失敗');
  }
  return res.data;
}

export async function coachFetchPushSummary({ groupId = 'all' } = {}) {
  const res = await callProtectedApi('/api/push-send', {
    action: 'team_summary',
    groupId,
  });
  if (!res.ok) {
    throw new Error(res.data?.error || '無法讀取全隊推播狀態');
  }
  return res.data;
}

export async function coachRemindUncheckedPush({ groupId = 'all', title, body } = {}) {
  const res = await callProtectedApi('/api/push-send', {
    action: 'remind_unchecked',
    groupId,
    ...(title ? { title } : {}),
    ...(body ? { body } : {}),
  });
  if (!res.ok) {
    throw new Error(res.data?.error || '發送推播提醒失敗');
  }
  return res.data;
}

export async function coachBroadcastPush({
  title,
  body,
  url = '/athlete/today',
  groupId = 'all',
  athleteIds,
  includeSelf = true,
} = {}) {
  const res = await callProtectedApi('/api/push-send', {
    action: 'broadcast',
    title,
    body,
    url,
    groupId,
    includeSelf,
    ...(Array.isArray(athleteIds) ? { athleteIds } : {}),
  });
  if (!res.ok) {
    throw new Error(res.data?.error || '發送團隊推播失敗');
  }
  return res.data;
}
