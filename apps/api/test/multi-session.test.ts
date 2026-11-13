import { currentUserSchema } from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { PrismaService } from '#core/database/prisma.service.js';

import { MAX_ACCOUNTS_PER_BROWSER } from '../src/modules/identity/infrastructure/multi-session.js';

import { anyAddress, createAccount, DASHBOARD_ORIGIN } from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';

/**
 * Several accounts signed in on one browser, with the dashboard's account switcher on top
 * (decision 615). A supertest agent keeps its cookies between requests, so each one is a browser.
 */

const PASSWORD = 'correct-horse-battery-staple';

type Browser = ReturnType<typeof request.agent>;
type DeviceSession = { session: { token: string; userId: string }; user: { email: string } };

let app: INestApplication<App>;

beforeAll(async () => {
  app = await createHttpApp();
});

afterAll(async () => {
  await app.close();
});

const browser = (): Browser => request.agent(app.getHttpServer());

const signIn = (into: Browser, email: string) =>
  into
    .post('/v1/auth/sign-in/email')
    .set('X-Forwarded-For', anyAddress())
    .set('Origin', DASHBOARD_ORIGIN)
    .send({ email, password: PASSWORD })
    .expect(200);

/** Two new accounts, both signed in on one new browser, the second last. */
async function browserWithTwo() {
  const [first, second] = [await createAccount(app), await createAccount(app)];
  const on = browser();

  await signIn(on, first.email);
  await signIn(on, second.email);

  return { first, second, on };
}

const whoAmI = async (on: Browser) =>
  currentUserSchema.parse((await on.get('/v1/me').expect(200)).body).email;

const accountsOn = async (on: Browser) => {
  const response = await on.get('/v1/auth/multi-session/list-device-sessions').expect(200);

  return response.body as DeviceSession[];
};

const emailsOn = async (on: Browser) =>
  (await accountsOn(on)).map((entry) => entry.user.email).sort();

const tokenFor = async (on: Browser, email: string) => {
  const found = (await accountsOn(on)).find((entry) => entry.user.email === email);

  if (!found) {
    throw new Error(`${email} is not signed in on this browser`);
  }

  return found.session.token;
};

const switchTo = (on: Browser, sessionToken: string) =>
  on
    .post('/v1/auth/multi-session/set-active')
    .set('Origin', DASHBOARD_ORIGIN)
    .send({ sessionToken });

describe('Switching between accounts on one browser', () => {
  it('keeps the first account signed in when a second signs in, and lists both', async () => {
    const { first, second, on } = await browserWithTwo();

    expect(await whoAmI(on)).toBe(second.email);
    expect(await emailsOn(on)).toEqual([first.email, second.email].sort());
  });

  it('switches between them, and each request is the account switched to', async () => {
    const { first, second, on } = await browserWithTwo();

    await switchTo(on, await tokenFor(on, first.email)).expect(200);

    expect(await whoAmI(on)).toBe(first.email);

    await switchTo(on, await tokenFor(on, second.email)).expect(200);

    expect(await whoAmI(on)).toBe(second.email);
  });

  it('lists an account once, however many times it signs in', async () => {
    const account = await createAccount(app);
    const on = browser();

    await signIn(on, account.email);
    await signIn(on, account.email);

    expect(await accountsOn(on)).toHaveLength(1);
  });

  it("can't switch to a session this browser was never signed in to", async () => {
    const [mine, theirs] = [await createAccount(app), await createAccount(app)];
    const [on, elsewhere] = [browser(), browser()];

    await signIn(on, mine.email);
    await signIn(elsewhere, theirs.email);

    await switchTo(on, await tokenFor(elsewhere, theirs.email)).expect(401);

    expect(await whoAmI(on)).toBe(mine.email);
  });
});

describe('Signing out with several accounts', () => {
  it('signs one account out and moves to another still signed in', async () => {
    const { first, second, on } = await browserWithTwo();
    // Looked up first: a request still being built when another runs loses its server.
    const sessionToken = await tokenFor(on, second.email);

    await on
      .post('/v1/auth/multi-session/revoke')
      .set('Origin', DASHBOARD_ORIGIN)
      .send({ sessionToken })
      .expect(200);

    expect(await whoAmI(on)).toBe(first.email);
    expect(await emailsOn(on)).toEqual([first.email]);
  });

  it('signs every account on the browser out at once, and ends their sessions', async () => {
    const { first, second, on } = await browserWithTwo();

    await on.post('/v1/auth/sign-out').set('Origin', DASHBOARD_ORIGIN).expect(200);

    await on.get('/v1/me').expect(401);

    const left = await app
      .get(PrismaService)
      .session.count({ where: { userId: { in: [first.id, second.id] } } });

    // Each account still has the session sign-up gave it, in a browser this test never used.
    expect(left).toBe(2);
  });
});

/** The cookies a browser holds, by name, kept by hand so a test controls exactly which. */
function cookieJar() {
  const jar = new Map<string, string>();

  return {
    keep(setCookie: unknown) {
      for (const cookie of (setCookie as string[] | undefined) ?? []) {
        const [pair = '', ...attributes] = cookie.split(';');
        const name = pair.slice(0, pair.indexOf('='));

        if (attributes.some((attribute) => /max-age=0\b/i.test(attribute.trim()))) {
          jar.delete(name);
        } else {
          jar.set(name, pair);
        }
      }
    },
    forgetAccountCopies() {
      for (const name of [...jar.keys()].filter((key) => key.includes('_multi-'))) {
        jar.delete(name);
      }
    },
    hasAccountCopy: () => [...jar.keys()].some((key) => key.includes('_multi-')),
    header: () => [...jar.values()].join('; '),
  };
}

describe('Accounts from before the switcher, and the limit', () => {
  it('keeps a session from before multi-session in the list once the browser is seen', async () => {
    const [older, newer] = [await createAccount(app), await createAccount(app)];
    const http = () => request(app.getHttpServer());
    const jar = cookieJar();
    const signInWithJar = async (email: string) => {
      const response = await http()
        .post('/v1/auth/sign-in/email')
        .set('Cookie', jar.header())
        .set('X-Forwarded-For', anyAddress())
        .set('Origin', DASHBOARD_ORIGIN)
        .send({ email, password: PASSWORD })
        .expect(200);

      jar.keep(response.headers['set-cookie']);
    };

    await signInWithJar(older.email);
    // Only the session cookie, as a browser signed in before the plugin existed would hold.
    jar.forgetAccountCopies();

    expect(jar.hasAccountCopy()).toBe(false);

    jar.keep(
      (await http().get('/v1/auth/get-session').set('Cookie', jar.header()).expect(200)).headers[
        'set-cookie'
      ],
    );

    expect(jar.hasAccountCopy()).toBe(true);

    await signInWithJar(newer.email);

    const listed = await http()
      .get('/v1/auth/multi-session/list-device-sessions')
      .set('Cookie', jar.header())
      .expect(200);

    expect((listed.body as DeviceSession[]).map((entry) => entry.user.email).sort()).toEqual(
      [older.email, newer.email].sort(),
    );
  });

  it(`keeps at most ${String(MAX_ACCOUNTS_PER_BROWSER)} accounts on one browser`, async () => {
    const accounts = await Promise.all(
      Array.from({ length: MAX_ACCOUNTS_PER_BROWSER + 1 }, () => createAccount(app)),
    );
    const on = browser();

    for (const account of accounts) {
      await signIn(on, account.email);
    }

    expect(await accountsOn(on)).toHaveLength(MAX_ACCOUNTS_PER_BROWSER);
  });
});
