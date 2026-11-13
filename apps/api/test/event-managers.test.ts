import { randomUUID } from 'node:crypto';

import {
  createdCheckoutSchema,
  eventListSchema,
  eventSchema,
  eventStaffListSchema,
  orderListSchema,
  salesSummarySchema,
} from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { PrismaService } from '#core/database/prisma.service.js';

import { OrdersRepository } from '../src/modules/orders/index.js';
import { TicketIssuer } from '../src/modules/ticketing/index.js';

import {
  addMember,
  connectPayouts,
  createAccount,
  createOrganization,
  DASHBOARD_ORIGIN,
  type Account,
} from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';
import { buyerPayload, ticketTypePayload } from './support/payloads.js';

const details = {
  description: 'By the river.',
  venueName: 'Riverside Park',
  venueAddress: '1 River Road',
  city: 'Bristol',
  timezone: 'Europe/London',
  refundPolicy: 'UP_TO_7_DAYS',
  startsAt: '2030-07-02T15:00:00.000Z',
  endsAt: '2030-07-04T22:00:00.000Z',
};
const buyer = buyerPayload();

type Event = { id: string; slug: string; name: string };

/**
 * Doc 03: an event manager runs the events they're assigned to, and sees nothing of the others,
 * not their orders, not their sales. Owners and admins decide who manages what.
 */
describe('event managers', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let owner: Account;
  let admin: Account;
  let manager: Account;
  let colleague: Account;
  let organizationId: string;
  let festival: Event;
  let other: Event;

  const http = () => request(app.getHttpServer());
  const orgPath = () => `/v1/organizations/${organizationId}`;
  const send = (method: 'post' | 'put' | 'delete', path: string, account = owner) =>
    http()[method](path).set('Cookie', account.cookie).set('Origin', DASHBOARD_ORIGIN);
  const get = (path: string, account = owner) => http().get(path).set('Cookie', account.cookie);
  const assign = (event: Event, account: Account, by = owner) =>
    send('put', `${orgPath()}/events/${event.id}/staff/${account.id}`, by).send({ gateIds: [] });

  const eventsFor = async (account: Account) =>
    eventListSchema
      .parse((await get(`${orgPath()}/events`, account).expect(200)).body)
      .items.map(({ id }) => id)
      .sort();

  async function createEvent(name: string, account = owner): Promise<Event> {
    const event = (
      await send('post', `${orgPath()}/events`, account)
        .send({ ...details, name })
        .expect(201)
    ).body as Event;
    const category = (
      await send('post', `${orgPath()}/events/${event.id}/ticket-categories`, account)
        .send({ name: 'General', description: '' })
        .expect(201)
    ).body as { id: string };

    await send('post', `${orgPath()}/events/${event.id}/ticket-types`, account)
      .send(ticketTypePayload(category.id, { name: 'Day Pass', kind: 'FREE', priceMinor: 0 }))
      .expect(201);

    const { version } = await prisma.event.findUniqueOrThrow({ where: { id: event.id } });

    await send('post', `${orgPath()}/events/${event.id}/publish`, account)
      .set('If-Match', String(version))
      .expect(200);

    return event;
  }

  /** A free order, so each event has a sale to hide or show. */
  async function sell(event: Event): Promise<void> {
    const { id: ticketTypeId } = await prisma.ticketType.findFirstOrThrow({
      where: { eventId: event.id },
    });
    const created = await http()
      .post('/v1/checkouts')
      .send({
        eventSlug: event.slug,
        clientKey: randomUUID(),
        deviceKey: randomUUID(),
        lines: [{ ticketTypeId, quantity: 1, choiceIds: [] }],
      })
      .expect(201);
    const { id, token } = createdCheckoutSchema.parse(created.body);
    const call = (method: 'patch' | 'post', path = '') =>
      http()[method](`/v1/checkouts/${id}${path}`).set('x-checkout-token', token);

    await call('patch').send(buyer).expect(200);
    await call('post', '/payment').expect(200);
  }

  beforeAll(async () => {
    app = await createHttpApp();
    prisma = app.get(PrismaService);
    owner = await createAccount(app);
    admin = await createAccount(app);
    manager = await createAccount(app);
    colleague = await createAccount(app);
    ({ id: organizationId } = await createOrganization(app, owner));
    await addMember(app, organizationId, admin, 'admin');
    await addMember(app, organizationId, manager, 'event_manager');
    await addMember(app, organizationId, colleague, 'event_manager');
    await connectPayouts(app, organizationId);

    festival = await createEvent('Managed Festival');
    other = await createEvent('Someone Else’s Night');
    await sell(festival);
    await sell(other);
    await sell(other);
  });

  afterAll(async () => {
    await app.close();
  });

  it('sees no events, orders or sales until someone assigns them', async () => {
    expect(await eventsFor(manager)).toEqual([]);
    await get(`${orgPath()}/events/${festival.id}`, manager).expect(404);
    await get(`${orgPath()}/events/${festival.id}/orders`, manager).expect(404);

    const orders = orderListSchema.parse(
      (await get(`${orgPath()}/orders`, manager).expect(200)).body,
    );
    const sales = salesSummarySchema.parse(
      (await get(`${orgPath()}/sales`, manager).expect(200)).body,
    );

    expect(orders.items).toEqual([]);
    expect(sales).toMatchObject({ orderCount: 0, byTicket: [] });
  });

  it('can only be assigned by an owner or an admin', async () => {
    await assign(festival, colleague, admin).expect(200);
    await assign(festival, manager, colleague).expect(403);
    await assign(festival, manager).expect(200);

    const staff = eventStaffListSchema.parse(
      (await get(`${orgPath()}/events/${festival.id}/staff`).expect(200)).body,
    );

    expect(staff.items).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ userId: manager.id, role: 'event_manager' }),
      ]),
    );
    expect(staff.candidates.map(({ userId }) => userId)).toEqual(
      expect.arrayContaining([manager.id, colleague.id]),
    );
  });

  it('sees only the events they manage, with their orders and sales', async () => {
    expect(await eventsFor(manager)).toEqual([festival.id]);
    await get(`${orgPath()}/events/${festival.id}`, manager).expect(200);
    await get(`${orgPath()}/events/${other.id}`, manager).expect(404);
    await get(`${orgPath()}/events/${other.id}/sales`, manager).expect(404);

    const orders = orderListSchema.parse(
      (await get(`${orgPath()}/orders`, manager).expect(200)).body,
    );
    const sales = salesSummarySchema.parse(
      (await get(`${orgPath()}/sales`, manager).expect(200)).body,
    );
    const byEvent = (await get(`${orgPath()}/sales/events`, manager).expect(200)).body as {
      items: { eventId: string }[];
    };

    expect(new Set(orders.items.map(({ eventId }) => eventId))).toEqual(new Set([festival.id]));
    expect(sales.orderCount).toBe(1);
    expect(sales.byTicket).toHaveLength(1);
    expect(byEvent.items.map(({ eventId }) => eventId)).toEqual([festival.id]);
  });

  /**
   * A ticket PDF carries working signed QR credentials, and the attendee routes rewrite the
   * address a live ticket is mailed to. None of the three paths carries an `:eventId`, so
   * `PolicyGuard` never gets to check the event: the tenant client is the only thing standing
   * there, and an organisation check alone would let a manager reach any event's tickets.
   */
  it('reaches no tickets of an event it does not manage', async () => {
    // Issued by hand, because the worker that normally does it isn't running here.
    const issuer = app.get(TicketIssuer, { strict: false });
    const orders = app.get(OrdersRepository, { strict: false });
    const issue = async (eventId: string) => {
      const { id } = await prisma.order.findFirstOrThrow({ where: { eventId } });

      await issuer.issue((await orders.find(id)) as never);

      return id;
    };
    const managed = await issue(festival.id);
    const unmanaged = await issue(other.id);
    const ticket = await prisma.issuedTicket.findFirstOrThrow({
      where: { orderId: unmanaged },
    });
    const attendee = { name: 'Taken Over', email: 'attacker@example.com' };

    await get(`${orgPath()}/orders/${unmanaged}/tickets.pdf`, manager).expect(404);
    await http()
      .patch(`${orgPath()}/orders/${unmanaged}/tickets/${ticket.id}`)
      .set('Cookie', manager.cookie)
      .set('Origin', DASHBOARD_ORIGIN)
      .set('If-Match', '1')
      .send(attendee)
      .expect(404);
    await send(
      'post',
      `${orgPath()}/orders/${unmanaged}/tickets/${ticket.id}/send`,
      manager,
    ).expect(404);

    // The address on that ticket is untouched, so no refusal leaked a write on the way out.
    const after = await prisma.issuedTicket.findUniqueOrThrow({ where: { id: ticket.id } });

    expect(after.attendeeEmail).not.toBe(attendee.email);

    // And the manager still reaches their own event's tickets, so this is scope, not a lock-out.
    await get(`${orgPath()}/orders/${managed}/tickets.pdf`, manager).expect(200);
  });

  /** An invoice names the buyer and the seller's PAN, and its row carries no event to scope by. */
  it('reaches no invoice of an event it does not manage', async () => {
    // Written by hand: these orders were free, and only a paid one is invoiced.
    const invoiced = async (eventId: string, number: number) => {
      const order = await prisma.order.findFirstOrThrow({ where: { eventId } });

      await prisma.invoice.create({
        data: {
          organizationId: order.organizationId,
          orderId: order.id,
          fiscalYear: '2083/84',
          number,
          kind: 'INVOICE',
          sellerName: 'Seller',
          sellerTaxNumber: '301234567',
          buyerName: 'Buyer',
          currency: order.currency,
          ticketsMinor: 0,
          vatRateBp: 0,
          vatMinor: 0,
          feesMinor: 0,
          totalMinor: 0,
          issuedAt: new Date(),
        },
      });

      return order.id;
    };
    const managed = await invoiced(festival.id, 1);
    const unmanaged = await invoiced(other.id, 2);

    await get(`${orgPath()}/orders/${unmanaged}/invoice.pdf`, manager).expect(404);
    await get(`${orgPath()}/orders/${managed}/invoice.pdf`, manager).expect(200);
  });

  it('keeps every event in view for owners and admins', async () => {
    expect(await eventsFor(owner)).toEqual(expect.arrayContaining([festival.id, other.id]));

    const sales = salesSummarySchema.parse(
      (await get(`${orgPath()}/sales`, admin).expect(200)).body,
    );

    expect(sales.orderCount).toBe(3);
  });

  it('manages the events they create and duplicate', async () => {
    const created = await createEvent('Manager’s Own Gig', manager);
    const copy = eventSchema.parse(
      (
        await send('post', `${orgPath()}/events/${festival.id}/duplicate`, manager)
          .send({ name: 'Managed Festival 2031', startsAt: '2031-07-02T15:00:00.000Z' })
          .expect(201)
      ).body,
    );

    expect(await eventsFor(manager)).toEqual([festival.id, created.id, copy.id].sort());
    await get(`${orgPath()}/events/${copy.id}`, manager).expect(200);
    expect(
      await prisma.eventStaff.count({
        where: { userId: manager.id, eventId: { in: [created.id, copy.id] } },
      }),
    ).toBe(2);
  });

  it('loses an event when taken off it', async () => {
    await send('delete', `${orgPath()}/events/${festival.id}/staff/${manager.id}`).expect(200);

    expect(await eventsFor(manager)).not.toContain(festival.id);
    await get(`${orgPath()}/events/${festival.id}`, manager).expect(404);
  });
});
