import { currentUserSchema, NATIVE_APP_HEADER, preferencesSchema } from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import {
  anyAddress,
  cookiesOf,
  createAccount,
  signInByCode,
  type Account,
} from './support/accounts.js';
import { cookieJar } from './support/cookie-jar.js';
import { createHttpApp } from './support/create-http-app.js';
import { APP, APP_ORIGIN } from './support/native-app.js';
import { totpCode } from './support/totp.js';
import { enrolTwoFactor } from './support/two-factor.js';

/**
 * The native apps (doc 23, decisions 975 and 985). An app sends its session as a cookie header,
 * as Better Auth's Expo client keeps it, with no `Origin`; it names itself in `x-mela-app`, and to
 * Better Auth in `expo-origin`. Nothing here may open a door for a browser on another site.
 */
let app: INestApplication<App>;
let person: Account;

/** A call to Better Auth from the app: no `Origin`, the app named, its scheme for Better Auth. */
const fromApp = (path: string) =>
  request(app.getHttpServer())
    .post(`/v1/auth${path}`)
    .set('X-Forwarded-For', anyAddress())
    .set(NATIVE_APP_HEADER, APP)
    .set('expo-origin', APP_ORIGIN);

const signInFromApp = (email: string, body: Record<string, string> = {}, status = 200) =>
  signInByCode(app, email, { via: fromApp, body, status });

beforeAll(async () => {
  app = await createHttpApp();
  person = await createAccount(app);
});

afterAll(async () => {
  await app.close();
});

describe('signing in from a native app', () => {
  it('signs in by a code with no Origin and hands back a session', async () => {
    const response = await signInFromApp(person.email);

    expect(cookiesOf(response).join(';')).toMatch(/session_token=[^;]/);
  });

  it('returns a sign-in only to an app scheme Mela trusts', async () => {
    await signInFromApp(person.email, { callbackURL: `${APP_ORIGIN}home` });
    await signInFromApp(person.email, { callbackURL: 'evil://home' }, 403);
  });
});

describe("a native app's session", () => {
  let cookie: string[];

  beforeAll(async () => {
    cookie = cookiesOf(await signInFromApp(person.email));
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
    signIn: async (email: string) => {
      const response = await signInByCode(app, email, {
        via: (path) => call('post', `/auth${path}`),
      });

      jar.keep(response.headers['set-cookie']);

      return response;
    },
    verify: (code: string) => post('/auth/two-factor/verify-totp', { code }),
    twoFactor: async () =>
      currentUserSchema.parse((await call('get', '/me').expect(200)).body).twoFactor,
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

  // ADR 0015: a code signs the second account in at once; its two-step waits for protected work.
  describe('adding an account with two-step', () => {
    let first: Account;
    let second: Account;
    let secret: string;

    beforeAll(async () => {
      [first, second] = [await createAccount(app), await createAccount(app)];
      ({ secret } = await enrolTwoFactor(app, second));
    });

    it('signs it in beside the first, then passes its two-step on the phone', async () => {
      const on = phone();

      await on.signIn(first.email);
      await on.signIn(second.email);

      expect(await on.whoAmI()).toBe(second.email);
      expect(await on.emails()).toEqual([first.email, second.email].sort());
      expect(await on.twoFactor()).toMatchObject({ enabled: true, passed: false });

      expect((await on.verify(totpCode(secret))).status).toBe(200);
      expect(await on.twoFactor()).toMatchObject({ enabled: true, passed: true });
      expect(await on.emails()).toEqual([first.email, second.email].sort());

      // Switching back to the first account finds it as it was.
      expect((await on.switchTo(await on.tokenOf(first.email))).status).toBe(200);
      expect(await on.whoAmI()).toBe(first.email);
    });
  });
});
