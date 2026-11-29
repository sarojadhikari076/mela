import {
  accountContactListSchema,
  PROXIED_BY_HEADER,
  STOREFRONT_SIGNED_IN_COOKIE,
} from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { PrismaService } from '#core/database/prisma.service.js';

import { SIGN_IN_CODE_REQUESTED_TOPIC } from '../src/modules/identity/index.js';

import {
  anyAddress,
  createAccount,
  createOrganization,
  DASHBOARD_ORIGIN,
  signInByCode,
  type Account,
} from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';
import { fakeEmails } from './support/emails.js';
import { signInCodeHandler } from './support/handlers.js';

/**
 * Decision 1046, reworking 733, and ADR 0015: buyers and families sign in on the storefront, and
 * its session is theirs and nothing more. It lives under a cookie name of its own, opens only the
 * routes of the people who take what Mela's providers offer (the account's, functions', contacts'
 * and the family pack's) and only through the storefront's proxy, never an organisation's, and no
 * other app's session is read through it.
 */
const STOREFRONT = 'http://localhost:3000';
const SESSION = 'mela-shop.session_token';

const emails = fakeEmails();
let app: INestApplication<App>;
let handler: ReturnType<typeof signInCodeHandler>;

type Via = 'web' | 'dashboard' | null;

/** A call as a browser makes it, sent on by an app's proxy, which names itself (or none, direct). */
function call(method: 'get' | 'post' | 'patch', path: string, via: Via, cookies: string[] = []) {
  const test = request(app.getHttpServer())
    [method](`/v1${path}`)
    .set('X-Forwarded-For', anyAddress());

  if (via !== null) {
    test.set(PROXIED_BY_HEADER, via);
  }

  if (method !== 'get') {
    // What a browser sends on a page's own call: its origin, and that the call is its own site's.
    test
      .set('Origin', via === 'dashboard' ? DASHBOARD_ORIGIN : STOREFRONT)
      .set('Sec-Fetch-Site', 'same-origin')
      .set('Sec-Fetch-Mode', 'cors');
  }

  if (cookies.length > 0) {
    test.set('Cookie', jar(cookies));
  }

  return test;
}

const setCookies = (response: request.Response): string[] =>
  (response.headers['set-cookie'] as unknown as string[] | undefined) ?? [];

const nameOf = (cookie: string) => cookie.split('=')[0] ?? '';

/** What a browser sends back of the cookies it was given: each live one's name and value. */
const jar = (cookies: string[]) =>
  cookies
    .map((cookie) => cookie.split(';')[0] ?? '')
    .filter((pair) => !pair.endsWith('='))
    .join('; ');

const cookieNamed = (cookies: string[], name: string) =>
  cookies.find((cookie) => nameOf(cookie) === name);

/** A call to Better Auth from the storefront's page, through its proxy. */
const fromStorefront = (path: string) => call('post', `/auth${path}`, 'web');

async function signInOnStorefront(account: Account): Promise<string[]> {
  return setCookies(await signInByCode(app, account.email, { via: fromStorefront }));
}

beforeAll(async () => {
  app = await createHttpApp();
  handler = signInCodeHandler(app, emails.sender);
});

beforeEach(() => {
  emails.reset();
});

afterAll(async () => {
  await app.close();
});

describe("the storefront's session", () => {
  it('lives under a name of its own, beside a hint the page can read', async () => {
    const cookies = await signInOnStorefront(await createAccount(app));

    expect(cookies.map(nameOf)).toContain(SESSION);
    expect(cookies.map(nameOf).filter((name) => name.includes('better-auth'))).toEqual([]);
    expect(cookieNamed(cookies, SESSION)).toMatch(/HttpOnly/i);

    const hint = cookieNamed(cookies, STOREFRONT_SIGNED_IN_COOKIE);

    expect(hint).toMatch(/Path=\//);
    expect(hint).not.toMatch(/HttpOnly/i);
  });

  it('signs a buyer up and in with an emailed code', async () => {
    const email = `shop-${String(Date.now())}@example.com`;

    await call('post', '/auth/email-otp/send-verification-otp', 'web')
      .send({ email, type: 'sign-in' })
      .expect(200);
    await handler.handle(
      (
        await app.get(PrismaService).outboxEvent.findFirstOrThrow({
          where: {
            topic: SIGN_IN_CODE_REQUESTED_TOPIC,
            payload: { path: ['email'], equals: email },
          },
          orderBy: { id: 'desc' },
        })
      ).payload,
    );

    const code = /\b(\d{6})\b/.exec(emails.sent.at(-1)?.subject ?? '')?.[1] ?? '';
    const signedIn = await call('post', '/auth/sign-in/email-otp', 'web')
      .send({ email, otp: code })
      .expect(200);

    expect(setCookies(signedIn).map(nameOf)).toContain(SESSION);

    const session = await call('get', '/auth/get-session', 'web', setCookies(signedIn)).expect(200);

    expect((session.body as { user: { email: string } }).user.email).toBe(email);
  });

  it("opens the account's own routes through the storefront", async () => {
    const cookies = await signInOnStorefront(await createAccount(app));
    const contacts = await call('get', '/account/contacts', 'web', cookies).expect(200);

    expect(accountContactListSchema.parse(contacts.body).items).toBeDefined();
  });

  // A new family names itself as it first lands in `/me`; `/v1/me` stays the dashboard's.
  it('changes the account’s name through the storefront, on its own route', async () => {
    const cookies = await signInOnStorefront(await createAccount(app));

    await call('patch', '/account', 'web', cookies).send({ name: 'Sita Shrestha' }).expect(204);
    await call('patch', '/account', 'web', cookies).send({ name: '' }).expect(422);

    const session = await call('get', '/auth/get-session', 'web', cookies).expect(200);

    expect((session.body as { user: { name: string } }).user.name).toBe('Sita Shrestha');
  });

  it("opens a family's functions, contacts and pack through the storefront", async () => {
    const cookies = await signInOnStorefront(await createAccount(app));

    for (const path of ['/occasions', '/contacts', '/family/bookings']) {
      await call('get', path, 'web', cookies).expect(200);
      await call('get', path, 'web').expect(401);
    }
  });

  it('reaches nothing else through the storefront, and never an organisation', async () => {
    const owner = await createAccount(app);
    const { id } = await createOrganization(app, owner);
    const cookies = await signInOnStorefront(owner);

    await call('get', '/me', 'web', cookies).expect(401);
    await call('get', '/me/sessions', 'web', cookies).expect(401);
    await call('get', '/organizations', 'web', cookies).expect(401);
    await call('get', `/organizations/${id}`, 'web', cookies).expect(401);
    await call('get', `/organizations/${id}/events`, 'web', cookies).expect(401);
  });

  it('is no session through any other app, nor sent straight to the API', async () => {
    const cookies = await signInOnStorefront(await createAccount(app));

    await call('get', '/account/contacts', 'dashboard', cookies).expect(401);
    await call('get', '/account/contacts', null, cookies).expect(401);
  });

  it("never reads another app's session through the storefront, as localhost shares cookies", async () => {
    const account = await createAccount(app);

    await call('get', '/account/contacts', 'web', account.cookie).expect(401);
    await call('get', '/me', 'dashboard', account.cookie).expect(200);
  });

  it("trusts the storefront's page only through the storefront", async () => {
    const body = { email: `${String(Date.now())}@example.com`, type: 'sign-in' };

    await request(app.getHttpServer())
      .post('/v1/auth/email-otp/send-verification-otp')
      .set('X-Forwarded-For', anyAddress())
      .set(PROXIED_BY_HEADER, 'dashboard')
      .set('Origin', STOREFRONT)
      .set('Sec-Fetch-Site', 'same-site')
      .set('Sec-Fetch-Mode', 'cors')
      .send(body)
      .expect(403);
    await fromStorefront('/email-otp/send-verification-otp').send(body).expect(200);
  });

  it('signs out, taking the hint with it', async () => {
    const cookies = await signInOnStorefront(await createAccount(app));
    const signedOut = setCookies(
      await call('post', '/auth/sign-out', 'web', cookies).send({}).expect(200),
    );

    expect(cookieNamed(signedOut, SESSION)).toMatch(/Max-Age=0/i);
    expect(cookieNamed(signedOut, STOREFRONT_SIGNED_IN_COOKIE)).toMatch(/Max-Age=0/i);
    await call('get', '/account/contacts', 'web', cookies).expect(401);
  });
});
