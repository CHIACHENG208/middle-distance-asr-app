import crypto from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  detectPushSupport,
  urlBase64ToUint8Array,
} from '../pushNotificationService';
import {
  buildVapidAuthHeader,
  encryptWebPushPayload,
} from '../../../netlify/functions/_lib/webPushHelper.mjs';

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

  it('原生 node:crypto VAPID ES256 簽章與 RFC 8291 aes128gcm 端對端加解密完全相符', () => {
    const b64u = (buf) =>
      Buffer.from(buf).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');

    // 1. 產生 VAPID P-256 金鑰對並驗證 ES256 JWT 簽章
    const vapidEcdh = crypto.createECDH('prime256v1');
    const vapidPub = vapidEcdh.generateKeys();
    // Node 會省略私鑰開頭的 0，約 1/256 的機率不足 32 bytes；補回來，測試才不會偶爾失敗
    const rawPriv = vapidEcdh.getPrivateKey();
    const vapidPriv = Buffer.concat([Buffer.alloc(32 - rawPriv.length), rawPriv]);
    const { jwt, authorization } = buildVapidAuthHeader('https://web.push.apple.com/test-sub', {
      subject: 'mailto:test@example.com',
      publicKey: b64u(vapidPub),
      privateKey: b64u(vapidPriv),
      nowSec: 1700000000,
    });
    expect(authorization.startsWith('vapid t=')).toBe(true);
    const [h, p, s] = jwt.split('.');
    const vapidPubKeyObj = crypto.createPublicKey({
      key: { kty: 'EC', crv: 'P-256', x: b64u(vapidPub.subarray(1, 33)), y: b64u(vapidPub.subarray(33, 65)) },
      format: 'jwk',
    });
    const sigBuf = Buffer.from(s.replace(/-/g, '+').replace(/_/g, '/'), 'base64');
    expect(
      crypto.verify('sha256', Buffer.from(`${h}.${p}`), { key: vapidPubKeyObj, dsaEncoding: 'ieee-p1363' }, sigBuf)
    ).toBe(true);

    // 2. 產生訂閱裝置金鑰對，加密中文 JSON 後依 RFC 8291 反向解密比對
    const uaEcdh = crypto.createECDH('prime256v1');
    const uaPub = uaEcdh.generateKeys();
    const authSecret = crypto.randomBytes(16);
    const sample = JSON.stringify({ title: '明德田徑測試', body: '下午 4 點重訓室集合' });

    const packet = encryptWebPushPayload(sample, b64u(uaPub), b64u(authSecret));
    const salt = packet.subarray(0, 16);
    const rs = packet.readUInt32BE(16);
    const idLen = packet[20];
    const asPub = packet.subarray(21, 21 + idLen);
    const ciphertext = packet.subarray(21 + idLen, packet.length - 16);
    const tag = packet.subarray(packet.length - 16);

    expect(rs).toBe(4096);
    expect(idLen).toBe(65);

    const shared = uaEcdh.computeSecret(asPub);
    const keyInfo = Buffer.concat([Buffer.from('WebPush: info\0'), uaPub, asPub]);
    const ikm = Buffer.from(crypto.hkdfSync('sha256', shared, authSecret, keyInfo, 32));
    const cek = Buffer.from(crypto.hkdfSync('sha256', ikm, salt, Buffer.from('Content-Encoding: aes128gcm\0'), 16));
    const nonce = Buffer.from(crypto.hkdfSync('sha256', ikm, salt, Buffer.from('Content-Encoding: nonce\0'), 12));
    const decipher = crypto.createDecipheriv('aes-128-gcm', cek, nonce);
    decipher.setAuthTag(tag);
    const plainPadded = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
    expect(plainPadded[plainPadded.length - 1]).toBe(0x02);
    expect(plainPadded.subarray(0, plainPadded.length - 1).toString('utf8')).toBe(sample);
  });
});
