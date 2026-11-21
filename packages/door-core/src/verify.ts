import type { Manifest } from '@mela/contracts';
import { ed25519 } from '@noble/curves/ed25519.js';

const VERSION = 'tp1';

/** An Ed25519 key as the API exports it: SubjectPublicKeyInfo, DER, then the 32 bytes of the key. */
const SPKI_PREFIX = [0x30, 0x2a, 0x30, 0x05, 0x06, 0x03, 0x2b, 0x65, 0x70, 0x03, 0x21, 0x00];
const KEY_LENGTH = 32;

function fromBase64Url(text: string): Uint8Array {
  const base64 = text.replaceAll('-', '+').replaceAll('_', '/');
  const binary = atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, '='));

  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

/** The key's own 32 bytes, read once per key, or null for anything that isn't an Ed25519 key. */
const rawKeys = new Map<string, Uint8Array | null>();

function rawKeyOf(publicKey: string): Uint8Array | null {
  if (!rawKeys.has(publicKey)) {
    let raw: Uint8Array | null = null;

    try {
      const der = fromBase64Url(publicKey);
      const isEd25519 =
        der.length === SPKI_PREFIX.length + KEY_LENGTH &&
        SPKI_PREFIX.every((byte, index) => der[index] === byte);

      raw = isEd25519 ? der.slice(SPKI_PREFIX.length) : null;
    } catch {
      raw = null;
    }

    rawKeys.set(publicKey, raw);
  }

  return rawKeys.get(publicKey) ?? null;
}

/**
 * The same check the API makes: `tp1.<ticket>.<key>.<signature>`, signed with Ed25519, held to RFC
 * 8032 as Node's crypto holds it. Only public keys are on the device, so a lost phone can check
 * tickets but never make one. `@noble/curves` rather than WebCrypto, which Hermes doesn't have, so
 * the web door and Mela Business check alike (decision 971). Null if it fails.
 */
export function ticketIdFrom(credential: string, keys: Manifest['keys']): string | null {
  const [version, ticketId, keyId, signature, ...rest] = credential.split('.');
  const publicKey = keys.find((key) => key.keyId === keyId)?.publicKey;
  const rawKey = publicKey === undefined ? null : rawKeyOf(publicKey);

  if (version !== VERSION || !ticketId || !keyId || !signature || rest.length > 0 || !rawKey) {
    return null;
  }

  try {
    const isGenuine = ed25519.verify(
      fromBase64Url(signature),
      new TextEncoder().encode(`${VERSION}.${ticketId}.${keyId}`),
      rawKey,
      { zip215: false },
    );

    return isGenuine ? ticketId : null;
  } catch {
    return null;
  }
}
