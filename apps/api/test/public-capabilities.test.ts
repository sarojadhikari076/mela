import { publicCapabilitiesSchema } from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { createHttpApp } from './support/create-http-app.js';
import { FakeKhalti } from './support/fake-khalti.js';

/** Keyed for Khalti's production API, as a live deployment would be. */
class LiveKhalti extends FakeKhalti {
  override get isLive(): boolean {
    return true;
  }
}

/**
 * Decision 780: one public answer to "what can production do", which every marketing claim and
 * buyer screen reads. A wallet on its sandbox is set up for testing, but never claimed as live.
 */
let sandbox: INestApplication<App>;
let live: INestApplication<App>;

const capabilities = async (app: INestApplication<App>) => {
  const response = await request(app.getHttpServer()).get('/v1/public/capabilities').expect(200);

  return { body: publicCapabilitiesSchema.parse(response.body), headers: response.headers };
};

beforeAll(async () => {
  [sandbox, live] = await Promise.all([
    createHttpApp(undefined, undefined, { khalti: new FakeKhalti() }),
    createHttpApp(undefined, undefined, { khalti: new LiveKhalti() }),
  ]);
});

afterAll(async () => {
  await Promise.all([sandbox.close(), live.close()]);
});

describe('GET /v1/public/capabilities', () => {
  it('is public and cached for five minutes', async () => {
    const { headers } = await capabilities(sandbox);

    expect(headers['cache-control']).toBe('public, max-age=300');
  });

  it('claims cards everywhere Stripe sells, and no wallet that is only on its sandbox', async () => {
    const { body } = await capabilities(sandbox);
    const byId = Object.fromEntries(body.providers.map((provider) => [provider.id, provider]));

    expect(byId.STRIPE).toEqual({
      id: 'STRIPE',
      currencies: ['GBP', 'AUD', 'USD', 'CAD', 'EUR', 'NZD'],
      live: true,
    });
    expect(byId.KHALTI).toEqual({ id: 'KHALTI', currencies: ['NPR'], live: false });
    expect(body.payoutsInNpr).toBe(false);
    expect(body.palaces).toEqual({ live: true });
  });

  it('claims a wallet, and rupee payouts, once it takes real money', async () => {
    const { body } = await capabilities(live);

    expect(body.providers.find(({ id }) => id === 'KHALTI')?.live).toBe(true);
    expect(body.payoutsInNpr).toBe(true);
  });

  it('offers SMS only to the countries this server can text', async () => {
    const { body } = await capabilities(sandbox);

    // Locally every country goes to Mailpit, as a checkout here offers it.
    expect(body.smsCountries).toEqual(['NP', 'GB', 'IE', 'US', 'CA', 'AU', 'NZ']);
  });
});
