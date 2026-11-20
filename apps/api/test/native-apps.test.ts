import { currentUserSchema, NATIVE_APP_HEADER, preferencesSchema } from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { anyAddress, createAccount, type Account } from './support/accounts.js';
import { cookieJar } from './support/cookie-jar.js';
import { createHttpApp } from './support/create-http-app.js';
import { totpCode } from './support/totp.js';
import { enrolTwoFactor } from './support/two-factor.js';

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

type DeviceSession = { session: { token: string }; user: { email: string } };

/**
 * A phone as Better Auth's Expo client drives the API: every cookie kept by name and sent back as
 * one header, no `Origin`, and the app named on every call (decision 991).
 */
function phone() {
  const jar = cookieJar();
  const call = (method: 'get' | 'post', path: string) =>
    request(app.getHttpServer())
      [method](`/v1${path}`)
      .set('X-Forwarded-For', anyAddress())
      .set(NATIVE_APP_HEADER, APP)
      .set('expo-origin', APP_ORIGIN)
      .set('Cookie', jar.header());
  const post = async (path: string, body: object) => {
    const response = await call('post', path).send(body);

    jar.keep(response.headers['set-cookie']);

    return response;
  };
  const accounts = async () =>
    (await call('get', '/auth/multi-session/list-device-sessions').expect(200))
      .body as DeviceSession[];

  return {
    signIn: (email: string) => post('/auth/sign-in/email', { email, password: PASSWORD }),
    verify: (code: string) => post('/auth/two-factor/verify-totp', { code }),
    switchTo: (sessionToken: string) => post('/auth/multi-session/set-active', { sessionToken }),
    signOutOf: (sessionToken: string) => post('/auth/multi-session/revoke', { sessionToken }),
    emails: async () => (await accounts()).map((entry) => entry.user.email).sort(),
    tokenOf: async (email: string) =>
      (await accounts()).find((entry) => entry.user.email === email)?.session.token ?? '',
    /** Who the API takes the phone to be, or null when it holds no session. */
    whoAmI: async () => {
      const response = await call('get', '/me');

      return response.status === 200 ? currentUserSchema.parse(response.body).email : null;
    },
  };
}

describe('several accounts on one phone (decision 991)', () => {
  it('signs a second account in beside the first, switches back, and signs one out', async () => {
    const [first, second] = [await createAccount(app), await createAccount(app)];
    const on = phone();

    await on.signIn(first.email);
    await on.signIn(second.email);

    expect(await on.whoAmI()).toBe(second.email);
    expect(await on.emails()).toEqual([first.email, second.email].sort());

    expect((await on.switchTo(await on.tokenOf(first.email))).status).toBe(200);
    expect(await on.whoAmI()).toBe(first.email);

    expect((await on.signOutOf(await on.tokenOf(first.email))).status).toBe(200);
    expect(await on.whoAmI()).toBe(second.email);
    expect(await on.emails()).toEqual([second.email]);
  });

  describe('adding an account with two-step', () => {
    let first: Account;
    let second: Account;
    let secret: string;

    beforeAll(async () => {
      [first, second] = [await createAccount(app), await createAccount(app)];
      ({ secret } = await enrolTwoFactor(app, second));
    });

    async function askedForTheCode() {
      const on = phone();

      await on.signIn(first.email);

      const asked = await on.signIn(second.email);

      expect(asked.body).toMatchObject({ twoFactorRedirect: true });

      return on;
    }

    it('holds no session while the code is asked, but keeps the first account to go back to', async () => {
      const on = await askedForTheCode();

      // Better Auth clears the session cookie until the code is in, so the code is checked
      // against the account signing in, not the one already here.
      expect(await on.whoAmI()).toBeNull();
      expect(await on.emails()).toEqual([first.email]);

      expect((await on.switchTo(await on.tokenOf(first.email))).status).toBe(200);
      expect(await on.whoAmI()).toBe(first.email);
    });

    it('lists both once the code is in, with the second account in use', async () => {
      const on = await askedForTheCode();

      expect((await on.verify(totpCode(secret))).status).toBe(200);
      expect(await on.whoAmI()).toBe(second.email);
      expect(await on.emails()).toEqual([first.email, second.email].sort());
    });
  });
});
