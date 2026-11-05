import { createPrivateKey, createPublicKey, hkdfSync, sign, verify } from 'node:crypto';

const VERSION = 'tp1';
const SEED_BYTES = 32;
/** The fixed start of a PKCS#8 Ed25519 key. The last 32 bytes are the seed. */
const PKCS8_PREFIX = Buffer.from('302e020100300506032b657004220420', 'hex');

export const CURRENT_KEY_ID = 'k1';

/** Worked out rather than stored, so a database backup can't forge a ticket. */
function privateKeyFor(secret: string, eventId: string, keyId: string) {
  const seed = hkdfSync('sha256', secret, eventId, `ticket-signing:${keyId}`, SEED_BYTES);

  return createPrivateKey({
    key: Buffer.concat([PKCS8_PREFIX, Buffer.from(seed)]),
    format: 'der',
    type: 'pkcs8',
  });
}

/** What the scanner holds, so it can check a ticket with no network. */
export function publicKeyFor(secret: string, eventId: string, keyId: string): string {
  return createPublicKey(privateKeyFor(secret, eventId, keyId))
    .export({ format: 'der', type: 'spki' })
    .toString('base64url');
}

function message(ticketId: string, keyId: string): Buffer {
  return Buffer.from(`${VERSION}.${ticketId}.${keyId}`);
}

type SignTicketArgs = { eventId: string; ticketId: string; keyId: string };

export function signTicket(secret: string, { eventId, ticketId, keyId }: SignTicketArgs): string {
  const signature = sign(null, message(ticketId, keyId), privateKeyFor(secret, eventId, keyId));

  return `${VERSION}.${ticketId}.${keyId}.${signature.toString('base64url')}`;
}

/** The credential's ticket id if it's genuine, otherwise null. */
export function verifyTicket(credential: string, publicKey: string): string | null {
  const [version, ticketId, keyId, signature, ...rest] = credential.split('.');

  if (version !== VERSION || !ticketId || !keyId || !signature || rest.length > 0) {
    return null;
  }

  const key = createPublicKey({
    key: Buffer.from(publicKey, 'base64url'),
    format: 'der',
    type: 'spki',
  });

  return verify(null, message(ticketId, keyId), key, Buffer.from(signature, 'base64url'))
    ? ticketId
    : null;
}
