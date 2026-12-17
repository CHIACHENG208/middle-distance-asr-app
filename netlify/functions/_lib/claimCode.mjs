import crypto from 'node:crypto';
import { hmacDerive } from './cryptoBox.mjs';

// 開通碼：平常是學號，沒有學號由教練自訂。只存加鹽後的雜湊，任何人都查不回原本的學號。

/** 全形轉半形、去空白、英文轉大寫；格式不符回傳 null */
export function normalizeClaimCode(raw) {
  const code = String(raw ?? '').normalize('NFKC').replace(/[\s-]/g, '').toUpperCase();
  return /^[A-Z0-9]{4,20}$/.test(code) ? code : null;
}

export function hashClaimCode(athleteId, code) {
  return hmacDerive('ATHLETE_AUTH_PEPPER', `claim:${athleteId}:${code}`);
}

export function claimCodeMatches(athleteId, code, storedHash) {
  const a = Buffer.from(hashClaimCode(athleteId, code), 'utf8');
  const b = Buffer.from(String(storedHash || ''), 'utf8');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
