import { randomUUID } from 'node:crypto';

import type { INestApplication } from '@nestjs/common';
import { orderDetailSchema, orderListSchema, salesSummarySchema } from '@ticketpulse/contracts';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { PrismaService } from '../src/core/database/prisma.service.js';
import {
  addMember,
  createAccount,
  createOrganization,
  DASHBOARD_ORIGIN,
  type Account,
} from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';

const details = {
  name: 'Riverside Festival',
  description: 'By the river.',
  venueName: 'Riverside Park',
  venueAddress: '1 River Road',
  city: 'Bristol',
  timezone: 'Europe/London',
  startsAt: '2030-07-02T15:00:00.000Z',
  endsAt: '2030-07-04T22:00:00.000Z',
};

describe('orders in the dashboard', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let owner: Account;
  let organizationId: string;
  let eventId: string;
  let otherEventId: string;
  let stranger: Account;
  let strangerOrganizationId: string;
  const ticketTypeId = randomUUID();
  const shirtId = randomUUID();

  const get = (path: string, account = owner, org = organizationId) =>
    request(app.getHttpServer())
      .get(`/v1/organizations/${org}${path}`)
      .set('Cookie', account.cookie);

  const newEvent = async (account: Account, org: string) => {
    const { body } = (await request(app.getHttpServer())
      .post(`/v1/organizations/${org}/events`)
      .set('Cookie', account.cookie)
      .set('Origin', DASHBOARD_ORIGIN)
      .send(details)
      .expect(201)) as { body: { id: string } };

    return body.id;
  };

  async function addOrder(
    change: { eventId?: string; organizationId?: string; firstName?: string; email?: string } = {},
  ) {
    const code = `TP-${randomUUID().slice(0, 6).toUpperCase()}`;
    const checkoutId = randomUUID();
    const order = await prisma.order.create({
      data: {
        organizationId,
        eventId,
        checkoutId,
        code,
        firstName: 'Ada',
        lastName: 'Byron',
        email: 'ada@example.com',
        subtotalMinor: 4000,
        discountMinor: 0,
        buyerFeeMinor: 130,
        vatMinor: 667,
        totalMinor: 4130,
        platformFeeMinor: 130,
        currency: 'GBP',
        feeMode: 'PASS_ON',
        vatRateBp: 2000,
        pricingVersion: 2,
        paymentIntentId: `pi_${checkoutId}`,
        paidAt: new Date('2030-01-01T10:00:00.000Z'),
        ...change,
        items: {
          create: [
            {
              ticketTypeId,
              nameSnapshot: 'Weekend Pass',
              unitPriceMinor: 1500,
              quantity: 2,
              discountMinor: 0,
              buyerFeeMinor: 130,
              vatRateBp: 2000,
            },
            {
              ticketTypeId: shirtId,
              nameSnapshot: 'T-shirt',
              itemType: 'MERCHANDISE',
              unitPriceMinor: 1000,
              quantity: 1,
              discountMinor: 0,
              buyerFeeMinor: 0,
              vatRateBp: 2000,
            },
          ],
        },
      },
    });

    return order;
  }

  beforeAll(async () => {
    app = await createHttpApp();
    prisma = app.get(PrismaService);
    owner = await createAccount(app);
    stranger = await createAccount(app);
    ({ id: organizationId } = await createOrganization(app, owner));
    ({ id: strangerOrganizationId } = await createOrganization(app, stranger));
    eventId = await newEvent(owner, organizationId);
    otherEventId = await newEvent(owner, organizationId);
  });

  afterAll(async () => {
    await app.close();
  });

  it("lists an event's orders, newest first, and no other event's", async () => {
    const first = await addOrder();
    const second = await addOrder();

    await addOrder({ eventId: otherEventId });

    const body = orderListSchema.parse((await get(`/events/${eventId}/orders`).expect(200)).body);

    expect(body.items.slice(0, 2).map(({ id }) => id)).toEqual([second.id, first.id]);
    expect(body.items[0]).toMatchObject({
      buyerName: 'Ada Byron',
      itemCount: 3,
      total: { amountMinor: 4130 },
    });
    expect(body.items).toHaveLength(2);
  });

  it('pages through orders', async () => {
    const event = await newEvent(owner, organizationId);

    await addOrder({ eventId: event });
    await addOrder({ eventId: event });
    await addOrder({ eventId: event });

    const page = orderListSchema.parse(
      (await get(`/events/${event}/orders?limit=2`).expect(200)).body,
    );
    const next = orderListSchema.parse(
      (await get(`/events/${event}/orders?limit=2&cursor=${page.nextCursor ?? ''}`).expect(200))
        .body,
    );

    expect(page.items).toHaveLength(2);
    expect(next.items).toHaveLength(1);
    expect(next.nextCursor).toBeNull();
  });

  it.each([
    ['a code', (code: string) => code.toLowerCase(), 1],
    ['an email', () => 'grace@', 1],
    ['a first and last name', () => 'grace hopper', 1],
    ['nothing that matches', () => 'nobody', 0],
  ])('finds by %s', async (_name, query, count) => {
    const event = await newEvent(owner, organizationId);
    const { code } = await prisma.order
      .create({
        data: {
          ...(({ id: _id, ...rest }) => rest)(
            await addOrder({ eventId: event, firstName: 'Grace', email: 'grace@example.com' }),
          ),
          checkoutId: randomUUID(),
          code: `TP-${randomUUID().slice(0, 6).toUpperCase()}`,
          paymentIntentId: null,
          lastName: 'Unrelated',
          firstName: 'Bob',
          email: 'bob@example.com',
        },
      })
      .then(async ({ eventId: id }) => {
        await prisma.order.updateMany({
          where: { eventId: id, firstName: 'Grace' },
          data: { lastName: 'Hopper' },
        });

        return prisma.order.findFirstOrThrow({ where: { eventId: id, firstName: 'Grace' } });
      });
    const body = orderListSchema.parse(
      (await get(`/events/${event}/orders?q=${encodeURIComponent(query(code))}`).expect(200)).body,
    );

    expect(body.items).toHaveLength(count);
  });

  it('shows the full order, with what the organiser receives and no usable ticket', async () => {
    const order = await addOrder();

    await prisma.issuedTicket.create({
      data: {
        organizationId,
        eventId,
        orderId: order.id,
        orderItemId: (await prisma.orderItem.findFirstOrThrow({ where: { orderId: order.id } })).id,
        position: 0,
        name: 'Weekend Pass',
        manualCode: randomUUID().slice(0, 8),
        keyId: 'k1',
      },
    });

    const response = await get(`/events/${eventId}/orders/${order.id}`).expect(200);
    const body = orderDetailSchema.parse(response.body);

    expect(body).toMatchObject({
      subtotal: { amountMinor: 4000 },
      bookingFee: { amountMinor: 130 },
      organiserReceives: { amountMinor: 4000 },
      isEmailed: false,
    });
    expect(body.items).toHaveLength(2);
    expect(body.tickets).toHaveLength(1);
    expect(JSON.stringify(response.body)).not.toContain('credential');
    expect(JSON.stringify(response.body)).not.toContain('tp1.');
  });

  it('adds up real orders, by ticket', async () => {
    const event = await newEvent(owner, organizationId);

    await addOrder({ eventId: event });
    await addOrder({ eventId: event });

    const body = salesSummarySchema.parse((await get(`/events/${event}/sales`).expect(200)).body);

    expect(body).toMatchObject({
      orderCount: 2,
      itemCount: 6,
      gross: { amountMinor: 8260 },
      organiserReceives: { amountMinor: 8000 },
    });
    expect(body.byTicket).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          ticketTypeId,
          sold: 4,
          revenue: expect.objectContaining({ amountMinor: 6000 }) as unknown,
        }),
        expect.objectContaining({ ticketTypeId: shirtId, sold: 2 }),
      ]),
    );
  });

  it('starts at zero, not an error', async () => {
    const event = await newEvent(owner, organizationId);
    const body = salesSummarySchema.parse((await get(`/events/${event}/sales`).expect(200)).body);

    expect(body).toMatchObject({ orderCount: 0, gross: { amountMinor: 0 }, byTicket: [] });
  });

  it('adds up every event for the organisation, and nobody else', async () => {
    const org = await createOrganization(app, owner);
    const event = await newEvent(owner, org.id);

    await addOrder({ organizationId: org.id, eventId: event });

    const body = salesSummarySchema.parse((await get('/sales', owner, org.id).expect(200)).body);

    expect(body).toMatchObject({ orderCount: 1, gross: { amountMinor: 4130 } });

    const theirs = salesSummarySchema.parse(
      (await get('/sales', stranger, strangerOrganizationId).expect(200)).body,
    );

    expect(theirs.orderCount).toBe(0);
  });

  describe('who can see orders', () => {
    it.each([
      ['admin', 200],
      ['event_manager', 200],
      ['finance', 200],
      ['door_staff', 403],
    ] as const)('%s gets %i', async (role, status) => {
      const member = await createAccount(app);

      await addMember(app, organizationId, member, role);
      await get(`/events/${eventId}/orders`, member).expect(status);
      await get(`/events/${eventId}/sales`, member).expect(status);
      await get('/sales', member).expect(status);
    });

    it('never reaches another organisation', async () => {
      const order = await addOrder();

      await get(`/events/${eventId}/orders`, stranger).expect(404);
      await get(`/events/${eventId}/orders`, stranger, strangerOrganizationId).expect(404);
      await get(`/events/${eventId}/orders/${order.id}`, stranger, strangerOrganizationId).expect(
        404,
      );
      await get(`/events/${eventId}/sales`, stranger, strangerOrganizationId).expect(404);
    });

    it("can't read an order through another of the organisation's events", async () => {
      const order = await addOrder();

      await get(`/events/${otherEventId}/orders/${order.id}`).expect(404);
      await get(`/events/${eventId}/orders/not-a-uuid`).expect(404);
    });

    it('needs signing in', async () => {
      await request(app.getHttpServer())
        .get(`/v1/organizations/${organizationId}/sales`)
        .expect(401);
    });
  });
});
