import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { authRateLimit, DASHBOARD_ORIGIN } from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';

// Before the imports, because the environment is read as the app's modules load.
vi.hoisted(() => {
  process.env.RATE_LIMITS = 'on';
  process.env.TRUSTED_PROXIES = '';
});

const address = () =>
  `198.51.${String(Math.floor(Math.random() * 250))}.${String(Math.floor(Math.random() * 250) + 1)}`;

/**
 * Sign-in is limited by address, so whoever decides the address decides the limit. With nothing in
 * front of the API, a client that sends its own X-Forwarded-For must still be counted as itself.
 * `rate-limit.test.ts` covers a trusted proxy.
 */
describe('the client address with no proxy trusted', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    app = await createHttpApp();
  });

  afterAll(async () => {
    await app.close();
  });

  it('ignores a forwarded address the client made up', async () => {
    const statuses: number[] = [];

    for (let index = 0; index <= authRateLimit(app, '/sign-in/email-otp'); index += 1) {
      const { status } = await request(app.getHttpServer())
        .post('/v1/auth/sign-in/email-otp')
        .set('X-Forwarded-For', address())
        .set('Origin', DASHBOARD_ORIGIN)
        .send({ email: 'nobody@example.com', otp: '000000' });

      statuses.push(status);
    }

    expect(statuses.at(-1)).toBe(429);
  });
});
