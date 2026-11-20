import { NATIVE_APP_HEADER, preferencesSchema } from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { anyAddress, createAccount, type Account } from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';

/**
 * The native apps (doc 23, decisions 975 and 985). An app sends its session as a cookie header,
 * as Better Auth's Expo client keeps it, with no `Origin`; it names itself in `x-mela-app`, and to
 * Better Auth in `expo-origin`. Nothing here may open a door for a browser on another site.
 */
const APP = 'business/0.1.0 (ios)';
const APP_ORIGIN = 'melabusiness://';
const PASSWORD = 'correct-horse-battery-staple';

let app: INestApplication<App>;
let person: Account;

const signInFromApp = (email: string, extra: Record<string, string> = {}) =>
  request(app.getHttpServer())
    .post('/v1/auth/sign-in/email')
    .set('X-Forwarded-For', anyAddress())
    .set(NATIVE_APP_HEADER, APP)
    .set('expo-origin', APP_ORIGIN)
    .send({ email, password: PASSWORD, ...extra });

beforeAll(async () => {
  app = await createHttpApp();
  person = await createAccount(app);
});

afterAll(async () => {
  await app.close();
});

describe('signing in from a native app', () => {
  it('signs in with no Origin and hands back a session', async () => {
    const response = await signInFromApp(person.email).expect(200);

    expect(response.headers['set-cookie']).toBeDefined();
  });

  it('returns a sign-in only to an app scheme Mela trusts', async () => {
    await signInFromApp(person.email, { callbackURL: `${APP_ORIGIN}home` }).expect(200);
    await signInFromApp(person.email, { callbackURL: 'evil://home' }).expect(403);
  });
});

describe("a native app's session", () => {
  let cookie: string[];

  beforeAll(async () => {
    cookie = (await signInFromApp(person.email).expect(200)).headers[
      'set-cookie'
    ] as unknown as string[];
  });

  const changePreferences = () =>
    request(app.getHttpServer())
      .patch('/v1/me/preferences')
      .set('Cookie', cookie)
      .send({ emails: { PAYOUT_SENT: false } });

  it('changes things when the request names the app', async () => {
    const response = await changePreferences().set(NATIVE_APP_HEADER, APP).expect(200);

    expect(preferencesSchema.parse(response.body).emails.PAYOUT_SENT).toBe(false);
  });

  it('is refused for a change that names no app and no Mela origin', async () => {
    await changePreferences().expect(403);
  });

  it("is refused for a change from another site's origin, app header or not", async () => {
    await changePreferences()
      .set('Origin', 'https://evil.example')
      .set(NATIVE_APP_HEADER, APP)
      .expect(403);
  });
});
