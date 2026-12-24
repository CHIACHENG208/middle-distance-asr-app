/**
 * 零外部套件依賴之標準 Web Push 發送核心（100% 原生 node:crypto + fetch）
 * 實作：
 * - RFC 8292：VAPID ES256 JWT 認證（支援 Apple APNs / Google FCM / Mozilla Autopush）
 * - RFC 8291 + RFC 8188：aes128gcm 端對端內容加密
 *
 * 徹底移除 CommonJS `web-push` 套件，避免 Netlify Node 24 ESM 發生 HTTP 502 SyntaxError。
 */
import crypto from 'node:crypto';
import { getEnvVar } from './cryptoBox.mjs';

function b64UrlEncode(buf) {
  return Buffer.from(buf)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

function b64UrlDecode(str) {
  const clean = String(str || '').trim().replace(/-/g, '+').replace(/_/g, '/');
  const pad = '='.repeat((4 - (clean.length % 4)) % 4);
  return Buffer.from(clean + pad, 'base64');
}

export function getVapidConfig() {
  const publicKey = String(
    getEnvVar('VAPID_PUBLIC_KEY') || getEnvVar('VITE_VAPID_PUBLIC_KEY') || ''
  ).trim();
  const privateKey = String(getEnvVar('VAPID_PRIVATE_KEY') || '').trim();
  const subject = String(
    getEnvVar('VAPID_SUBJECT') || 'mailto:mdjh-track@chiachengtrainingplan.netlify.app'
  ).trim();
  return {
    publicKey,
    privateKey,
    subject,
    configured: Boolean(publicKey && privateKey),
  };
}

/**
 * 今天真的回報過的選手。只有手錶紀錄不算，補上吃力程度才算；教練補登的不算。
 * 和畫面上「沒回報」同一條規則（src/features/checkin/reportedLog.js），改的時候兩邊一起改。
 */
export function reportedAthleteIds(rows) {
  return new Set(
    (rows || [])
      .filter((r) => r.source === 'Manual' || (r.source !== '手動登錄' && r.cr10 !== null && r.cr10 !== undefined))
      .map((r) => r.athlete_id)
  );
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
 * 依 RFC 8292 簽發 VAPID ES256 JWT 與 Authorization 標頭
 */
export function buildVapidAuthHeader(endpoint, { subject, publicKey, privateKey, nowSec } = {}) {
  const pubBuf = b64UrlDecode(publicKey);
  const privBuf = b64UrlDecode(privateKey);
  if (pubBuf.length !== 65 || pubBuf[0] !== 0x04) {
    throw new Error('VAPID_PUBLIC_KEY 格式錯誤（需為未壓縮 P-256 公鑰）');
  }
  if (privBuf.length !== 32) {
    throw new Error('VAPID_PRIVATE_KEY 格式錯誤（需為 32 bytes P-256 私鑰）');
  }

  const x = b64UrlEncode(pubBuf.subarray(1, 33));
  const y = b64UrlEncode(pubBuf.subarray(33, 65));
  const d = b64UrlEncode(privBuf);

  const keyObj = crypto.createPrivateKey({
    key: { kty: 'EC', crv: 'P-256', x, y, d },
    format: 'jwk',
  });

  const aud = new URL(endpoint).origin;
  const exp = Math.floor(nowSec ?? Date.now() / 1000) + 12 * 3600;
  const headerB64 = b64UrlEncode(JSON.stringify({ typ: 'JWT', alg: 'ES256' }));
  const payloadB64 = b64UrlEncode(JSON.stringify({ aud, exp, sub: subject }));
  const signingInput = `${headerB64}.${payloadB64}`;

  const sig = crypto.sign('sha256', Buffer.from(signingInput, 'utf8'), {
    key: keyObj,
    dsaEncoding: 'ieee-p1363',
  });
  const jwt = `${signingInput}.${b64UrlEncode(sig)}`;

  return {
    jwt,
    authorization: `vapid t=${jwt}, k=${b64UrlEncode(pubBuf)}`,
  };
}

/**
 * 依 RFC 8291 + RFC 8188 (aes128gcm) 加密 Web Push 訊息內容
 */
export function encryptWebPushPayload(plaintext, userPublicKeyB64Url, userAuthB64Url) {
  const uaPublic = b64UrlDecode(userPublicKeyB64Url);
  const authSecret = b64UrlDecode(userAuthB64Url);
  if (uaPublic.length !== 65 || uaPublic[0] !== 0x04) {
    throw new Error('無效的訂閱端點公鑰 (p256dh)');
  }
  if (authSecret.length < 16) {
    throw new Error('無效的訂閱端點認證密鑰 (auth)');
  }

  const salt = crypto.randomBytes(16);
  const localEcdh = crypto.createECDH('prime256v1');
  const asPublic = localEcdh.generateKeys(); // 65 bytes uncompressed (0x04 || x || y)
  const ecdhSecret = localEcdh.computeSecret(uaPublic);

  // RFC 8291 Section 3.3: IKM = HKDF(salt=auth_secret, ikm=ecdh_secret, info="WebPush: info\0" || ua_public || as_public, L=32)
  const keyInfo = Buffer.concat([Buffer.from('WebPush: info\0', 'utf8'), uaPublic, asPublic]);
  const ikm = Buffer.from(crypto.hkdfSync('sha256', ecdhSecret, authSecret, keyInfo, 32));

  // RFC 8291 Section 3.4 / RFC 8188: CEK (16 bytes) & Nonce (12 bytes)
  const cek = Buffer.from(
    crypto.hkdfSync('sha256', ikm, salt, Buffer.from('Content-Encoding: aes128gcm\0', 'utf8'), 16)
  );
  const nonce = Buffer.from(
    crypto.hkdfSync('sha256', ikm, salt, Buffer.from('Content-Encoding: nonce\0', 'utf8'), 12)
  );

  // RFC 8188 final record delimiter = 0x02
  const paddedPlaintext = Buffer.concat([Buffer.from(String(plaintext || ''), 'utf8'), Buffer.from([0x02])]);
  const cipher = crypto.createCipheriv('aes-128-gcm', cek, nonce);
  const encrypted = Buffer.concat([cipher.update(paddedPlaintext), cipher.final()]);
  const authTag = cipher.getAuthTag();

  // RFC 8188 header: salt(16) || rs(4, big-endian) || idlen(1) || keyid(asPublic, 65)
  const rsBuf = Buffer.alloc(4);
  rsBuf.writeUInt32BE(4096, 0);
  const idLenBuf = Buffer.from([asPublic.length]);
  const header = Buffer.concat([salt, rsBuf, idLenBuf, asPublic]);

  return Buffer.concat([header, encrypted, authTag]);
}

/**
 * 單筆發送 Web Push 通知
 */
async function sendSinglePush(sub, bodyStr, cfg) {
  const { authorization } = buildVapidAuthHeader(sub.endpoint, cfg);
  const encryptedBody = encryptWebPushPayload(bodyStr, sub.p256dh, sub.auth);

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 10_000);
  try {
    const res = await fetch(sub.endpoint, {
      method: 'POST',
      headers: {
        Authorization: authorization,
        'Content-Encoding': 'aes128gcm',
        'Content-Type': 'application/octet-stream',
        TTL: '3600',
        Urgency: 'high',
      },
      body: encryptedBody,
      signal: ctrl.signal,
    });
    if (res.ok) return { ok: true, statusCode: res.status };
    const errText = await res.text().catch(() => '');
    return {
      ok: false,
      statusCode: res.status,
      error: errText.slice(0, 160) || `HTTP ${res.status}`,
    };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * 批次發送 Web Push 通知並自動清理已失效（HTTP 404 / 410）之訂閱端點
 */
export async function sendPushToSubscriptions(adminDb, subscriptions = [], payload = {}) {
  const cfg = getVapidConfig();
  if (!cfg.configured) {
    return {
      ok: false,
      error: '尚未於 Netlify 設定 VAPID_PUBLIC_KEY 與 VAPID_PRIVATE_KEY',
      sent: 0,
      failed: 0,
      cleaned: 0,
    };
  }

  const bodyStr = JSON.stringify({
    title: String(payload.title || '明德田徑訓練系統').slice(0, 80),
    body: String(payload.body || '').slice(0, 240),
    url: String(payload.url || '/athlete/today'),
    tag: String(payload.tag || 'mdjh-push'),
  });

  let sent = 0;
  let failed = 0;
  let lastError = '';
  const expiredEndpoints = [];

  await Promise.all(
    (subscriptions || []).map(async (sub) => {
      if (!sub?.endpoint || !sub?.p256dh || !sub?.auth) return;
      try {
        const res = await sendSinglePush(sub, bodyStr, cfg);
        if (res.ok) {
          sent += 1;
        } else if (res.statusCode === 404 || res.statusCode === 410) {
          expiredEndpoints.push(sub.endpoint);
        } else {
          failed += 1;
          lastError = res.error || `HTTP ${res.statusCode}`;
        }
      } catch (err) {
        failed += 1;
        lastError = err?.message || '推播連線失敗';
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

  return {
    ok: sent > 0 || failed === 0,
    sent,
    failed,
    cleaned,
    ...(lastError && sent === 0 ? { error: `推播服務回應異常：${lastError}` } : {}),
  };
}
