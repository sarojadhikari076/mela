import type { Manifest } from '@ticketpulse/contracts';

const VERSION = 'tp1';

const imported = new Map<string, Promise<CryptoKey>>();

function fromBase64Url(text: string): Uint8Array<ArrayBuffer> {
  const base64 = text.replaceAll('-', '+').replaceAll('_', '/');
  const binary = atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, '='));

  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

function importKey(publicKey: string): Promise<CryptoKey> {
  let key = imported.get(publicKey);

  if (!key) {
    key = crypto.subtle.importKey('spki', fromBase64Url(publicKey), { name: 'Ed25519' }, false, [
      'verify',
    ]);
    imported.set(publicKey, key);
  }

  return key;
}

/**
 * The same check the API makes: `tp1.<ticket>.<key>.<signature>`, signed with Ed25519. Only public
 * keys are on the device, so a lost phone can check tickets but never make one. Null if it fails.
 */
export async function ticketIdFrom(
  credential: string,
  keys: Manifest['keys'],
): Promise<string | null> {
  const [version, ticketId, keyId, signature, ...rest] = credential.split('.');
  const publicKey = keys.find((key) => key.keyId === keyId)?.publicKey;

  if (version !== VERSION || !ticketId || !keyId || !signature || rest.length > 0 || !publicKey) {
    return null;
  }

  try {
    const isGenuine = await crypto.subtle.verify(
      { name: 'Ed25519' },
      await importKey(publicKey),
      fromBase64Url(signature),
      new TextEncoder().encode(`${VERSION}.${ticketId}.${keyId}`),
    );

    return isGenuine ? ticketId : null;
  } catch {
    return null;
  }
}
