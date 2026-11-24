import { randomUUID } from 'node:crypto';

import {
  audienceListSchema,
  eventSalesListSchema,
  orderDetailSchema,
  ORDER_STATUSES,
  orderListSchema,
  salesSummarySchema,
  salesTrendSchema,
  ticketSalesSchema,
  type OrderStatus,
} from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { PrismaService } from '#core/database/prisma.service.js';

import { addDays, localDate, startOfDay } from '../src/modules/orders/domain/sales-calendar.js';
import { OrdersRepository } from '../src/modules/orders/index.js';

import {
  addMember,
  assignToEvent,
  createAccount,
  createOrganization,
  DASHBOARD_ORIGIN,
  type Account,
} from './support/accounts.js';
import { createTicketType } from './support/buyer-records.js';
import { createHttpApp } from './support/create-http-app.js';
import { eventPayload } from './support/payloads.js';

const details = eventPayload({ description: 'By the river.' });

/** The fields a test varies on a seeded order; everything else comes from the default row. */
type SeededOrder = {
  eventId?: string;
  organizationId?: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  totalMinor?: number;
  status?: OrderStatus;
  paidAt?: Date;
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

  const ticketsByEvent = new Map<string, { pass: string; shirt: string }>();

  /** The event's two ticket types, made once; the main event's keep the ids the tests name. */
  async function ticketsOf(event: string, org: string) {
    const known = ticketsByEvent.get(event);

    if (known) {
      return known;
    }

    const keys = { organizationId: org, eventId: event };
    const isMain = event === eventId;
    const made = {
      pass: await createTicketType(prisma, keys, isMain ? { id: ticketTypeId } : {}),
      shirt: await createTicketType(prisma, keys, {
        ...(isMain ? { id: shirtId } : {}),
        name: 'T-shirt',
      }),
    };

    ticketsByEvent.set(event, made);

    return made;
  }

  async function addOrder(change: SeededOrder = {}) {
    const tickets = await ticketsOf(
      change.eventId ?? eventId,
      change.organizationId ?? organizationId,
    );
    const code = `ML-${randomUUID().slice(0, 6).toUpperCase()}`;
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
        paymentProvider: 'STRIPE',
        paymentReference: `pi_${checkoutId}`,
        paidAt: new Date('2030-01-01T10:00:00.000Z'),
        ...change,
        items: {
          create: [
            {
              ticketTypeId: tickets.pass,
              nameSnapshot: 'Weekend Pass',
              unitPriceMinor: 1500,
              quantity: 2,
              discountMinor: 0,
              buyerFeeMinor: 130,
              vatRateBp: 2000,
            },
            {
              ticketTypeId: tickets.shirt,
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

  it('pages through orders, with a total', async () => {
    const event = await newEvent(owner, organizationId);

    await addOrder({ eventId: event });
    await addOrder({ eventId: event });
    await addOrder({ eventId: event });

    const page = orderListSchema.parse(
      (await get(`/events/${event}/orders?pageSize=2`).expect(200)).body,
    );
    const next = orderListSchema.parse(
      (await get(`/events/${event}/orders?pageSize=2&page=2`).expect(200)).body,
    );

    expect(page).toMatchObject({ page: 1, pageSize: 2, total: 3 });
    expect(page.items).toHaveLength(2);
    expect(next.items).toHaveLength(1);
  });

  describe('paging by cursor (decision 569)', () => {
    const names = ['Ada', 'Bea', 'Cal', 'Dee', 'Eli', 'Fay', 'Gus'];

    async function eventWithSevenOrders() {
      const event = await newEvent(owner, organizationId);

      for (const [index, firstName] of names.entries()) {
        await addOrder({
          eventId: event,
          firstName,
          lastName: index % 2 === 0 ? 'Smith' : 'Jones',
          // Two orders share every amount and instant, so ties have to break the same way each time.
          totalMinor: 1_000 + (index % 3) * 100,
          paidAt: new Date(`2030-02-0${String((index % 4) + 1)}T10:00:00.000Z`),
        });
      }

      return event;
    }

    const list = async (event: string, query: string) =>
      orderListSchema.parse((await get(`/events/${event}/orders?${query}`).expect(200)).body);

    it.each([
      ['newest first', 'sort=paidAt&dir=desc'],
      ['oldest first', 'sort=paidAt&dir=asc'],
      ['by total', 'sort=total&dir=desc'],
      ['by code', 'sort=code&dir=asc'],
      ['by buyer', 'sort=buyer&dir=asc'],
    ])(
      'walks every order exactly once, %s, and lands where skipping lands',
      async (_label, sort) => {
        const event = await eventWithSevenOrders();
        const bySkipping = await Promise.all(
          [1, 2, 3, 4].map((page) => list(event, `${sort}&pageSize=2&page=${String(page)}`)),
        );
        const seen: string[] = [];
        let after: string | undefined;

        for (let page = 1; page <= 4; page += 1) {
          const cursor = after === undefined ? '' : `&after=${encodeURIComponent(after)}`;
          const body = await list(event, `${sort}&pageSize=2&page=${String(page)}${cursor}`);

          expect(body.items.map(({ id }) => id)).toEqual(
            bySkipping[page - 1]?.items.map(({ id }) => id),
          );
          seen.push(...body.items.map(({ id }) => id));
          after = body.nextCursor;
        }

        expect(new Set(seen).size).toBe(7);
        expect(after).toBeUndefined();
      },
    );

    it('gives no cursor on a page that is not full, and a total that is exact', async () => {
      const event = await eventWithSevenOrders();
      const last = await list(event, 'pageSize=5&page=2');

      expect(last.items).toHaveLength(2);
      expect(last.nextCursor).toBeUndefined();
      expect(last).toMatchObject({ total: 7 });
      expect(last.isTotalCapped).toBeUndefined();
    });

    it('opens the right page for a cursor that is not this list\u2019s, by skipping', async () => {
      const event = await eventWithSevenOrders();
      const forged = Buffer.from('["nonsense"]').toString('base64url');
      const page = await list(event, `pageSize=2&page=2&after=${forged}`);
      const bySkipping = await list(event, 'pageSize=2&page=2');

      expect(page.items.map(({ id }) => id)).toEqual(bySkipping.items.map(({ id }) => id));
    });

    it('refuses a cursor that is far too long', async () => {
      const event = await eventWithSevenOrders();

      await get(`/events/${event}/orders?after=${'x'.repeat(500)}`).expect(422);
    });
  });

  it('filters by status and sorts by total', async () => {
    const event = await newEvent(owner, organizationId);

    await addOrder({ eventId: event, totalMinor: 100 });
    await addOrder({ eventId: event, totalMinor: 900 });
    await addOrder({ eventId: event, totalMinor: 500, status: 'REFUNDED' });

    const paid = orderListSchema.parse(
      (await get(`/events/${event}/orders?status=PAID&sort=total&dir=desc`).expect(200)).body,
    );

    expect(paid.items.map(({ total }) => total.amountMinor)).toEqual([900, 100]);
    expect(paid.total).toBe(2);
  });

  it('lists orders across events, naming each, and can narrow to one', async () => {
    const organization = await createOrganization(app, stranger);
    const first = await newEvent(stranger, organization.id);
    const second = await newEvent(stranger, organization.id);

    await addOrder({ organizationId: organization.id, eventId: first });
    await addOrder({ organizationId: organization.id, eventId: second });

    const all = orderListSchema.parse(
      (await get('/orders', stranger, organization.id).expect(200)).body,
    );
    const one = orderListSchema.parse(
      (await get(`/orders?eventId=${first}`, stranger, organization.id).expect(200)).body,
    );

    expect(all.total).toBe(2);
    expect(all.items[0]?.eventName).toBe('Riverside Festival');
    expect(one.items.map(({ eventId: id }) => id)).toEqual([first]);
  });

  describe("each status's count, for the list's tabs", () => {
    const none = { ALL: 0, PAID: 0, PARTIALLY_REFUNDED: 0, REFUNDED: 0, CANCELLED: 0 };
    let ours: string;
    let rival: string;
    let first: string;
    let second: string;

    const list = async (path: string, account = stranger, org = ours) =>
      orderListSchema.parse((await get(path, account, org).expect(200)).body);

    beforeAll(async () => {
      ({ id: ours } = await createOrganization(app, stranger));
      ({ id: rival } = await createOrganization(app, owner));
      first = await newEvent(stranger, ours);
      second = await newEvent(stranger, ours);

      const inFirst = { organizationId: ours, eventId: first };

      await addOrder({ ...inFirst, firstName: 'Grace' });
      await addOrder(inFirst);
      await addOrder({ ...inFirst, status: 'REFUNDED' });
      await addOrder({ ...inFirst, firstName: 'Grace', status: 'CANCELLED' });
      await addOrder({ organizationId: ours, eventId: second, status: 'PARTIALLY_REFUNDED' });

      // Another organisation's Graces, one in each state, which no count of ours may include.
      const theirs = await newEvent(owner, rival);

      for (const status of ORDER_STATUSES) {
        await addOrder({ organizationId: rival, eventId: theirs, firstName: 'Grace', status });
      }
    });

    it("counts each state across the organisation, and never another organisation's", async () => {
      await expect(list('/orders')).resolves.toMatchObject({
        total: 5,
        counts: { ALL: 5, PAID: 2, PARTIALLY_REFUNDED: 1, REFUNDED: 1, CANCELLED: 1 },
      });
      expect((await list('/orders', owner, rival)).counts).toEqual({
        ALL: 4,
        PAID: 1,
        PARTIALLY_REFUNDED: 1,
        REFUNDED: 1,
        CANCELLED: 1,
      });
    });

    it('keeps every count when a status is chosen, so the other tabs still say what they hold', async () => {
      const refunded = await list('/orders?status=REFUNDED');

      expect(refunded.items.map(({ status }) => status)).toEqual(['REFUNDED']);
      expect(refunded.total).toBe(1);
      expect(refunded.counts).toEqual((await list('/orders')).counts);
    });

    it('counts under the search, the event and the days, whatever status is chosen', async () => {
      const graces = { ...none, ALL: 2, PAID: 1, CANCELLED: 1 };

      expect((await list('/orders?q=grace')).counts).toEqual(graces);
      expect((await list('/orders?q=grace&status=PAID')).counts).toEqual(graces);
      expect((await list(`/orders?eventId=${second}`)).counts).toEqual({
        ...none,
        ALL: 1,
        PARTIALLY_REFUNDED: 1,
      });
      expect((await list('/orders?from=2031-01-01')).counts).toEqual(none);
      expect((await list('/orders?q=nobody')).counts).toEqual(none);
    });

    it("counts only the event's own orders on its list", async () => {
      expect((await list(`/events/${first}/orders?status=CANCELLED`)).counts).toEqual({
        ...none,
        ALL: 4,
        PAID: 2,
        REFUNDED: 1,
        CANCELLED: 1,
      });
    });

    it('counts only the events an event manager works', async () => {
      const manager = await createAccount(app);

      await addMember(app, ours, manager, 'event_manager');
      await assignToEvent(app, ours, second, manager);

      expect((await list('/orders', manager)).counts).toEqual({
        ...none,
        ALL: 1,
        PARTIALLY_REFUNDED: 1,
      });
    });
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
          code: `ML-${randomUUID().slice(0, 6).toUpperCase()}`,
          paymentProvider: null,
          paymentReference: null,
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

    const response = await get(`/orders/${order.id}`).expect(200);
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

  it('gives the name as the two fields it was stored in, so a two-word first name survives an edit', async () => {
    const order = await addOrder({ firstName: 'Mary Jane', lastName: 'Watson' });
    const body = orderDetailSchema.parse((await get(`/orders/${order.id}`).expect(200)).body);

    expect(body.buyerName).toBe('Mary Jane Watson');
    expect(body.nameFields).toEqual({ firstName: 'Mary Jane', lastName: 'Watson' });
  });

  it('adds up real orders, by ticket', async () => {
    const event = await newEvent(owner, organizationId);

    await addOrder({ eventId: event });
    await addOrder({ eventId: event });

    const body = salesSummarySchema.parse((await get(`/events/${event}/sales`).expect(200)).body);
    const tickets = await ticketsOf(event, organizationId);

    expect(body).toMatchObject({
      orderCount: 2,
      itemCount: 6,
      gross: { amountMinor: 8260 },
      organiserReceives: { amountMinor: 8000 },
    });
    expect(body.byTicket).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          ticketTypeId: tickets.pass,
          sold: 4,
          revenue: expect.objectContaining({ amountMinor: 6000 }) as unknown,
        }),
        expect.objectContaining({ ticketTypeId: tickets.shirt, sold: 2 }),
      ]),
    );
  });

  it('leaves refunded and cancelled orders out of every total', async () => {
    const event = await newEvent(owner, organizationId);

    await addOrder({ eventId: event });
    await addOrder({ eventId: event, status: 'REFUNDED' });
    await addOrder({ eventId: event, status: 'CANCELLED' });

    const body = salesSummarySchema.parse((await get(`/events/${event}/sales`).expect(200)).body);

    expect(body).toMatchObject({ orderCount: 1, itemCount: 3, gross: { amountMinor: 4130 } });
  });

  describe('the sales trend', () => {
    const DAY_MS = 24 * 60 * 60 * 1_000;
    const daysAgo = (days: number) => new Date(Date.now() - days * DAY_MS);

    it('fills quiet days with zero, and compares with the period before', async () => {
      const event = await newEvent(owner, organizationId);

      await addOrder({ eventId: event, paidAt: daysAgo(1) });
      await addOrder({ eventId: event, paidAt: daysAgo(1) });
      await addOrder({ eventId: event, paidAt: daysAgo(10) });

      const body = salesTrendSchema.parse(
        (await get(`/events/${event}/sales/trend?days=7`).expect(200)).body,
      );

      expect(body.points).toHaveLength(7);
      expect(body.points.filter(({ orders }) => orders === 0)).toHaveLength(6);
      expect(body.totals).toMatchObject({ orders: 2, items: 6, gross: { amountMinor: 8260 } });
      expect(body.previous).toMatchObject({ orders: 1, gross: { amountMinor: 4130 } });
    });

    it("starts its first day at the event's own midnight, not the server's", async () => {
      const event = await newEvent(owner, organizationId);
      const timeZone = details.timezone;
      const midnight = startOfDay(addDays(localDate(new Date(), timeZone), -6), timeZone);

      // A minute either side of the line between this week and the one before.
      await addOrder({ eventId: event, paidAt: new Date(midnight.getTime() + 60_000) });
      await addOrder({ eventId: event, paidAt: new Date(midnight.getTime() - 60_000) });

      const body = salesTrendSchema.parse(
        (await get(`/events/${event}/sales/trend?days=7`).expect(200)).body,
      );

      expect(body.points[0]).toMatchObject({ orders: 1 });
      expect(body.totals.orders).toBe(1);
      expect(body.previous).toMatchObject({ orders: 1 });
    });

    it('covers everything from the first sale when no range is asked for', async () => {
      const event = await newEvent(owner, organizationId);

      await addOrder({ eventId: event, paidAt: daysAgo(3) });

      const body = salesTrendSchema.parse(
        (await get(`/events/${event}/sales/trend`).expect(200)).body,
      );

      expect(body.points).toHaveLength(4);
      expect(body.previous).toBeNull();
    });

    it('refuses a range it does not offer', async () => {
      await get(`/events/${eventId}/sales/trend?days=11`).expect(422);
    });

    it("never counts another organisation's orders", async () => {
      const body = salesTrendSchema.parse(
        (await get('/sales/trend', stranger, strangerOrganizationId).expect(200)).body,
      );

      expect(body.totals.orders).toBe(0);
    });
  });

  it('adds up each event, for this organisation only', async () => {
    const event = await newEvent(owner, organizationId);

    await addOrder({ eventId: event });
    await addOrder({ eventId: event });

    const own = eventSalesListSchema.parse((await get('/sales/events').expect(200)).body);
    const theirs = eventSalesListSchema.parse(
      (await get('/sales/events', stranger, strangerOrganizationId).expect(200)).body,
    );

    expect(own.items.find(({ eventId: id }) => id === event)).toMatchObject({
      orders: 2,
      items: 6,
      gross: { amountMinor: 8260 },
    });
    expect(theirs.items.some(({ eventId: id }) => id === event)).toBe(false);
  });

  describe('the audience', () => {
    let organization: string;
    let event: string;
    const read = async (query = '') =>
      audienceListSchema.parse(
        (await get(`/audience${query}`, stranger, organization).expect(200)).body,
      );

    beforeAll(async () => {
      ({ id: organization } = await createOrganization(app, stranger));
      event = await newEvent(stranger, organization);

      const buyer = { organizationId: organization, eventId: event };

      await addOrder({ ...buyer, email: 'repeat@example.com', firstName: 'Old' });
      await addOrder({
        ...buyer,
        email: 'repeat@example.com',
        firstName: 'Rita',
        paidAt: new Date('2030-06-01T10:00:00.000Z'),
      });
      await addOrder({ ...buyer, email: 'once@example.com', firstName: 'Omar' });
    });

    it('groups a buyer’s orders by email, with their latest name', async () => {
      const { items, total } = await read('?sort=spent');

      expect(total).toBe(2);
      expect(items[0]).toMatchObject({
        email: 'repeat@example.com',
        name: 'Rita Byron',
        orders: 2,
        items: 6,
        spent: [{ amountMinor: 8260, currency: 'GBP' }],
      });
    });

    it('searches names and emails, treating wildcards as plain text', async () => {
      await expect(read('?q=omar')).resolves.toMatchObject({ total: 1 });
      await expect(read('?q=%25')).resolves.toMatchObject({ total: 0 });
    });

    it('pages', async () => {
      const { items } = await read('?pageSize=1&page=2');

      expect(items).toHaveLength(1);
    });

    it("can't be read from another organisation", async () => {
      await get('/audience', owner, organization).expect(404);
    });
  });

  describe("one ticket's sales", () => {
    /** One ticket's sales on `event`: its pass, unless a ticket is named. */
    const salesOf = async (event: string, ticket?: string) =>
      ticketSalesSchema.parse(
        (
          await get(
            `/events/${event}/ticket-types/${ticket ?? (await ticketsOf(event, organizationId)).pass}/sales`,
          ).expect(200)
        ).body,
      );

    it('counts the orders holding this ticket, and no other figures', async () => {
      const event = await newEvent(owner, organizationId);
      const paidAt = new Date('2030-03-01T10:00:00.000Z');
      const newest = await addOrder({ eventId: event, paidAt, firstName: 'Grace' });

      await addOrder({ eventId: event, paidAt: new Date('2030-02-01T10:00:00.000Z') });
      await addOrder({ eventId: event, status: 'REFUNDED', paidAt });
      await addOrder({ eventId: otherEventId, paidAt });

      const body = await salesOf(event);

      expect(body).toMatchObject({
        ticketTypeId: (await ticketsOf(event, organizationId)).pass,
        orderCount: 2,
        sold: 4,
        revenue: { amountMinor: 6000 },
        lastSoldAt: paidAt.toISOString(),
      });
      expect(body.recentOrders).toHaveLength(2);
      expect(body.recentOrders[0]).toMatchObject({
        id: newest.id,
        code: newest.code,
        buyerName: 'Grace Byron',
        quantity: 2,
        status: 'PAID',
      });
    });

    it('fills the last 30 days, with quiet days at zero', async () => {
      const event = await newEvent(owner, organizationId);

      await addOrder({ eventId: event, paidAt: new Date() });

      const { dailySold } = await salesOf(event);

      expect(dailySold).toHaveLength(30);
      expect(dailySold.at(-1)).toBe(2);
      expect(dailySold.slice(0, -1).every((sold) => sold === 0)).toBe(true);
    });

    it('starts at zero, not an error', async () => {
      const body = await salesOf(otherEventId, randomUUID());

      expect(body).toMatchObject({ orderCount: 0, sold: 0, lastSoldAt: null, recentOrders: [] });
    });

    it('keeps to the roles that read orders, and the one organisation', async () => {
      const door = await createAccount(app);
      const path = `/events/${eventId}/ticket-types/${ticketTypeId}/sales`;

      await addMember(app, organizationId, door, 'door_staff');
      await get(path, door).expect(403);
      await get(path, stranger).expect(404);
      await get(path, stranger, strangerOrganizationId).expect(404);
      await get(`/events/${eventId}/ticket-types/not-a-uuid/sales`).expect(404);
    });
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

      if (role === 'event_manager') {
        await assignToEvent(app, organizationId, eventId, member);
      }

      await get(`/events/${eventId}/orders`, member).expect(status);
      await get(`/events/${eventId}/sales`, member).expect(status);
      await get('/sales', member).expect(status);
    });

    it('never reaches another organisation', async () => {
      const order = await addOrder();

      await get(`/events/${eventId}/orders`, stranger).expect(404);
      await get(`/events/${eventId}/orders`, stranger, strangerOrganizationId).expect(404);
      await get(`/orders/${order.id}`, stranger, strangerOrganizationId).expect(404);
      await get(`/events/${eventId}/sales`, stranger, strangerOrganizationId).expect(404);
    });

    it("doesn't find an order that isn't one", async () => {
      await get('/orders/not-a-uuid').expect(404);
    });

    it('needs signing in', async () => {
      await request(app.getHttpServer())
        .get(`/v1/organizations/${organizationId}/sales`)
        .expect(401);
    });
  });

  describe('downloads', () => {
    it('gives every order as a spreadsheet, leaving out other events on request', async () => {
      const order = await addOrder({ firstName: '=HYPERLINK("evil")', email: 'csv@example.com' });
      const { text, headers } = await get(`/orders/export?eventId=${eventId}&q=csv@example`).expect(
        200,
      );

      expect(headers['content-type']).toContain('text/csv');
      expect(text).toContain(order.code);
      // A spreadsheet would run this as a formula without the leading apostrophe.
      expect(text).toContain(`"'=HYPERLINK(""evil"") Byron"`);
      expect(text.trim().split('\r\n')).toHaveLength(2);
    });

    it('keeps to the roles that read orders, and the one organisation', async () => {
      const door = await createAccount(app);

      await addMember(app, organizationId, door, 'door_staff');
      await get('/orders/export', door).expect(403);

      const mine = await addOrder({ email: 'private@example.com' });
      const { text } = await get('/orders/export', stranger, strangerOrganizationId).expect(200);

      expect(text).not.toContain(mine.code);
    });

    /**
     * `exportSalesByEvent`, the Finance download, which doc 18's Phase 5 rates high-risk. The
     * risk is not the CSV: it is that the figures come back from SQL as `bigint` and are divided
     * into pounds in JavaScript, which is the shape of bug `inCurrency` exists to stop.
     */
    it('gives Finance every event, with the fee as the difference between the two totals', async () => {
      await addOrder({ email: 'finance@example.com' });

      const { text, headers } = await get('/sales/events/export').expect(200);
      const [header, ...rows] = text.trim().split('\r\n');

      expect(headers['content-type']).toContain('text/csv');
      expect(header).toBe('Event,Orders,Items sold,Buyers paid,You receive,Mela fee,Currency');

      const riverside = rows.find((row) => row.startsWith('Riverside Festival'));
      const [, , , gross, net, fee, currency] = (riverside ?? '').split(',');

      expect(currency).toBe('GBP');
      // Pounds with two decimals, and our fee is exactly what the organiser does not receive.
      expect(gross).toMatch(/^\d+\.\d{2}$/);
      expect(Number(fee).toFixed(2)).toBe((Number(gross) - Number(net)).toFixed(2));
    });

    it('keeps the Finance download to the roles that may read money', async () => {
      const door = await createAccount(app);

      await addMember(app, organizationId, door, 'door_staff');
      await get('/sales/events/export', door).expect(403);
    });

    it('records a Finance download in the audit log, with its row count', async () => {
      await addOrder({ email: 'audited-sales@example.com' });

      const { text } = await get('/sales/events/export').expect(200);
      const entry = await prisma.auditLog.findFirstOrThrow({
        where: { organizationId, action: 'DATA_EXPORTED', targetLabel: 'every event' },
        orderBy: { id: 'desc' },
      });

      expect(entry.after).toMatchObject({
        export: 'sales',
        rows: String(text.trim().split('\r\n').length - 1),
      });
    });

    it('records who downloaded what, and how many rows, never the rows', async () => {
      const order = await addOrder({ email: 'audited@example.com' });
      const { text } = await get(`/orders/export?eventId=${eventId}`).expect(200);
      const entry = await prisma.auditLog.findFirstOrThrow({
        where: { organizationId, action: 'DATA_EXPORTED', targetId: eventId },
        orderBy: { id: 'desc' },
      });

      expect(entry).toMatchObject({
        actorId: owner.id,
        targetLabel: 'Riverside Festival',
        after: { export: 'orders', rows: String(text.trim().split('\r\n').length - 1) },
      });
      expect(JSON.stringify(entry)).not.toContain(order.code);
      expect(JSON.stringify(entry)).not.toContain('audited@example.com');

      await get('/orders/export').expect(200);
      expect(
        await prisma.auditLog.count({
          where: { organizationId, action: 'DATA_EXPORTED', targetId: organizationId },
        }),
      ).toBeGreaterThan(0);
    });

    it('gives Finance each event’s takings, fee and what the organiser receives', async () => {
      const org = await createOrganization(app, owner);
      const event = await newEvent(owner, org.id);

      await addOrder({ organizationId: org.id, eventId: event });
      await addOrder({ organizationId: org.id, eventId: event, status: 'REFUNDED' });

      const { text, headers } = await get('/sales/events/export', owner, org.id).expect(200);
      const [header, row, ...rest] = text.trim().split('\r\n');

      expect(headers['content-type']).toContain('text/csv');
      expect(header).toBe('Event,Orders,Items sold,Buyers paid,You receive,Mela fee,Currency');
      // Refunded orders are out, as on the page.
      expect(rest).toHaveLength(0);

      const body = eventSalesListSchema.parse(
        (await get('/sales/events', owner, org.id).expect(200)).body,
      );
      const [figures] = body.items;
      const pounds = (minor = 0) => (minor / 100).toFixed(2);

      expect(row).toBe(
        [
          'Riverside Festival',
          figures?.orders,
          figures?.items,
          pounds(figures?.gross.amountMinor),
          pounds(figures?.organiserReceives.amountMinor),
          pounds((figures?.gross.amountMinor ?? 0) - (figures?.organiserReceives.amountMinor ?? 0)),
          'GBP',
        ].join(','),
      );
      expect(
        await prisma.auditLog.count({
          where: {
            organizationId: org.id,
            action: 'DATA_EXPORTED',
            after: { path: ['export'], equals: 'sales' },
          },
        }),
      ).toBe(1);

      const door = await createAccount(app);

      await addMember(app, org.id, door, 'door_staff');
      await get('/sales/events/export', door, org.id).expect(403);

      const { text: theirs } = await get(
        '/sales/events/export',
        stranger,
        strangerOrganizationId,
      ).expect(200);

      expect(theirs).not.toContain('Riverside Festival');
    });

    it('never includes health-related answers', async () => {
      const order = await addOrder();

      await prisma.orderAnswer.create({
        data: {
          organizationId,
          eventId,
          orderId: order.id,
          question: 'Access',
          answer: 'Wheelchair space',
          isSensitive: true,
        },
      });

      const { text } = await get('/orders/export').expect(200);

      expect(text).not.toContain('Wheelchair');
    });
  });

  describe('attendees', () => {
    async function ticketedOrder(email: string) {
      const order = await addOrder({ email });
      const { id: orderItemId } = await prisma.orderItem.findFirstOrThrow({
        where: { orderId: order.id },
      });
      const manualCode = randomUUID().slice(0, 8).toUpperCase();

      await prisma.issuedTicket.create({
        data: {
          organizationId,
          eventId,
          orderId: order.id,
          orderItemId,
          position: 0,
          name: 'Weekend Pass',
          manualCode,
          keyId: 'k1',
        },
      });

      return { order, manualCode };
    }

    it('lists each ticket with who bought it, and finds them by any detail', async () => {
      const email = `${randomUUID()}@example.com`;
      const { order, manualCode } = await ticketedOrder(email);

      for (const q of [email, manualCode, order.code]) {
        const { body } = (await get(
          `/events/${eventId}/attendees?q=${encodeURIComponent(q)}`,
        ).expect(200)) as { body: { total: number; items: { orderId: string }[] } };

        expect(body.total).toBe(1);
        expect(body.items[0]?.orderId).toBe(order.id);
      }
    });

    it('pages by cursor to the same tickets as skipping does (decision 569)', async () => {
      for (let index = 0; index < 5; index += 1) {
        await ticketedOrder(`${randomUUID()}@example.com`);
      }

      type Page = { items: { id: string }[]; nextCursor?: string; total: number };
      const read = async (query: string) =>
        (await get(`/events/${eventId}/attendees?${query}`).expect(200)).body as Page;
      const skipped = await read('pageSize=2&page=2');
      const first = await read('pageSize=2');
      const second = await read(
        `pageSize=2&page=2&after=${encodeURIComponent(first.nextCursor ?? '')}`,
      );

      expect(first.nextCursor).toBeDefined();
      expect(second.items.map(({ id }) => id)).toEqual(skipped.items.map(({ id }) => id));
      expect(second.items.map(({ id }) => id)).not.toContain(first.items[0]?.id);
    });

    it('downloads, and stays inside the organisation', async () => {
      const email = `${randomUUID()}@example.com`;
      const { manualCode } = await ticketedOrder(email);
      const { text } = await get(`/events/${eventId}/attendees/export`).expect(200);

      expect(text).toContain(manualCode);
      expect(
        await prisma.auditLog.count({
          where: {
            organizationId,
            action: 'DATA_EXPORTED',
            targetId: eventId,
            after: { path: ['export'], equals: 'attendees' },
          },
        }),
      ).toBeGreaterThan(0);
      await get(`/events/${eventId}/attendees`, stranger, strangerOrganizationId).expect(404);
    });
  });

  describe('answers', () => {
    async function answeredOrder() {
      const order = await addOrder();
      const { id: orderItemId } = await prisma.orderItem.findFirstOrThrow({
        where: { orderId: order.id },
      });
      const shared = { organizationId, eventId, orderId: order.id };

      await prisma.orderAnswer.createMany({
        data: [
          { ...shared, orderItemId, question: 'Size', answer: 'Medium' },
          { ...shared, question: 'Found us through', answer: 'A friend' },
          { ...shared, orderItemId, question: 'Access', answer: 'Wheelchair', isSensitive: true },
        ],
      });

      return order;
    }

    it('shows answers on the order, and never a health-related one', async () => {
      const order = await answeredOrder();
      const body: unknown = (await get(`/orders/${order.id}`).expect(200)).body;
      const { items, answers } = orderDetailSchema.parse(body);

      expect(answers).toEqual([{ question: 'Found us through', answer: 'A friend' }]);
      expect(items.flatMap((item) => item.answers)).toEqual([
        { question: 'Size', answer: 'Medium' },
      ]);
      expect(JSON.stringify(body)).not.toContain('Wheelchair');
    });

    it.each([
      ['owner', 200],
      ['admin', 200],
      ['event_manager', 200],
      ['finance', 403],
      ['door_staff', 403],
    ] as const)('%s gets %i for health-related answers', async (role, status) => {
      const order = await answeredOrder();
      const member = role === 'owner' ? owner : await createAccount(app);

      if (role !== 'owner') {
        await addMember(app, organizationId, member, role);
      }

      if (role === 'event_manager') {
        await assignToEvent(app, organizationId, eventId, member);
      }

      await get(`/orders/${order.id}/sensitive-answers`, member).expect(status);
    });

    it('reads them within the one organisation only', async () => {
      const order = await answeredOrder();
      const route = `/orders/${order.id}/sensitive-answers`;
      const { body } = (await get(route).expect(200)) as { body: { items: { answer: string }[] } };

      expect(body.items.map(({ answer }) => answer)).toEqual(['Wheelchair']);
      await get(route, stranger, strangerOrganizationId).expect(404);
    });

    it('deletes health-related answers 30 days after the event, and only those', async () => {
      const order = await answeredOrder();
      const ended = new Date('2030-07-04T22:00:00.000Z');
      const orders = app.get(OrdersRepository);

      await orders.deleteSensitiveAnswers(new Date(ended.getTime() - 86_400_000));
      expect(await prisma.orderAnswer.count({ where: { orderId: order.id } })).toBe(3);

      await orders.deleteSensitiveAnswers(new Date(ended.getTime() + 86_400_000));
      expect(await prisma.orderAnswer.count({ where: { orderId: order.id } })).toBe(2);
      expect(
        await prisma.orderAnswer.count({ where: { orderId: order.id, isSensitive: true } }),
      ).toBe(0);
    });
  });
});
