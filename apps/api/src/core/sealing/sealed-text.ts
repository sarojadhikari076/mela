import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from 'node:crypto';

const ALGORITHM = 'aes-256-gcm';
const KEY_BYTES = 32;
const IV_BYTES = 12;
const TAG_BYTES = 16;
const KEY_ID = /^[a-z0-9-]{1,32}$/;

/** One key of the ring: the id written into every value it seals, and its 32 bytes. */
export type SealKey = { id: string; key: Buffer };

/**
 * What seals and opens values at rest (decision 809). New values go under the first key, written
 * `v2.<id>.…`; every key in the ring opens what it sealed, so putting a new key first rotates with
 * no gap. `legacy` is the key derived from the server's secret, which sealed every `v1.` value
 * and still seals new ones while the ring is empty.
 */
export type SealKeyRing = { keys: readonly SealKey[]; legacy: Buffer };

/**
 * A key for one purpose, derived from the server's secret with HKDF (RFC 5869), so a key that seals
 * bank accounts can never be used for, or recovered from, anything else the secret signs.
 */
export function deriveKey(secret: string, purpose: string): Buffer {
  return Buffer.from(hkdfSync('sha256', secret, 'mela', `mela:${purpose}`, KEY_BYTES));
}

/**
 * The same ring, for another purpose (decision 954): each of its keys, and the server's secret,
 * passed through HKDF with the purpose, so a value sealed for one purpose never opens for another,
 * while the key ids, rotation by putting a new key first, and re-sealing all work unchanged. One
 * `PAYOUT_SEAL_KEYS` ring to keep and rotate, whatever it seals.
 */
export function ringFor(secret: string, keys: string | undefined, purpose: string): SealKeyRing {
  return {
    keys: parseSealKeys(keys).map(({ id, key }) => ({
      id,
      key: Buffer.from(hkdfSync('sha256', key, 'mela', `mela:${purpose}`, KEY_BYTES)),
    })),
    legacy: deriveKey(secret, purpose),
  };
}

/**
 * The ring's own keys from the environment: `id:base64` pairs, comma-separated, newest first.
 * Throws on anything else, so a typo stops the boot rather than sealing under a key nobody kept.
 */
export function parseSealKeys(text: string | undefined): SealKey[] {
  const pairs = (text ?? '')
    .split(',')
    .map((pair) => pair.trim())
    .filter(Boolean);
  const keys = pairs.map((pair) => {
    const [id = '', encoded = '', ...rest] = pair.split(':');
    const key = Buffer.from(encoded, 'base64');

    if (!KEY_ID.test(id) || key.length !== KEY_BYTES || rest.length > 0) {
      throw new Error(`A seal key must read id:base64 of ${String(KEY_BYTES)} bytes.`);
    }

    return { id, key };
  });

  if (new Set(keys.map(({ id }) => id)).size !== keys.length) {
    throw new Error('Each seal key needs its own id.');
  }

  return keys;
}

function encrypt(key: Buffer, plaintext: string, context: string): string[] {
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(ALGORITHM, key, iv, { authTagLength: TAG_BYTES });

  cipher.setAAD(Buffer.from(context));

  const body = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);

  return [iv, cipher.getAuthTag(), body].map((part) => part.toString('base64url'));
}

function decrypt(key: Buffer, [iv, tag, body]: string[], context: string): string {
  const decipher = createDecipheriv(ALGORITHM, key, Buffer.from(iv ?? '', 'base64url'), {
    authTagLength: TAG_BYTES,
  });

  decipher.setAAD(Buffer.from(context));
  decipher.setAuthTag(Buffer.from(tag ?? '', 'base64url'));

  return Buffer.concat([
    decipher.update(Buffer.from(body ?? '', 'base64url')),
    decipher.final(),
  ]).toString('utf8');
}

/**
 * Authenticated encryption for a short secret at rest (decision 464): AES-256-GCM with a fresh
 * 96-bit nonce each time, and `context` as associated data, so a sealed value copied onto another
 * organisation's row fails to open rather than opening as theirs. The result names its version
 * and, from `v2`, its key, so neither has to be guessed.
 */
export function seal(ring: SealKeyRing, plaintext: string, context: string): string {
  const [current] = ring.keys;

  return current
    ? ['v2', current.id, ...encrypt(current.key, plaintext, context)].join('.')
    : ['v1', ...encrypt(ring.legacy, plaintext, context)].join('.');
}

/** Throws on anything tampered with, sealed under a key the ring lacks, or for another context. */
export function open(ring: SealKeyRing, sealed: string, context: string): string {
  const [version, ...parts] = sealed.split('.');

  if (version === 'v1' && parts.length === 3) {
    return decrypt(ring.legacy, parts, context);
  }

  if (version === 'v2' && parts.length === 4) {
    const [id, ...rest] = parts;
    const key = ring.keys.find((candidate) => candidate.id === id);

    if (!key) {
      throw new Error(`Sealed under key ${String(id)}, which this server doesn't hold.`);
    }

    return decrypt(key.key, rest, context);
  }

  throw new Error('Not a sealed value this server can open.');
}

/** Whether a value is sealed the way `seal` would seal it now, so re-sealing can leave it. */
export function isCurrent(ring: SealKeyRing, sealed: string): boolean {
  const [current] = ring.keys;

  return current ? sealed.startsWith(`v2.${current.id}.`) : sealed.startsWith('v1.');
}
