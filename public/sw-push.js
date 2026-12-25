/* global self, clients */
// 明德田徑 PWA Web Push 推播接收與點擊導向監聽器（由 Workbox sw.js importScripts 載入）

self.addEventListener('push', (event) => {
  let payload = {
    title: '明德田徑訓練系統',
    body: '您有一則新的訓練或賽事通知',
    url: '/athlete/today',
    tag: 'mdjh-push',
  };

  try {
    if (event.data) {
      const parsed = event.data.json();
      if (parsed && typeof parsed === 'object') {
        payload = { ...payload, ...parsed };
      }
    }
  } catch {
    try {
      const text = event.data?.text?.();
      if (text) payload.body = text;
    } catch {
      // ignore malformed payload
    }
  }

  const options = {
    body: String(payload.body || ''),
    icon: '/pwa-192x192.png',
    badge: '/push-badge-96.png',
    tag: String(payload.tag || 'mdjh-push'),
    renotify: true,
    data: {
      url: String(payload.url || '/athlete/today'),
    },
  };

  event.waitUntil(self.registration.showNotification(String(payload.title || '明德田徑'), options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = event.notification?.data?.url || '/athlete/today';

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      for (const client of windowClients) {
        if ('focus' in client) {
          client.focus();
          if ('navigate' in client) {
            return client.navigate(targetUrl).catch(() => client);
          }
          return client;
        }
      }
      if (clients.openWindow) {
        return clients.openWindow(targetUrl);
      }
      return undefined;
    })
  );
});
