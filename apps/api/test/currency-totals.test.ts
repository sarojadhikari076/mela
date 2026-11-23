import { randomUUID } from 'node:crypto';

import {
  audienceListSchema,
  eventSalesListSchema,
  platformOrganizationDetailSchema,
  platformOverviewSchema,
  salesSummarySchema,
  salesTrendSchema,
} from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { PrismaService } from '#core/database/prisma.service.js';

import {
  createAccount,
  createOrganization,
  DASHBOARD_ORIGIN,
  type Account,
} from './support/accounts.js';
import { ticketTypeFor } from './support/buyer-records.js';
import { createHttpApp } from './support/create-http-app.js';
import { assertOwnDatabase, useOwnDatabase } from './support/database.js';
import { eventPayload } from './support/payloads.js';

/** A paid order's total, and the share of it that is Mela's fee. */
const GBP_TOTAL = 4130;
const AUD_TOTAL = 9900;
const FEE = 130;

/**
 * Decision 431: a total that spans events adds each currency apart. One organisation sells a
 * Bristol show in pounds and a Sydney show in Australian dollars, and nothing anywhere adds the two.
 * A headline or chart answers in one currency at a time, chosen with `?currency=`, and lists the
 * ones that have sales; a row that spans events carries one amount per currency.
 */
let app: INestApplication<App>;
let prisma: PrismaService;
let owner: Account;
let admin: Account;
let organizationId: string;
let poundsEventId: string;
let dollarsEventId: string;

const get = (path: string, account = owner) =>
  request(app.getHttpServer()).get(`/v1${path}`).set('Cookie', account.cookie);
const org = (path: string) => `/organizations/${organizationId}${path}`;

async function newEvent(currency: string) {
  const { body } = (await request(app.getHttpServer())
    .post(`/v1/organizations/${organizationId}/events`)
    .set('Cookie', owner.cookie)
    .set('Origin', DASHBOARD_ORIGIN)
    .send(eventPayload())
    .expect(201)) as { body: { id: string } };

  // Nothing is priced on it yet, so its currency can still change (decision 430). Choosing one
  // on screen is Phase N's third slice.
  await prisma.event.update({ where: { id: body.id }, data: { currency } });

  return body.id;
}

async function addOrder(eventId: string, currency: string, totalMinor: number, email: string) {
  const checkoutId = randomUUID();
  const ticketTypeId = await ticketTypeFor(prisma, { organizationId, eventId });

  await prisma.order.create({
    data: {
      organizationId,
      eventId,
      checkoutId,
      code: `ML-${randomUUID().slice(0, 6).toUpperCase()}`,
      firstName: 'Ada',
      lastName: 'Byron',
      email,
      subtotalMinor: totalMinor - FEE,
      discountMinor: 0,
      buyerFeeMinor: FEE,
      vatMinor: 0,
      totalMinor,
      platformFeeMinor: FEE,
      currency,
      feeMode: 'PASS_ON',
      vatRateBp: 0,
      pricingVersion: 2,
      paymentProvider: 'STRIPE',
      paymentReference: `pi_${checkoutId}`,
      paidAt: new Date(),
      items: {
        create: {
          ticketTypeId,
          nameSnapshot: 'Entry',
          unitPriceMinor: totalMinor - FEE,
          quantity: 1,
          discountMinor: 0,
          buyerFeeMinor: FEE,
          vatRateBp: 0,
        },
      },
    },
  });
}

// The platform's figures count every organisation in the database, so on the shared one another
// file's rupee orders could outnumber these pounds; this file keeps a database of its own.
let dropDatabase: () => Promise<void>;

beforeAll(async () => {
  dropDatabase = await useOwnDatabase('currency_totals');
  app = await createHttpApp();
  await assertOwnDatabase(app, 'currency_totals');
  prisma = app.get(PrismaService);
  owner = await createAccount(app);
  admin = await createAccount(app);
  organizationId = (await createOrganization(app, owner)).id;
  await prisma.user.update({ where: { id: admin.id }, data: { platformRole: 'ADMIN' } });

  poundsEventId = await newEvent('GBP');
  dollarsEventId = await newEvent('AUD');

  // Pounds has more orders, which makes it the organisation's main currency.
  await addOrder(poundsEventId, 'GBP', GBP_TOTAL, 'ada@example.com');
  await addOrder(poundsEventId, 'GBP', GBP_TOTAL, 'grace@example.com');
  await addOrder(dollarsEventId, 'AUD', AUD_TOTAL, 'ada@example.com');
});

afterAll(async () => {
  await app.close();
  await dropDatabase();
});

describe("an organisation's figures across currencies", () => {
  it('answer in the currency with the most orders, and list every currency sold', async () => {
    const sales = salesSummarySchema.parse((await get(org('/sales')).expect(200)).body);

    expect(sales.currency).toBe('GBP');
    expect(sales.currencies).toEqual(['GBP', 'AUD']);
    expect(sales.orderCount).toBe(2);
    expect(sales.gross).toEqual({ amountMinor: 2 * GBP_TOTAL, currency: 'GBP' });
  });

  it('answer in another currency when asked, counting only its orders', async () => {
    const sales = salesSummarySchema.parse(
      (await get(org('/sales?currency=AUD')).expect(200)).body,
    );

    expect(sales.currency).toBe('AUD');
    expect(sales.orderCount).toBe(1);
    expect(sales.gross).toEqual({ amountMinor: AUD_TOTAL, currency: 'AUD' });
    expect(sales.organiserReceives).toEqual({ amountMinor: AUD_TOTAL - FEE, currency: 'AUD' });
  });

  it('chart one currency at a time', async () => {
    const trend = salesTrendSchema.parse(
      (await get(org('/sales/trend?days=7&currency=AUD')).expect(200)).body,
    );

    expect(trend.currency).toBe('AUD');
    expect(trend.currencies).toEqual(['GBP', 'AUD']);
    expect(trend.totals.gross).toEqual({ amountMinor: AUD_TOTAL, currency: 'AUD' });
    expect(trend.points.every(({ gross }) => gross.currency === 'AUD')).toBe(true);
  });

  it('refuse a currency nobody sells in', async () => {
    await get(org('/sales?currency=XYZ')).expect(422);
  });

  it('show each event in its own currency', async () => {
    const { items } = eventSalesListSchema.parse(
      (await get(org('/sales/events')).expect(200)).body,
    );
    const byEvent = new Map(items.map((row) => [row.eventId, row]));

    expect(byEvent.get(poundsEventId)?.gross).toEqual({
      amountMinor: 2 * GBP_TOTAL,
      currency: 'GBP',
    });
    expect(byEvent.get(dollarsEventId)?.gross).toEqual({
      amountMinor: AUD_TOTAL,
      currency: 'AUD',
    });
  });

  it('show what each buyer spent in every currency they paid in', async () => {
    const { items } = audienceListSchema.parse((await get(org('/audience')).expect(200)).body);
    const ada = items.find(({ email }) => email === 'ada@example.com');

    expect(ada?.orders).toBe(2);
    expect(ada?.spent).toEqual([
      { amountMinor: GBP_TOTAL, currency: 'GBP' },
      { amountMinor: AUD_TOTAL, currency: 'AUD' },
    ]);
  });

  it('sorts buyers by orders, name, latest order and spending', async () => {
    for (const sort of ['orders', 'name', 'lastOrderAt', 'spent'] as const) {
      const { items } = audienceListSchema.parse(
        (await get(org(`/audience?sort=${sort}&dir=desc`)).expect(200)).body,
      );

      expect(items.map(({ email }) => email).sort()).toEqual([
        'ada@example.com',
        'grace@example.com',
      ]);
    }

    const byOrders = audienceListSchema.parse(
      (await get(org('/audience?sort=orders&dir=desc')).expect(200)).body,
    );

    expect(byOrders.items[0]?.email).toBe('ada@example.com');
  });
});

describe('the platform console across currencies', () => {
  it('totals one currency at a time, and lists every currency sold', async () => {
    const dollars = platformOverviewSchema.parse(
      (await get('/platform/overview?currency=AUD', admin).expect(200)).body,
    );

    // This file's database is its own, so its orders are the whole of that total.
    expect(dollars.currency).toBe('AUD');
    expect(dollars.currencies).toContain('GBP');
    expect(dollars.currencies).toContain('AUD');
    expect(dollars.allTime.gross).toEqual({ amountMinor: AUD_TOTAL, currency: 'AUD' });
    expect(dollars.last30Days.platformFee).toEqual({ amountMinor: FEE, currency: 'AUD' });
    expect(dollars.topOrganizations).toEqual([
      { id: organizationId, name: 'Riverside Festival', orders: 1, gross: dollars.allTime.gross },
    ]);
    expect(dollars.trend.every(({ gross }) => gross.currency === 'AUD')).toBe(true);
  });

  it('answers in pounds by default while pounds has the most orders', async () => {
    const overview = platformOverviewSchema.parse(
      (await get('/platform/overview', admin).expect(200)).body,
    );

    expect(overview.currency).toBe('GBP');
    expect(overview.allTime.gross.currency).toBe('GBP');
    expect(overview.trend.every(({ gross }) => gross.currency === 'GBP')).toBe(true);
  });

  it('shows an organisation selling in two currencies with an amount for each', async () => {
    const { organization: own } = platformOrganizationDetailSchema.parse(
      (await get(`/platform/organizations/${organizationId}`, admin).expect(200)).body,
    );

    expect(own.orders).toBe(3);
    expect(own.gross).toEqual([
      { amountMinor: 2 * GBP_TOTAL, currency: 'GBP' },
      { amountMinor: AUD_TOTAL, currency: 'AUD' },
    ]);
    expect(own.platformFee).toEqual([
      { amountMinor: 2 * FEE, currency: 'GBP' },
      { amountMinor: FEE, currency: 'AUD' },
    ]);
  });
});
