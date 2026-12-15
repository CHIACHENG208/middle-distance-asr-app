import { describe, expect, it } from 'vitest';
import {
  detectPushSupport,
  urlBase64ToUint8Array,
} from '../pushNotificationService';

describe('PWA Web Push 工具與支援度偵測', () => {
  it('urlBase64ToUint8Array 正確轉換 Base64URL VAPID 公鑰', () => {
    // "Hello" -> "SGVsbG8" (Base64URL without padding)
    const bytes = urlBase64ToUint8Array('SGVsbG8');
    expect(bytes).toBeInstanceOf(Uint8Array);
    expect(Array.from(bytes)).toEqual([72, 101, 108, 108, 111]);
  });

  it('iPhone Safari 未加入主畫面時回報 ios_needs_home_screen', () => {
    const res = detectPushSupport({
      window: { matchMedia: () => ({ matches: false }) },
      navigator: {
        userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X)',
        standalone: false,
      },
    });
    expect(res.supported).toBe(false);
    expect(res.needsIosInstall).toBe(true);
    expect(res.reason).toBe('ios_needs_home_screen');
  });

  it('iPhone 已加入主畫面（standalone）且具備 API 時回報 supported', () => {
    const res = detectPushSupport({
      window: {
        PushManager: {},
        Notification: { permission: 'default' },
        matchMedia: () => ({ matches: true }),
      },
      navigator: {
        userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X)',
        standalone: true,
        serviceWorker: {},
      },
    });
    expect(res.supported).toBe(true);
    expect(res.needsIosInstall).toBe(false);
  });

  it('Android Chrome 具備 ServiceWorker / PushManager / Notification 時回報 supported', () => {
    const res = detectPushSupport({
      window: {
        PushManager: {},
        Notification: { permission: 'granted' },
        matchMedia: () => ({ matches: false }),
      },
      navigator: {
        userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) Chrome/125.0',
        serviceWorker: {},
      },
    });
    expect(res.supported).toBe(true);
    expect(res.permission).toBe('granted');
  });
});
