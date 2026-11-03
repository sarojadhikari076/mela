import { createPublicKey, generateKeyPairSync, verify } from 'node:crypto';

import { describe, expect, it } from 'vitest';

import { APPLE_SECRET_LIFETIME_SECONDS, appleClientSecret } from './apple-client-secret.js';

const { privateKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
const pem = privateKey.export({ type: 'pkcs8', format: 'pem' }).toString();
const key = { clientId: 'com.ticketpulse.signin', teamId: 'TEAM123456', keyId: 'KEY1234567' };
const NOW = Date.UTC(2026, 10, 3, 12);

function parts(token: string) {
  const [header = '', payload = '', signature = ''] = token.split('.');
  const decode = (part: string) =>
    JSON.parse(Buffer.from(part, 'base64url').toString()) as Record<string, unknown>;

  return {
    header: decode(header),
    payload: decode(payload),
    signed: `${header}.${payload}`,
    signature,
  };
}

describe('appleClientSecret', () => {
  it("carries what Apple's documentation asks for", () => {
    const { header, payload } = parts(appleClientSecret({ ...key, privateKey: pem }, NOW));

    expect(header).toEqual({ alg: 'ES256', kid: 'KEY1234567', typ: 'JWT' });
    expect(payload).toEqual({
      iss: 'TEAM123456',
      sub: 'com.ticketpulse.signin',
      aud: 'https://appleid.apple.com',
      iat: NOW / 1000,
      exp: NOW / 1000 + APPLE_SECRET_LIFETIME_SECONDS,
    });
  });

  it('is signed by the key, as a raw 64-byte ES256 signature', () => {
    const { signed, signature } = parts(appleClientSecret({ ...key, privateKey: pem }, NOW));
    const raw = Buffer.from(signature, 'base64url');

    expect(raw).toHaveLength(64);
    expect(
      verify(
        'sha256',
        Buffer.from(signed),
        { key: createPublicKey(pem), dsaEncoding: 'ieee-p1363' },
        raw,
      ),
    ).toBe(true);
  });

  it('reads a key whose line breaks were written as \\n', () => {
    const oneLine = pem.trim().replaceAll('\n', '\\n');

    expect(() => appleClientSecret({ ...key, privateKey: oneLine }, NOW)).not.toThrow();
  });

  it('stays inside the six months Apple allows', () => {
    expect(APPLE_SECRET_LIFETIME_SECONDS).toBeLessThan(15_777_000);
  });
});
