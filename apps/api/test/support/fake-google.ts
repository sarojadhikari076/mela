import { generateKeyPairSync, randomUUID, sign } from 'node:crypto';

import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { vi } from 'vitest';

import { anyAddress, DASHBOARD_ORIGIN } from './accounts.js';

/** `GOOGLE_CLIENT_ID` as the test file sets it before the app loads, so tokens made here are Mela's. */
export const GOOGLE_CLIENT_ID = 'test-client.apps.googleusercontent.com';

/** Where Better Auth reads Google's signing keys. */
const GOOGLE_KEYS = 'https://www.googleapis.com/oauth2/v3/certs';

const base64url = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');

type Person = { email: string; name?: string; emailVerified?: boolean };

/**
 * Google, as far as a native app's sign-in with an ID token goes (decision 985): a key of its own,
 * answered where Better Auth fetches Google's keys, so `/sign-in/social` runs end to end with a
 * token signed here. Every other request goes out as it would. Call it in a `beforeAll`.
 */
export function fakeGoogle(app: () => INestApplication<App>) {
  if (process.env.GOOGLE_CLIENT_ID !== GOOGLE_CLIENT_ID) {
    throw new Error('Set GOOGLE_CLIENT_ID in vi.hoisted to the one in fake-google.ts');
  }

  const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const kid = randomUUID();
  const key = { ...publicKey.export({ format: 'jwk' }), kid, alg: 'RS256', use: 'sig' };
  const realFetch = globalThis.fetch;

  vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
    const url = input instanceof Request ? input.url : String(input);

    return url === GOOGLE_KEYS
      ? Promise.resolve(Response.json({ keys: [key] }))
      : realFetch(input, init);
  });

  /** An ID token Google would give this person's phone, a stable subject for each address. */
  const idTokenFor = ({ email, name = 'Asha Gurung', emailVerified = true }: Person) => {
    const now = Math.floor(Date.now() / 1000);
    const unsigned = `${base64url({ alg: 'RS256', kid, typ: 'JWT' })}.${base64url({
      iss: 'https://accounts.google.com',
      aud: GOOGLE_CLIENT_ID,
      sub: `google-${email}`,
      email,
      email_verified: emailVerified,
      name,
      iat: now,
      exp: now + 600,
    })}`;

    return `${unsigned}.${sign('RSA-SHA256', Buffer.from(unsigned), privateKey).toString('base64url')}`;
  };

  return {
    idTokenFor,
    /** Signs in with Google's ID token, as an app does with the one its own sheet gave it. */
    signIn: (person: Person) =>
      request(app().getHttpServer())
        .post('/v1/auth/sign-in/social')
        .set('X-Forwarded-For', anyAddress())
        .set('Origin', DASHBOARD_ORIGIN)
        .send({ provider: 'google', idToken: { token: idTokenFor(person) } }),
  };
}
