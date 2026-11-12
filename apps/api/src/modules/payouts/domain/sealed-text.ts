import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from 'node:crypto';

const VERSION = 'v1';
const ALGORITHM = 'aes-256-gcm';
const KEY_BYTES = 32;
const IV_BYTES = 12;
const TAG_BYTES = 16;

/**
 * A key for one purpose, derived from the server's secret with HKDF (RFC 5869), so a key that seals
 * bank accounts can never be used for, or recovered from, anything else the secret signs.
 */
export function deriveKey(secret: string, purpose: string): Buffer {
  return Buffer.from(hkdfSync('sha256', secret, 'mela', `mela:${purpose}`, KEY_BYTES));
}

/**
 * Authenticated encryption for a short secret at rest (decision 464): AES-256-GCM with a fresh
 * 96-bit nonce each time, and `context` as associated data, so a sealed value copied onto another
 * organisation's row fails to open rather than opening as theirs. The result names its version,
 * so the scheme can change without guessing what an old row is.
 */
export function seal(key: Buffer, plaintext: string, context: string): string {
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(ALGORITHM, key, iv, { authTagLength: TAG_BYTES });

  cipher.setAAD(Buffer.from(context));

  const body = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);

  return [VERSION, iv, cipher.getAuthTag(), body]
    .map((part) => (typeof part === 'string' ? part : part.toString('base64url')))
    .join('.');
}

/** Throws on anything tampered with, sealed under another key, or for another context. */
export function open(key: Buffer, sealed: string, context: string): string {
  const [version, iv, tag, body, ...rest] = sealed.split('.');

  if (version !== VERSION || !iv || !tag || body === undefined || rest.length > 0) {
    throw new Error('Not a sealed value this server can open.');
  }

  const decipher = createDecipheriv(ALGORITHM, key, Buffer.from(iv, 'base64url'), {
    authTagLength: TAG_BYTES,
  });

  decipher.setAAD(Buffer.from(context));
  decipher.setAuthTag(Buffer.from(tag, 'base64url'));

  return Buffer.concat([
    decipher.update(Buffer.from(body, 'base64url')),
    decipher.final(),
  ]).toString('utf8');
}
