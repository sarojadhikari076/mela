import { randomUUID } from 'node:crypto';

import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { EDGE_SECRET_HEADER } from '#core/http/client-address.js';

import { createHttpApp } from './support/create-http-app.js';

// Before the imports, because the environment is read as the app's modules load. Made up for
// each run: nothing in a repository should look like a secret, even one that opens nothing.
const SECRET = vi.hoisted(() => {
  const secret = `${crypto.randomUUID()}${crypto.randomUUID()}`;

  process.env.RATE_LIMITS = 'on';
  // Supertest connects from loopback, which stands in for the API's own edge.
  process.env.TRUSTED_PROXIES = '1';
  process.env.EDGE_PROXY_SECRET = secret;

  return secret;
});

const address = () =>
  `198.51.${String(Math.floor(Math.random() * 250))}.${String(Math.floor(Math.random() * 250) + 1)}`;

/**
 * Decision 589. A browser reaches the API through the Next app's host, so every buyer arrives
 * from that host's few addresses. Counted by those, an on-sale's buyers share one allowance and
 * the eleventh is turned away. The promo code box is the tightest limit, at 10 a minute.
 */
describe('the client address behind the Next proxy', () => {
  let app: INestApplication<App>;

  const NEXT_HOST = address();
  const guess = (buyer: string, secret?: string) => {
    const call = request(app.getHttpServer())
      .post(`/v1/checkouts/${randomUUID()}/promo-code`)
      .set('X-Forwarded-For', `${buyer}, ${NEXT_HOST}`);

    return (secret === undefined ? call : call.set(EDGE_SECRET_HEADER, secret)).send({
      code: 'GUESS',
    });
  };
  const refusedAfter = async (calls: number, call: () => request.Test) => {
    let last = 0;

    for (let index = 0; index < calls; index += 1) {
      ({ status: last } = await call());
    }

    return last === 429;
  };

  beforeAll(async () => {
    app = await createHttpApp();
  });

  afterAll(async () => {
    await app.close();
  });

  it('counts each buyer on their own when the Next app vouches for the request', async () => {
    expect(await refusedAfter(12, () => guess(address(), SECRET))).toBe(false);
  });

  it('still limits one buyer who comes through the Next app', async () => {
    const buyer = address();

    expect(await refusedAfter(12, () => guess(buyer, SECRET))).toBe(true);
  });

  it('believes no forwarded address from a caller without the secret', async () => {
    // Straight to the API's host with a made-up address each time: still one caller.
    expect(await refusedAfter(12, () => guess(address()))).toBe(true);
    expect(await refusedAfter(12, () => guess(address(), 'x'.repeat(SECRET.length)))).toBe(true);
  });
});
