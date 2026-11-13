import {
  auditListSchema,
  eventReadinessSchema,
  salesSummarySchema,
  salesTrendSchema,
  eventSchema,
  membershipListSchema,
  organizationSchema,
  problemSchema,
  type CurrencyCode,
} from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import {
  addMember,
  connectPayouts,
  createAccount,
  createOrganization,
  DASHBOARD_ORIGIN,
  type Account,
} from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';
import { eventPayload, ticketTypePayload } from './support/payloads.js';

/**
 * Decision 433: an organisation sells in a currency of its own. It is chosen when the organisation
 * is made and changed in Settings, and every event made after is created in it. An event keeps its
 * own currency (decision 430), so a change moves nothing that already exists.
 */
let app: INestApplication<App>;
let owner: Account;

const http = () => request(app.getHttpServer());
const org = (organizationId: string, path = '') => `/v1/organizations/${organizationId}${path}`;
const write = (method: 'post' | 'patch', path: string, account = owner) =>
  http()[method](path).set('Cookie', account.cookie).set('Origin', DASHBOARD_ORIGIN);
const read = (path: string, account = owner) => http().get(path).set('Cookie', account.cookie);

async function newEvent(organizationId: string) {
  const response = await write('post', org(organizationId, '/events'))
    .send(eventPayload({ refundPolicy: 'UP_TO_7_DAYS' }))
    .expect(201);

  return eventSchema.parse(response.body);
}

const setCurrency = (organizationId: string, currency: CurrencyCode, account = owner) =>
  write('patch', org(organizationId), account).send({ currency });

beforeAll(async () => {
  app = await createHttpApp();
});

// Each test makes its own organisation, and one account may belong to only so many (decision 496).
beforeEach(async () => {
  owner = await createAccount(app);
});

afterAll(async () => {
  await app.close();
});

describe("an organisation's own currency", () => {
  it('is chosen when the organisation is made, and its new events sell in it', async () => {
    const { id } = await createOrganization(app, owner, 'AUD');

    const organization = organizationSchema.parse((await read(org(id)).expect(200)).body);
    const { items } = membershipListSchema.parse(
      (await read('/v1/organizations').expect(200)).body,
    );

    expect(organization.currency).toBe('AUD');
    expect(items.find((membership) => membership.id === id)?.currency).toBe('AUD');
    expect((await newEvent(id)).currency).toBe('AUD');
  });

  it('can be any of the diaspora’s currencies, each with its own fee', async () => {
    for (const currency of ['USD', 'CAD', 'EUR', 'NZD'] as const) {
      const { id } = await createOrganization(app, owner, currency);

      expect((await newEvent(id)).currency).toBe(currency);
    }
  });

  it('must be one Mela sells in', async () => {
    const response = await write('post', '/v1/organizations')
      // Yen waits until amounts can be typed and exported without decimals (doc 20).
      .send({ name: 'Yen Nights', slug: `yen-nights-${owner.id}`, currency: 'JPY' })
      .expect(422);

    expect(problemSchema.parse(response.body)).toMatchObject({
      code: 'VALIDATION_FAILED',
      meta: { fields: [expect.objectContaining({ path: 'currency' })] },
    });
  });

  it('changes for the events made after, and leaves the ones before alone', async () => {
    const { id } = await createOrganization(app, owner, 'GBP');
    const before = await newEvent(id);

    const changed = organizationSchema.parse((await setCurrency(id, 'AUD').expect(200)).body);
    const after = await newEvent(id);
    const kept = eventSchema.parse((await read(org(id, `/events/${before.id}`)).expect(200)).body);

    expect(changed.currency).toBe('AUD');
    expect(after.currency).toBe('AUD');
    expect(kept.currency).toBe('GBP');
  });

  it('records who changed it, and nothing when it is saved unchanged', async () => {
    const { id } = await createOrganization(app, owner, 'GBP');

    await setCurrency(id, 'GBP').expect(200);
    await setCurrency(id, 'NPR').expect(200);

    const { items } = auditListSchema.parse((await read(org(id, '/audit-log')).expect(200)).body);

    expect(items.filter(({ action }) => action === 'ORGANIZATION_CURRENCY_CHANGED')).toEqual([
      expect.objectContaining({
        before: { currency: 'GBP' },
        after: { currency: 'NPR' },
        actorEmail: owner.email,
      }),
    ]);
  });

  it('is what its figures answer in before anything is sold', async () => {
    const { id } = await createOrganization(app, owner, 'NPR');

    const sales = salesSummarySchema.parse((await read(org(id, '/sales')).expect(200)).body);
    const trend = salesTrendSchema.parse(
      (await read(org(id, '/sales/trend?days=7')).expect(200)).body,
    );

    expect(sales).toMatchObject({
      currency: 'NPR',
      currencies: [],
      gross: { amountMinor: 0, currency: 'NPR' },
    });
    expect(trend.currency).toBe('NPR');
  });

  it('is changed only by those who manage the organisation', async () => {
    const { id } = await createOrganization(app, owner, 'GBP');
    const finance = await createAccount(app);

    await addMember(app, id, finance, 'finance');

    await setCurrency(id, 'AUD', finance).expect(403);
    expect(organizationSchema.parse((await read(org(id)).expect(200)).body).currency).toBe('GBP');
  });
});

describe('selling in rupees', () => {
  /**
   * Stripe doesn't settle in Nepal, so a paid rupee event must wait for Nepal's wallets (doc 12,
   * Phase N) even where the organisation's Stripe account is active, as one that began in pounds
   * has. A free one has nothing to pay out, so it can go live.
   */
  it('keeps a paid event from going on sale, even with an active Stripe account', async () => {
    const { id } = await createOrganization(app, owner, 'GBP');

    await connectPayouts(app, id);
    await setCurrency(id, 'NPR').expect(200);

    const event = await newEvent(id);
    const category = await write('post', org(id, `/events/${event.id}/ticket-categories`))
      .send({ name: 'General admission', description: '' })
      .expect(201);

    await write('post', org(id, `/events/${event.id}/ticket-types`))
      .send(
        ticketTypePayload((category.body as { id: string }).id, {
          priceMinor: 150_000,
          currency: 'NPR',
        }),
      )
      .expect(201);

    const readiness = eventReadinessSchema.parse(
      (await read(org(id, `/events/${event.id}/readiness`)).expect(200)).body,
    );

    expect(readiness.isReady).toBe(false);
    expect(readiness.checks).toContainEqual({ check: 'PAYOUTS', isRequired: true, isDone: false });
  });
});
