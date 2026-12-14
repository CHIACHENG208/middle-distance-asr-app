import crypto from 'node:crypto';

export function getEnvVar(key) {
  return (globalThis.Netlify?.env?.get?.(key) ?? process.env[key] ?? '').trim();
}

function getKeyBuffer(version = 1) {
  const hex = getEnvVar(`SECRETS_ENCRYPTION_KEY_V${version}`);
  if (!hex || hex.length !== 64 || !/^[0-9a-fA-F]{64}$/.test(hex)) {
    throw new Error(`Missing or invalid SECRETS_ENCRYPTION_KEY_V${version}`);
  }
  return Buffer.from(hex, 'hex');
}

export function encryptSecret(plainText, keyVersion = 1) {
  const key = getKeyBuffer(keyVersion);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(String(plainText), 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return {
    cipher_text: encrypted.toString('base64'),
    iv_b64: iv.toString('base64'),
    auth_tag_b64: authTag.toString('base64'),
    key_version: keyVersion,
  };
}

export function decryptSecret({ cipher_text, iv_b64, auth_tag_b64, key_version = 1 }) {
  const key = getKeyBuffer(key_version);
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(iv_b64, 'base64'));
  decipher.setAuthTag(Buffer.from(auth_tag_b64, 'base64'));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(cipher_text, 'base64')),
    decipher.final(),
  ]);
  return decrypted.toString('utf8');
}

export function hmacDerive(pepperEnvName, payload) {
  const pepper = getEnvVar(pepperEnvName);
  if (!pepper || pepper.length < 32) {
    throw new Error(`Missing or weak ${pepperEnvName}`);
  }
  return crypto.createHmac('sha256', pepper).update(String(payload)).digest('hex');
}
