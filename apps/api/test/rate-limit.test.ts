import { randomUUID } from 'node:crypto';

import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { RedisThrottlerStorage } from '#core/rate-limit/redis-throttler-storage.js';
import type { RedisService } from '#core/redis/redis.service.js';

import { authRateLimit, DASHBOARD_ORIGIN } from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';

// Before the imports, because the environment is read as the app's modules load.
vi.hoisted(() => {
  process.env.RATE_LIMITS = 'on';
});

describe('rate limits', () => {
  let app: INestApplication<App>;

  const http = () => request(app.getHttpServer());
  /** Each test takes its own address, because limits are counted by address and outlive a run. */
  const from = (call: request.Test, address: string) => call.set('X-Forwarded-For', address);
  const address = () =>
    Array.from({ length: 4 }, () => String(Math.floor(Math.random() * 250) + 1)).join('.');
  /** The tightest limit here at 10 a minute, so the fewest requests settle anything. */
  const guess = (checkoutId: string, client: string, cookie?: readonly string[]) => {
    const call = from(http().post(`/v1/checkouts/${checkoutId}/promo-code`), client);

    return (cookie ? call.set('Cookie', [...cookie]) : call).send({ code: 'GUESS' });
  };
  const refusals = (statuses: number[]) => statuses.filter((status) => status === 429).length;

  beforeAll(async () => {
    app = await createHttpApp();
  });

  afterAll(async () => {
    await app.close();
  });

  it('turns a buyer away after too many checkouts, in plain words', async () => {
    const buyer = address();
    const body = {
      eventSlug: 'nothing',
      clientKey: randomUUID(),
      deviceKey: randomUUID(),
      lines: [],
    };
    const responses = [];

    for (let index = 0; index < 22; index += 1) {
      responses.push(await from(http().post('/v1/checkouts'), buyer).send(body));
    }

    const refused = responses.at(-1);

    expect(refused?.status).toBe(429);
    expect(refused?.headers['retry-after']).toBeDefined();
    expect(refused?.body).toMatchObject({ code: 'TOO_MANY_REQUESTS', status: 429 });
    expect(responses[0]?.status).not.toBe(429);
  });

  it('is tighter on promo codes, where guessing pays', async () => {
    const buyer = address();
    const id = randomUUID();
    const statuses = [];

    for (let index = 0; index < 12; index += 1) {
      statuses.push((await guess(id, buyer)).status);
    }

    expect(refusals(statuses)).toBe(2);
  });

  it('counts payment calls by checkout, wherever they come from', async () => {
    const [id, other] = [randomUUID(), randomUUID()];
    const confirm = (checkoutId: string) =>
      from(http().post(`/v1/checkouts/${checkoutId}/payment/confirm`), address());
    const statuses = [];

    // A new address each time: a script that changes address is still one checkout.
    for (let index = 0; index < 22; index += 1) {
      statuses.push((await confirm(id)).status);
    }

    expect(refusals(statuses)).toBe(2);
    expect((await confirm(other)).status).not.toBe(429);
  });

  it('counts each address on its own', async () => {
    const [first, second, id] = [address(), address(), randomUUID()];

    for (let index = 0; index < 11; index += 1) {
      await guess(id, first);
    }

    expect((await guess(id, second)).status).not.toBe(429);
  });

  it('counts the address the trusted proxy saw, not one the client added', async () => {
    const real = address();
    const signIn = (forwardedFor: string) =>
      from(http().post('/v1/auth/sign-in/email-otp'), forwardedFor)
        .set('Origin', DASHBOARD_ORIGIN)
        .send({ email: 'nobody@example.com', otp: '000000' });
    const statuses: number[] = [];

    for (let index = 0; index <= authRateLimit(app, '/sign-in/email-otp'); index += 1) {
      statuses.push((await signIn(`${address()}, ${real}`)).status);
    }

    expect(statuses.at(-1)).toBe(429);
    expect((await signIn(address())).status).not.toBe(429);
  });

  it('leaves health checks and public pages alone', async () => {
    const visitor = address();

    for (let index = 0; index < 700; index += 25) {
      await Promise.all(
        Array.from({ length: 25 }, () => from(http().get('/health/live'), visitor).expect(200)),
      );
    }
  });

  it('lets requests through if Redis is down', async () => {
    const broken = {
      multi: vi.fn(() => {
        throw new Error('Redis is down');
      }),
    };
    const storage = new RedisThrottlerStorage(broken as unknown as RedisService);

    await expect(storage.increment('key', 1_000, 1, 1_000, 'default')).resolves.toMatchObject({
      isBlocked: false,
    });
  });
});
