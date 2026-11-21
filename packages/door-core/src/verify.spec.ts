import { generateKeyPairSync, sign } from 'node:crypto';

import { describe, expect, it } from 'vitest';

import { ticketIdFrom } from './verify.js';

/** A key pair made and used as the API makes and uses one (`ticket-credential.ts`). */
function issuer(keyId: string) {
  const { publicKey, privateKey } = generateKeyPairSync('ed25519');

  return {
    key: {
      keyId,
      publicKey: publicKey.export({ format: 'der', type: 'spki' }).toString('base64url'),
    },
    credential: (ticketId: string) =>
      `tp1.${ticketId}.${keyId}.${sign(null, Buffer.from(`tp1.${ticketId}.${keyId}`), privateKey).toString('base64url')}`,
  };
}

const TICKET = '019a0000-0000-7000-8000-000000000003';

describe('a ticket’s signature on the phone (decision 971)', () => {
  it('reads a ticket the API signed, by the key it names', () => {
    const first = issuer('k1');
    const second = issuer('k2');

    expect(ticketIdFrom(second.credential(TICKET), [first.key, second.key])).toBe(TICKET);
  });

  it('refuses a ticket changed, signed by another key, or in another shape', () => {
    const { key, credential } = issuer('k1');
    const forger = issuer('k1');
    const genuine = credential(TICKET);
    const [, , , signature] = genuine.split('.');

    expect(
      ticketIdFrom(genuine.replace(TICKET, '019a0000-0000-7000-8000-000000000004'), [key]),
    ).toBeNull();
    expect(ticketIdFrom(forger.credential(TICKET), [key])).toBeNull();
    expect(ticketIdFrom(genuine, [])).toBeNull();
    expect(ticketIdFrom(`tp2.${TICKET}.k1.${signature ?? ''}`, [key])).toBeNull();
    expect(ticketIdFrom(`${genuine}.extra`, [key])).toBeNull();
    expect(ticketIdFrom('not a ticket', [key])).toBeNull();
  });

  it('refuses a key that isn’t an Ed25519 key', () => {
    const { credential } = issuer('k1');

    expect(ticketIdFrom(credential(TICKET), [{ keyId: 'k1', publicKey: 'AAAA' }])).toBeNull();
    expect(ticketIdFrom(credential(TICKET), [{ keyId: 'k1', publicKey: '!!!' }])).toBeNull();
  });
});
