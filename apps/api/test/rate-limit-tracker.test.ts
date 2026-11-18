import { randomUUID } from 'node:crypto';

import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { anyAddress, createAccount, type Account } from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';

// Before the imports, because the environment is read as the app's modules load.
vi.hoisted(() => {
  process.env.RATE_LIMITS = 'on';
});

/**
 * *Who* a request is counted as, which is a separate question from how many are allowed —
 * `rate-limit.test.ts` covers the limits themselves.
 *
 * Both halves matter and they pull against each other. Organisers' server-rendered reads all leave
 * the Next server from one address, so counting purely by address would stop them all at once;
 * that is why a session is the tracker. But the session has to be one Better Auth *signed*, or a
 * caller could open a fresh bucket per request by varying the cookie — no session required,
 * because nothing would establish that one existed. See `core/rate-limit/session-cookie.ts`.
 */
describe('who a rate limit counts', () => {
  let app: INestApplication<App>;

  const http = () => request(app.getHttpServer());
  const address = () =>
    Array.from({ length: 4 }, () => String(Math.floor(Math.random() * 250) + 1)).join('.');
  /** The promo-code route, at 10 a minute, so the fewest requests settle anything. */
  const guess = (checkoutId: string, client: string, cookie: readonly string[]) =>
    http()
      .post(`/v1/checkouts/${checkoutId}/promo-code`)
      .set('X-Forwarded-For', client)
      .set('Cookie', [...cookie])
      .send({ code: 'GUESS' });

  /** A second session for the same person, as signing in on another device makes. */
  const signInAgain = async ({ email }: Account): Promise<string[]> =>
    (
      await http()
        .post('/v1/auth/sign-in/email')
        .set('X-Forwarded-For', anyAddress())
        .send({ email, password: 'correct-horse-battery-staple' })
        .expect(200)
    ).headers['set-cookie'] as unknown as string[];

  beforeAll(async () => {
    app = await createHttpApp();
  });

  afterAll(async () => {
    await app.close();
  });

  it('cannot be escaped by inventing a session cookie per request', async () => {
    const attacker = address();
    const id = randomUUID();
    const statuses = [];

    for (let index = 0; index < 12; index += 1) {
      const invented = [`better-auth.session_token=${randomUUID()}`];

      statuses.push((await guess(id, attacker, invented)).status);
    }

    expect(statuses.filter((status) => status === 429)).toHaveLength(2);
  });

  /** A signed-in route at 20 a minute. The organisation need not exist: counting comes first. */
  const invite = (client: string, cookie: readonly string[]) =>
    http()
      .post(`/v1/organizations/${randomUUID()}/invitations`)
      .set('X-Forwarded-For', client)
      .set('Origin', process.env.DASHBOARD_URL ?? '')
      .set('Cookie', [...cookie])
      .send({});

  it('still counts two signed-in people at one address apart, where signing in is required', async () => {
    // The half that proves a *verified* session is what the tracker reads, and that our own HMAC
    // agrees with the one Better Auth signed the cookie with: if either were wrong, both accounts
    // would fall back to the shared address and the second would inherit the first one's count.
    const shared = address();
    const [first, second] = await Promise.all([createAccount(app), createAccount(app)]);

    for (let index = 0; index < 20; index += 1) {
      expect((await invite(shared, first.cookie)).status).not.toBe(429);
    }

    expect((await invite(shared, second.cookie)).status).not.toBe(429);
    expect((await invite(shared, first.cookie)).status).toBe(429);
  });

  // Decision 735: a session is free to make, so a fresh one must not bring a fresh allowance.
  it("counts one person's sessions together, however many they sign in", async () => {
    const person = await createAccount(app);
    const second = await signInAgain(person);

    for (let index = 0; index < 20; index += 1) {
      expect((await invite(address(), person.cookie)).status).not.toBe(429);
    }

    expect((await invite(address(), second)).status).toBe(429);
  });

  it('counts a public route by address, however many real sessions the caller holds', async () => {
    // A session is free to make, and a signed cookie stays signed after it expires. On a route
    // anyone may call, counting by session would hand out a fresh allowance with each one.
    const attacker = address();
    const id = randomUUID();
    const [first, second] = await Promise.all([createAccount(app), createAccount(app)]);

    for (let index = 0; index < 10; index += 1) {
      expect((await guess(id, attacker, first.cookie)).status).not.toBe(429);
    }

    expect((await guess(id, attacker, second.cookie)).status).toBe(429);
  });
});
