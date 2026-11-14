import { randomUUID } from 'node:crypto';

import {
  attentionListSchema,
  createdCheckoutSchema,
  orderDetailSchema,
  refundRunSchema,
  type OrderDetail,
} from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import { ClsService } from 'nestjs-cls';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { EnvService } from '#core/config/env.service.js';
import { PrismaService } from '#core/database/prisma.service.js';
import type { EmailSender } from '#core/email/email-sender.js';
import { LivePublisher } from '#core/live/live.publisher.js';
import type { DomainEventRegistry } from '#core/outbox/domain-event-registry.js';
import { TenantContext } from '#core/tenancy/tenant-context.js';
import { Clock } from '#core/time/clock.js';

import { EventsService } from '../src/modules/events/index.js';
import { OrdersRepository, OrderTimeline } from '../src/modules/orders/index.js';
import { OrderNoticesHandler } from '../src/modules/refunds/application/order-notices.handler.js';
import { RefundRunsService } from '../src/modules/refunds/application/refund-runs.service.js';
import { RefundSettlement } from '../src/modules/refunds/application/refund-settlement.service.js';
import { RefundsOwedHandler } from '../src/modules/refunds/application/refunds-owed.handler.js';
import { RefundRunsRepository } from '../src/modules/refunds/infrastructure/refund-runs.repository.js';
import { RefundsRepository } from '../src/modules/refunds/infrastructure/refunds.repository.js';
import { signTicket, TicketIssuer, TicketsRepository } from '../src/modules/ticketing/index.js';

import {
  addMember,
  assignToEvent,
  connectPayouts,
  createAccount,
  createOrganization,
  DASHBOARD_ORIGIN,
  type Account,
} from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';
import { assertOwnDatabase, useOwnDatabase } from './support/database.js';
import { fakeEmails } from './support/emails.js';
import { FakeStripe } from './support/fake-stripe.js';
import { NO_REGISTRY } from './support/handlers.js';
import {
  buyerPayload,
  eventPayload,
  ticketTypePayload,
  type TicketTypePayload,
} from './support/payloads.js';

const details = eventPayload({
  name: 'Refund Festival',
  description: 'By the river.',
  refundPolicy: 'UP_TO_7_DAYS',
});
const buyer = buyerPayload();
const TICKET_PRICE = 2000;

type TicketRef = { id: string };

describe('refunds and cancelling', () => {
  let app: INestApplication<App>;
  let dropDatabase: () => Promise<void>;
  let prisma: PrismaService;
  let stripe: FakeStripe;
  let owner: Account;
  let manager: Account;
  let finance: Account;
  let stranger: Account;
  let organizationId: string;
  let strangerOrganizationId: string;
  let categoryId: string;
  let event: { id: string; slug: string };

  const http = () => request(app.getHttpServer());
  const orgPath = () => `/v1/organizations/${organizationId}`;
  const post = (path: string, account = owner) =>
    http().post(path).set('Cookie', account.cookie).set('Origin', DASHBOARD_ORIGIN);

  async function addTicket(change: Partial<TicketTypePayload> = {}) {
    const body: unknown = (
      await post(`${orgPath()}/events/${event.id}/ticket-types`)
        .send(ticketTypePayload(categoryId, { priceMinor: TICKET_PRICE, ...change }))
        .expect(201)
    ).body;

    return body as { id: string };
  }

  /** A real purchase through the fake Stripe, ending with issued tickets. */
  async function buy(ticket: TicketRef, quantity: number) {
    const order = await pay(ticket, quantity);

    await issueTickets(order.id);

    return order;
  }

  /** As the worker does, from the order's `ORDER_PAID_TOPIC` event. */
  async function issueTickets(orderId: string) {
    const record = await app.get(OrdersRepository, { strict: false }).find(orderId);

    await app.get(TicketIssuer, { strict: false }).issue(record as never);
  }

  /** Paid, with its tickets not issued yet, as while the worker is behind or down. */
  async function pay(ticket: TicketRef, quantity: number) {
    const created = await http()
      .post('/v1/checkouts')
      .send({
        eventSlug: event.slug,
        clientKey: randomUUID(),
        deviceKey: randomUUID(),
        lines: [{ ticketTypeId: ticket.id, quantity, choiceIds: [] }],
      })
      .expect(201);
    const checkout = createdCheckoutSchema.parse(created.body);
    const call = (method: 'patch' | 'post', path = '') =>
      http()[method](`/v1/checkouts/${checkout.id}${path}`).set('x-checkout-token', checkout.token);

    await call('patch').send(buyer).expect(200);

    await call('post', '/payment').expect(200);

    const intent = `pi_${checkout.id}`;

    if (stripe.payments.has(intent)) {
      stripe.pay(intent);
      await call('post', '/payment/confirm').expect(200);
    }

    return prisma.order.findUniqueOrThrow({ where: { checkoutId: checkout.id } });
  }

  const read = async (id: string): Promise<OrderDetail> =>
    orderDetailSchema.parse(
      (await http().get(`${orgPath()}/orders/${id}`).set('Cookie', owner.cookie).expect(200)).body,
    );

  const refund = (id: string, body: object, account = owner) =>
    post(`${orgPath()}/orders/${id}/refunds`, account).send({
      clientKey: randomUUID(),
      reason: 'REQUESTED_BY_CUSTOMER',
      ...body,
    });

  const poolSold = async (ticketTypeId: string) => {
    const link = await prisma.ticketTypePool.findFirstOrThrow({ where: { ticketTypeId } });
    const pool = await prisma.inventoryPool.findUniqueOrThrow({ where: { id: link.poolId } });

    return pool.sold;
  };

  beforeAll(async () => {
    stripe = new FakeStripe();
    // This file drives a global sweep with a mocked clock, so it gets a database of its
    // own rather than expiring other files' live rows. See `support/database.ts`.
    dropDatabase = await useOwnDatabase('refunds');
    app = await createHttpApp(stripe);
    await assertOwnDatabase(app, 'refunds');
    prisma = app.get(PrismaService);
    owner = await createAccount(app);
    manager = await createAccount(app);
    finance = await createAccount(app);
    stranger = await createAccount(app);
    ({ id: organizationId } = await createOrganization(app, owner));
    ({ id: strangerOrganizationId } = await createOrganization(app, stranger));
    await addMember(app, organizationId, manager, 'event_manager');
    await addMember(app, organizationId, finance, 'finance');
    await connectPayouts(app, organizationId);

    event = (await post(`${orgPath()}/events`).send(details).expect(201)).body as typeof event;
    await assignToEvent(app, organizationId, event.id, manager);

    const category = await post(`${orgPath()}/events/${event.id}/ticket-categories`)
      .send({ name: 'General', description: '' })
      .expect(201);

    categoryId = (category.body as { id: string }).id;
    await addTicket();

    const { version } = await prisma.event.findUniqueOrThrow({ where: { id: event.id } });

    await post(`${orgPath()}/events/${event.id}/publish`)
      .set('If-Match', String(version))
      .expect(200);
  });

  beforeEach(() => {
    stripe.refundStatus = 'succeeded';
    stripe.refusal = null;
    stripe.isRefundsDown = false;
    stripe.feeRefunded = 0;
    stripe.refundRequests = [];
  });

  afterAll(async () => {
    await app.close();
    await dropDatabase();
  });

  it('refunds a whole order: money, tickets, totals and an audit entry', async () => {
    const ticket = await addTicket();
    const order = await buy(ticket, 2);

    stripe.feeRefunded = order.platformFeeMinor;

    const body: unknown = (
      await refund(order.id, {
        kind: 'FULL',
        includeFees: true,
        returnToSale: true,
      }).expect(201)
    ).body;

    expect(body).toMatchObject({ status: 'SUCCEEDED' });
    expect(stripe.refundRequests).toHaveLength(1);
    expect(stripe.refundRequests[0]).toMatchObject({
      paymentIntentId: order.paymentReference,
      amountMinor: order.totalMinor,
      refundApplicationFee: true,
      reason: 'requested_by_customer',
    });

    const after = await read(order.id);

    expect(after.status).toBe('REFUNDED');
    expect(after.refunded.amountMinor).toBe(order.totalMinor);
    expect(after.refundable.amountMinor).toBe(0);
    expect(after.organiserReceives.amountMinor).toBe(0);
    expect(after.tickets.every(({ status }) => status === 'VOID')).toBe(true);
    await expect(poolSold(ticket.id)).resolves.toBe(0);

    const entries = await prisma.auditLog.findMany({ where: { targetId: order.id } });

    // In the order's own currency, so the audit log can write the amount the way it was paid.
    expect(entries.find(({ action }) => action === 'ORDER_REFUNDED')?.after).toMatchObject({
      amountMinor: String(order.totalMinor),
      currency: 'GBP',
    });
    await expect(
      prisma.outboxEvent.count({
        where: {
          topic: 'order.refunded',
          payload: { path: ['refundId'], equals: (body as { id: string }).id },
        },
      }),
    ).resolves.toBe(1);
  });

  it('refunds only an amount before the tickets exist, and then issues none', async () => {
    const ticket = await addTicket();
    const order = await pay(ticket, 2);

    const refused = await refund(order.id, {
      kind: 'FULL',
      includeFees: true,
      returnToSale: true,
    }).expect(409);

    expect(refused.body).toMatchObject({ code: 'TICKETS_NOT_ISSUED' });
    expect(stripe.refundRequests).toEqual([]);

    // An amount can go back at once, and leaves the tickets to come.
    await refund(order.id, { kind: 'AMOUNT', amountMinor: order.totalMinor }).expect(201);
    await issueTickets(order.id);

    await expect(read(order.id)).resolves.toMatchObject({ status: 'REFUNDED' });
    await expect(prisma.issuedTicket.count({ where: { orderId: order.id } })).resolves.toBe(0);
  });

  it('leaves capacity sold unless the organiser chooses to resell', async () => {
    const ticket = await addTicket();
    const order = await buy(ticket, 2);

    await refund(order.id, { kind: 'FULL', includeFees: true }).expect(201);
    await expect(poolSold(ticket.id)).resolves.toBe(2);
  });

  it('refunds chosen tickets and leaves the others valid', async () => {
    const ticket = await addTicket();
    const order = await buy(ticket, 2);
    const before = await read(order.id);
    const [first, second] = before.tickets;

    await refund(order.id, {
      kind: 'ITEMS',
      ticketIds: [first?.id],
      includeFees: false,
      returnToSale: true,
    }).expect(201);

    const after = await read(order.id);

    expect(stripe.refundRequests[0]).toMatchObject({
      amountMinor: TICKET_PRICE,
      refundApplicationFee: false,
    });
    expect(after.status).toBe('PARTIALLY_REFUNDED');
    expect(after.tickets.find(({ id }) => id === first?.id)?.status).toBe('VOID');
    expect(after.tickets.find(({ id }) => id === second?.id)?.status).toBe('VALID');
    await expect(poolSold(ticket.id)).resolves.toBe(1);

    await refund(order.id, { kind: 'ITEMS', ticketIds: [first?.id] }).expect(422);
  });

  it('refunds an amount and leaves every ticket valid', async () => {
    const order = await buy(await addTicket(), 1);

    await refund(order.id, { kind: 'AMOUNT', amountMinor: 500 }).expect(201);

    const after = await read(order.id);

    expect(after.status).toBe('PARTIALLY_REFUNDED');
    expect(after.refunded.amountMinor).toBe(500);
    expect(after.tickets.every(({ status }) => status === 'VALID')).toBe(true);

    await refund(order.id, { kind: 'AMOUNT', amountMinor: order.totalMinor }).expect(422);
  });

  it('quotes what a refund would give back without moving anything', async () => {
    const order = await buy(await addTicket(), 2);
    const body: unknown = (
      await post(`${orgPath()}/orders/${order.id}/refunds/quote`)
        .send({ kind: 'FULL', includeFees: false })
        .expect(200)
    ).body;

    expect(body).toMatchObject({
      amount: { amountMinor: TICKET_PRICE * 2 },
      maximum: { amountMinor: order.totalMinor },
    });
    expect(stripe.refundRequests).toHaveLength(0);
    await expect(prisma.refund.count({ where: { orderId: order.id } })).resolves.toBe(0);
  });

  it('a repeated request refunds once', async () => {
    const order = await buy(await addTicket(), 1);
    const clientKey = randomUUID();
    const body = { kind: 'AMOUNT', amountMinor: 100, clientKey };

    await Promise.all([refund(order.id, body).expect(201), refund(order.id, body).expect(201)]);

    expect(stripe.refundRequests).toHaveLength(1);
    await expect(read(order.id)).resolves.toMatchObject({ refunded: { amountMinor: 100 } });
  });

  it('two different refunds racing for the same money cannot both pass', async () => {
    const order = await buy(await addTicket(), 1);
    const results = await Promise.all([
      refund(order.id, { kind: 'AMOUNT', amountMinor: order.totalMinor }),
      refund(order.id, { kind: 'AMOUNT', amountMinor: order.totalMinor }),
    ]);

    expect(results.map(({ status }) => status).sort((first, second) => first - second)).toEqual([
      201, 422,
    ]);
    await expect(read(order.id)).resolves.toMatchObject({
      refunded: { amountMinor: order.totalMinor },
    });
  });

  it('settles a pending refund once, however many times Stripe says so', async () => {
    const ticket = await addTicket();
    const order = await buy(ticket, 2);

    stripe.refundStatus = 'pending';

    const body: unknown = (
      await refund(order.id, {
        kind: 'FULL',
        includeFees: true,
        returnToSale: true,
      }).expect(201)
    ).body;
    const { id } = body as { id: string };

    expect(body).toMatchObject({ status: 'PENDING' });

    const waiting = await read(order.id);

    expect(waiting.status).toBe('PAID');
    expect(waiting.refundable.amountMinor).toBe(0);
    expect(waiting.tickets.every(({ isRefunding }) => isRefunding)).toBe(true);

    stripe.refundStatus = 'succeeded';

    const settlement = app.get(RefundSettlement, { strict: false });

    await settlement.fromProvider({
      provider: 'STRIPE',
      accountId: order.paymentAccountId,
      reference: `re_${id}`,
    });
    await settlement.fromProvider({
      provider: 'STRIPE',
      accountId: order.paymentAccountId,
      reference: `re_${id}`,
    });

    const after = await read(order.id);

    expect(after.status).toBe('REFUNDED');
    expect(after.refunded.amountMinor).toBe(order.totalMinor);
    await expect(poolSold(ticket.id)).resolves.toBe(0);
  });

  it('ignores a refund event from the wrong connected account', async () => {
    const order = await buy(await addTicket(), 1);

    stripe.refundStatus = 'pending';

    const body: unknown = (
      await refund(order.id, {
        kind: 'AMOUNT',
        amountMinor: 100,
      }).expect(201)
    ).body;

    stripe.refundStatus = 'succeeded';
    await app.get(RefundSettlement, { strict: false }).fromProvider({
      provider: 'STRIPE',
      accountId: 'acct_someone_else',
      reference: `re_${(body as { id: string }).id}`,
    });

    await expect(read(order.id)).resolves.toMatchObject({ refunded: { amountMinor: 0 } });
  });

  it('records a refund Stripe refuses, and changes nothing else', async () => {
    const order = await buy(await addTicket(), 1);

    stripe.refusal = 'Insufficient funds in the account';

    const body: unknown = (
      await refund(order.id, {
        kind: 'FULL',
        includeFees: true,
      }).expect(201)
    ).body;

    expect(body).toMatchObject({
      status: 'FAILED',
      failureReason: 'Insufficient funds in the account',
    });

    const after = await read(order.id);

    expect(after.status).toBe('PAID');
    expect(after.refundable.amountMinor).toBe(order.totalMinor);
    expect(after.tickets.every(({ status }) => status === 'VALID')).toBe(true);
  });

  it('sends an unconfirmed refund again from the sweeper, with the same key', async () => {
    const order = await buy(await addTicket(), 1);

    stripe.isRefundsDown = true;

    const body: unknown = (
      await refund(order.id, {
        kind: 'FULL',
        includeFees: true,
      }).expect(201)
    ).body;
    const { id } = body as { id: string };

    expect(body).toMatchObject({ status: 'PENDING' });

    stripe.isRefundsDown = false;
    await prisma.refund.update({
      where: { id },
      data: { createdAt: new Date(Date.now() - 120_000) },
    });
    await app.get(RefundSettlement, { strict: false }).sweep();

    expect(stripe.refundRequests.map(({ refundId }) => refundId)).toEqual([id, id]);
    await expect(read(order.id)).resolves.toMatchObject({ status: 'REFUNDED' });
  });

  it('sweeps past a refund it can’t settle, and tries that one last next time', async () => {
    const stuck = await buy(await addTicket(), 1);
    const waiting = await buy(await addTicket(), 1);

    stripe.isRefundsDown = true;

    const ids: string[] = [];

    for (const order of [stuck, waiting]) {
      const body: unknown = (
        await refund(order.id, { kind: 'FULL', includeFees: true }).expect(201)
      ).body;

      ids.push((body as { id: string }).id);
    }

    const [stuckId = '', waitingId = ''] = ids;

    stripe.isRefundsDown = false;
    stripe.unreadableRefunds.add('re_unreadable');
    // The stuck one is older, so it is the first the sweeper meets.
    await prisma.refund.update({
      where: { id: stuckId },
      data: { createdAt: new Date(Date.now() - 180_000), providerRefundId: 're_unreadable' },
    });
    await prisma.refund.update({
      where: { id: waitingId },
      data: { createdAt: new Date(Date.now() - 120_000) },
    });

    const settlement = app.get(RefundSettlement, { strict: false });

    await expect(settlement.sweep()).resolves.toBeUndefined();
    await expect(read(waiting.id)).resolves.toMatchObject({ status: 'REFUNDED' });

    const left = await prisma.refund.findUniqueOrThrow({ where: { id: stuckId } });

    expect(left.status).toBe('PENDING');
    expect(left.sweptAt).not.toBeNull();

    stripe.unreadableRefunds.clear();
    await settlement.sweep();
    await expect(read(stuck.id)).resolves.toMatchObject({ status: 'REFUNDED' });
  });

  it('gives up on a refund Stripe never took, before its key could be forgotten', async () => {
    const order = await buy(await addTicket(), 1);

    stripe.isRefundsDown = true;

    const body: unknown = (await refund(order.id, { kind: 'FULL', includeFees: true }).expect(201))
      .body;
    const { id } = body as { id: string };

    await prisma.refund.update({
      where: { id },
      data: { createdAt: new Date(Date.now() - 13 * 60 * 60 * 1000) },
    });
    await app.get(RefundSettlement, { strict: false }).sweep();
    stripe.isRefundsDown = false;

    await expect(prisma.refund.findUniqueOrThrow({ where: { id } })).resolves.toMatchObject({
      status: 'FAILED',
      providerRefundId: null,
    });

    const after = await read(order.id);

    expect(after.status).toBe('PAID');
    expect(after.tickets.every(({ status }) => status === 'VALID')).toBe(true);
  });

  it('takes the money back off the order if Stripe fails a finished refund', async () => {
    const order = await buy(await addTicket(), 1);
    const body: unknown = (
      await refund(order.id, {
        kind: 'AMOUNT',
        amountMinor: 300,
      }).expect(201)
    ).body;

    stripe.refundStatus = 'failed';
    await app.get(RefundSettlement, { strict: false }).fromProvider({
      provider: 'STRIPE',
      accountId: order.paymentAccountId,
      reference: `re_${(body as { id: string }).id}`,
    });

    await expect(read(order.id)).resolves.toMatchObject({
      status: 'PAID',
      refunded: { amountMinor: 0 },
    });
  });

  it('gives a promo use back only when the whole order goes', async () => {
    const promo = await prisma.promoCode.create({
      data: {
        organizationId,
        eventId: event.id,
        code: `R${randomUUID().slice(0, 6)}`,
        discountType: 'PERCENT',
        value: 1000,
        currency: 'GBP',
        used: 1,
      },
    });
    const order = await buy(await addTicket(), 2);

    await prisma.promoRedemption.create({
      data: {
        organizationId,
        eventId: event.id,
        promoCodeId: promo.id,
        checkoutId: order.checkoutId ?? '',
        customerHash: 'hash',
        status: 'CONFIRMED',
      },
    });

    await refund(order.id, { kind: 'AMOUNT', amountMinor: 100 }).expect(201);
    expect((await prisma.promoCode.findUniqueOrThrow({ where: { id: promo.id } })).used).toBe(1);

    await refund(order.id, { kind: 'FULL', includeFees: true }).expect(201);
    expect((await prisma.promoCode.findUniqueOrThrow({ where: { id: promo.id } })).used).toBe(0);
  });

  it('takes refunds out of sales totals', async () => {
    const ticket = await addTicket();
    const order = await buy(ticket, 2);
    const sales = async () =>
      (
        await http()
          .get(`${orgPath()}/events/${event.id}/ticket-types/${ticket.id}/sales`)
          .set('Cookie', owner.cookie)
          .expect(200)
      ).body as { sold: number; revenue: { amountMinor: number } };
    const [first] = (await read(order.id)).tickets;

    await refund(order.id, { kind: 'ITEMS', ticketIds: [first?.id], includeFees: true }).expect(
      201,
    );

    await expect(sales()).resolves.toMatchObject({
      sold: 1,
      revenue: { amountMinor: TICKET_PRICE },
    });
  });

  it('cancels a paid order: tickets void, no money moves, and it only happens once', async () => {
    const ticket = await addTicket();
    const order = await buy(ticket, 2);

    await post(`${orgPath()}/orders/${order.id}/cancel`).send({ returnToSale: true }).expect(204);
    await post(`${orgPath()}/orders/${order.id}/cancel`).send({ returnToSale: true }).expect(409);

    const after = await read(order.id);

    expect(after.status).toBe('CANCELLED');
    expect(after.tickets.every(({ status }) => status === 'VOID')).toBe(true);
    expect(stripe.refundRequests).toHaveLength(0);
    await expect(poolSold(ticket.id)).resolves.toBe(0);
    await refund(order.id, { kind: 'FULL', includeFees: true }).expect(409);
  });

  it('refuses a refund on an order that never went through Stripe', async () => {
    const order = await buy(await addTicket({ kind: 'FREE', priceMinor: 0 }), 1);

    await refund(order.id, { kind: 'FULL', includeFees: true }).expect(409);
    await post(`${orgPath()}/orders/${order.id}/cancel`).send({ returnToSale: true }).expect(204);
  });

  it('tells the story of an order, newest first, with who did each thing', async () => {
    const order = await buy(await addTicket(), 2);

    await refund(order.id, { kind: 'AMOUNT', amountMinor: 500 }, finance).expect(201);
    await http()
      .patch(`${orgPath()}/orders/${order.id}`)
      .set('Cookie', owner.cookie)
      .set('Origin', DASHBOARD_ORIGIN)
      .set('If-Match', '1')
      .send({
        firstName: 'Ada',
        lastName: 'Byron',
        email: 'ada.king@example.com',
        phone: '',
        addressLine1: '',
        addressLine2: '',
        city: '',
        postcode: '',
        country: '',
      })
      .expect(200);
    await post(`${orgPath()}/orders/${order.id}/resend-email`).expect(202);
    await http()
      .get(`${orgPath()}/orders/${order.id}/tickets.pdf`)
      .set('Cookie', owner.cookie)
      .expect(200);

    const { timeline } = await read(order.id);

    expect(timeline.map(({ type }) => type).reverse()).toEqual([
      'ORDER_PLACED',
      'TICKETS_ISSUED',
      'REFUND_REQUESTED',
      'REFUND_SUCCEEDED',
      'BUYER_CHANGED',
      'TICKETS_RESEND_REQUESTED',
      'TICKETS_DOWNLOADED',
    ]);
    expect(timeline.at(-1)).toMatchObject({
      actorName: 'Ada Byron',
      data: { totalMinor: String(order.totalMinor) },
    });
    expect(timeline.at(-2)?.data).toEqual({ count: '2' });
    expect(timeline.find(({ type }) => type === 'REFUND_REQUESTED')).toMatchObject({
      actorName: expect.not.stringMatching(/^Mela$/) as string,
      data: { amountMinor: '500', kind: 'AMOUNT', reason: 'REQUESTED_BY_CUSTOMER' },
    });
    expect(timeline.find(({ type }) => type === 'REFUND_SUCCEEDED')).toMatchObject({
      actorName: 'Mela',
      data: { amountMinor: '500', status: 'PARTIALLY_REFUNDED' },
    });

    const changed = timeline.find(({ type }) => type === 'BUYER_CHANGED');

    expect(changed?.data.fields).toContain('email');
    expect(JSON.stringify(timeline)).not.toContain('ada.king');
  });

  it('adds cancelling and a failed refund to the timeline', async () => {
    const cancelled = await buy(await addTicket(), 1);

    await post(`${orgPath()}/orders/${cancelled.id}/cancel`)
      .send({ returnToSale: true })
      .expect(204);

    expect((await read(cancelled.id)).timeline[0]).toMatchObject({
      type: 'ORDER_CANCELLED',
      data: { returnToSale: 'true' },
    });

    const failed = await buy(await addTicket(), 1);

    stripe.refusal = 'Insufficient funds in the account';
    await refund(failed.id, { kind: 'AMOUNT', amountMinor: 300 }).expect(201);
    stripe.refusal = null;

    expect((await read(failed.id)).timeline[0]).toMatchObject({
      type: 'REFUND_FAILED',
      data: { amountMinor: '300' },
    });
  });

  /**
   * The notices handler with real dependencies and a sender that records. Built by hand because
   * it lives in the worker's module, not the HTTP app's, and `worker-app.test.ts` is what proves
   * that module wires it.
   */
  const orderNotices = (sender: EmailSender) =>
    new OrderNoticesHandler(
      NO_REGISTRY,
      app.get(RefundsRepository, { strict: false }),
      app.get(OrdersRepository, { strict: false }),
      app.get(OrderTimeline, { strict: false }),
      app.get(TicketsRepository, { strict: false }),
      app.get(EventsService, { strict: false }),
      sender,
      prisma,
      app.get(TenantContext, { strict: false }),
      app.get(ClsService, { strict: false }),
      app.get(EnvService, { strict: false }),
      app.get(Clock, { strict: false }),
      app.get(LivePublisher, { strict: false }),
    );

  it('records each email to the buyer, with the address it went to, once', async () => {
    const { send, sender } = fakeEmails();
    const notices = orderNotices(sender);
    const order = await buy(await addTicket(), 1);
    const { id } = (await refund(order.id, { kind: 'AMOUNT', amountMinor: 200 }).expect(201))
      .body as { id: string };

    await notices.refunded({ refundId: id });
    await notices.refunded({ refundId: id });

    const cancelled = await buy(await addTicket(), 1);

    await post(`${orgPath()}/orders/${cancelled.id}/cancel`)
      .send({ returnToSale: false })
      .expect(204);
    await notices.cancelled({ orderId: cancelled.id });
    await notices.cancelled({ orderId: cancelled.id });

    expect(send).toHaveBeenCalledTimes(2);
    expect(
      (await read(order.id)).timeline.filter(({ type }) => type === 'REFUND_EMAILED'),
    ).toMatchObject([{ actorName: 'Mela', data: { to: buyer.email, amountMinor: '200' } }]);
    expect(
      (await read(cancelled.id)).timeline.filter(({ type }) => type === 'CANCELLATION_EMAILED'),
    ).toMatchObject([{ data: { to: buyer.email } }]);
  });

  it('tells someone sent a refunded ticket, without the amount, and nobody else', async () => {
    const { send, sender } = fakeEmails();
    const notices = orderNotices(sender);
    const order = await buy(await addTicket(), 2);
    const [first, second] = (await read(order.id)).tickets;

    // Both were sent to people the buyer named, and only the first is refunded.
    for (const [ticket, holder] of [
      [first, 'rosalind@example.com'],
      [second, 'alan@example.com'],
    ] as const) {
      await prisma.issuedTicket.update({
        where: { id: ticket?.id },
        data: {
          attendeeName: 'Rosalind Franklin',
          attendeeEmail: holder,
          attendeeEmailSentAt: new Date(),
        },
      });
    }

    const { id } = (
      await refund(order.id, { kind: 'ITEMS', ticketIds: [first?.id], includeFees: false }).expect(
        201,
      )
    ).body as { id: string };

    await notices.refunded({ refundId: id });

    const emails = send.mock.calls.map(([email]) => email);

    expect(emails.map(({ to }) => to)).toEqual([buyer.email, 'rosalind@example.com']);
    expect(emails[1]?.subject).toMatch(/^Your ticket for .+ no longer works$/);
    expect(emails[1]?.text).not.toContain('£');
  });

  it('lets finance refund, not event managers, and nobody outside the organisation', async () => {
    const order = await buy(await addTicket(), 1);

    await refund(order.id, { kind: 'AMOUNT', amountMinor: 100 }, manager).expect(403);
    await post(`${orgPath()}/orders/${order.id}/cancel`, manager)
      .send({ returnToSale: true })
      .expect(403);
    await refund(order.id, { kind: 'AMOUNT', amountMinor: 100 }, finance).expect(201);

    await post(`/v1/organizations/${strangerOrganizationId}/orders/${order.id}/refunds`, stranger)
      .send({ clientKey: randomUUID(), reason: 'OTHER', kind: 'AMOUNT', amountMinor: 100 })
      .expect(404);
    await post(`/v1/organizations/${strangerOrganizationId}/orders/${order.id}/cancel`, stranger)
      .send({ returnToSale: false })
      .expect(404);
    await post(
      `/v1/organizations/${strangerOrganizationId}/orders/${order.id}/resend-email`,
      stranger,
    ).expect(404);
    await http()
      .get(`/v1/organizations/${strangerOrganizationId}/orders/${order.id}/tickets.pdf`)
      .set('Cookie', stranger.cookie)
      .expect(404);
  });

  describe('looking after a buyer', () => {
    const patch = (id: string, version: number, change: object, account = owner) =>
      http()
        .patch(`${orgPath()}/orders/${id}`)
        .set('Cookie', account.cookie)
        .set('Origin', DASHBOARD_ORIGIN)
        .set('If-Match', String(version))
        .send({
          firstName: 'Ada',
          lastName: 'King',
          email: 'ada.king@example.com',
          phone: '',
          addressLine1: '',
          addressLine2: '',
          city: '',
          postcode: '',
          country: '',
          ...change,
        });

    it('edits details, records which fields changed, and refuses a stale save', async () => {
      const order = await buy(await addTicket(), 1);
      const body: unknown = (await patch(order.id, 1, {}).expect(200)).body;

      expect(body).toMatchObject({
        version: 2,
        buyerName: 'Ada King',
        email: 'ada.king@example.com',
      });
      await patch(order.id, 1, {}).expect(412);
      await patch(order.id, 2, { email: 'nonsense' }).expect(422);
      await patch(order.id, 2, { country: 'GB', postcode: 'NOPE' }).expect(422);

      const entry = await prisma.auditLog.findFirstOrThrow({
        where: { targetId: order.id, action: 'ORDER_BUYER_CHANGED' },
      });

      expect(entry.after).toMatchObject({ fields: expect.stringContaining('email') as string });
      expect(JSON.stringify(entry.after)).not.toContain('ada.king');
    });

    it('lets an organiser name a ticket holder and send them the ticket', async () => {
      const order = await buy(await addTicket(), 2);
      const { version, tickets } = await read(order.id);
      const [ticket, other] = tickets;
      const path = `${orgPath()}/orders/${order.id}/tickets/${ticket?.id ?? ''}`;
      const edit = (ifMatch: number, body: object, account = owner) =>
        http()
          .patch(path)
          .set('Cookie', account.cookie)
          .set('Origin', DASHBOARD_ORIGIN)
          .set('If-Match', String(ifMatch))
          .send(body);

      await post(`${path}/send`).expect(409);
      await edit(version, { name: 'Grace Hopper', email: 'nonsense' }).expect(422);
      await edit(version, { name: 'Grace Hopper', email: 'grace@example.com' }).expect(204);
      await edit(version, { name: 'Too Late', email: '' }).expect(412);
      await post(`${path}/send`).expect(202);

      const after = await read(order.id);

      expect(after.tickets[0]).toMatchObject({
        holderName: 'Grace Hopper',
        attendeeEmail: 'grace@example.com',
      });
      expect(after.tickets[1]?.holderName).toBe(other?.holderName);
      expect(after.timeline.slice(0, 2)).toMatchObject([
        { type: 'ATTENDEE_EMAIL_REQUESTED', data: { ticket: ticket?.manualCode } },
        { type: 'ATTENDEE_CHANGED', data: { fields: 'name, email' } },
      ]);
      expect(JSON.stringify(after.timeline)).not.toContain('grace@example.com');
      await expect(
        prisma.auditLog.count({
          where: { targetId: order.id, action: 'ORDER_ATTENDEE_EMAIL_SENT' },
        }),
      ).resolves.toBe(1);

      const list = await http()
        .get(`${orgPath()}/events/${event.id}/attendees?q=hopper`)
        .set('Cookie', owner.cookie)
        .expect(200);

      expect(list.body).toMatchObject({
        items: [{ holderName: 'Grace Hopper', buyerName: 'Ada Byron', email: 'grace@example.com' }],
      });
    });

    it('keeps other organisations and voided tickets out', async () => {
      const order = await buy(await addTicket(), 1);
      const { version, tickets } = await read(order.id);
      const ticketId = tickets[0]?.id ?? '';

      await http()
        .patch(`/v1/organizations/${strangerOrganizationId}/orders/${order.id}/tickets/${ticketId}`)
        .set('Cookie', stranger.cookie)
        .set('Origin', DASHBOARD_ORIGIN)
        .set('If-Match', String(version))
        .send({ name: 'Mallory', email: 'mallory@example.com' })
        .expect(404);
      await post(
        `/v1/organizations/${strangerOrganizationId}/orders/${order.id}/tickets/${ticketId}/send`,
        stranger,
      ).expect(404);

      await post(`${orgPath()}/orders/${order.id}/cancel`)
        .send({ returnToSale: false })
        .expect(204);
      await post(`${orgPath()}/orders/${order.id}/tickets/${ticketId}/send`).expect(409);
    });

    it('queues a resend, for an order that still has tickets', async () => {
      const order = await buy(await addTicket(), 1);

      await post(`${orgPath()}/orders/${order.id}/resend-email`).expect(202);
      await expect(
        prisma.outboxEvent.count({
          where: {
            topic: 'order.email_requested',
            payload: { path: ['orderId'], equals: order.id },
          },
        }),
      ).resolves.toBe(1);

      await post(`${orgPath()}/orders/${order.id}/cancel`)
        .send({ returnToSale: false })
        .expect(204);
      await post(`${orgPath()}/orders/${order.id}/resend-email`).expect(409);
    });

    it('gives a PDF to organisers, records it, and stops once no ticket works', async () => {
      const order = await buy(await addTicket(), 1);
      const pdf = () =>
        http()
          .get(`${orgPath()}/orders/${order.id}/tickets.pdf`)
          .set('Cookie', manager.cookie)
          .buffer(true);

      expect(((await pdf().expect(200)).body as Buffer).subarray(0, 5).toString()).toBe('%PDF-');
      await expect(
        prisma.auditLog.count({
          where: { targetId: order.id, action: 'ORDER_TICKETS_DOWNLOADED' },
        }),
      ).resolves.toBe(1);

      await refund(order.id, { kind: 'FULL', includeFees: true }).expect(201);
      await pdf().expect(404);
    });
  });

  describe('at the door', () => {
    let door: Account;

    const path = (id = event.id) => `${orgPath()}/events/${id}/checkin`;
    const scan = (body: object, account = door, eventId = event.id) =>
      post(`${path(eventId)}/scans`, account).send(body);
    const credentialOf = async (orderId: string, position = 0) => {
      const ticket = await prisma.issuedTicket.findFirstOrThrow({
        where: { orderId, position },
      });

      return signTicket(app.get(EnvService, { strict: false }).get('TICKET_SIGNING_SECRET'), {
        eventId: ticket.eventId,
        ticketId: ticket.id,
        keyId: ticket.keyId,
      });
    };

    beforeAll(async () => {
      door = await createAccount(app);
      await addMember(app, organizationId, door, 'door_staff');
      await http()
        .put(`${orgPath()}/events/${event.id}/staff/${door.id}`)
        .set('Cookie', owner.cookie)
        .set('Origin', DASHBOARD_ORIGIN)
        .send({ gateIds: [] })
        .expect(200);
    });

    it('lets a ticket in once, and says when and who the second time', async () => {
      const order = await buy(await addTicket(), 1);
      const credential = await credentialOf(order.id);

      const first = await scan({ credential }).expect(200);

      expect(first.body).toMatchObject({
        outcome: 'ADMITTED',
        ticket: { holderName: 'Ada Byron', ticketName: 'Weekend Pass' },
      });

      const second = await scan({ credential }).expect(200);

      expect(second.body).toMatchObject({
        outcome: 'ALREADY_ADMITTED',
        firstAdmission: { byName: 'Test Organiser' },
      });
      expect((await read(order.id)).timeline[0]).toMatchObject({
        type: 'TICKET_ADMITTED',
        data: { method: 'QR' },
      });
    });

    it('lets one of many racing devices in', async () => {
      const order = await buy(await addTicket(), 1);
      const credential = await credentialOf(order.id);

      const results = await Promise.all(Array.from({ length: 10 }, () => scan({ credential })));
      const outcomes = results.map(({ body }) => (body as { outcome: string }).outcome);

      expect(outcomes.filter((outcome) => outcome === 'ADMITTED')).toHaveLength(1);
      await expect(
        prisma.scan.count({ where: { result: 'ADMITTED', ticket: { orderId: order.id } } }),
      ).resolves.toBe(1);
    });

    it('turns away forged, void and other-event tickets', async () => {
      const order = await buy(await addTicket(), 2);
      const credential = await credentialOf(order.id);
      const forged = `${credential.slice(0, -4)}AAAA`;

      expect((await scan({ credential: forged }).expect(200)).body).toMatchObject({
        outcome: 'NOT_VALID',
        ticket: null,
      });
      expect((await scan({ credential: 'hello' }).expect(200)).body).toMatchObject({
        outcome: 'NOT_VALID',
      });

      const other = (
        await post(`${orgPath()}/events`)
          .send({ ...details, name: 'Another Night' })
          .expect(201)
      ).body as { id: string };

      await http()
        .put(`${orgPath()}/events/${other.id}/staff/${door.id}`)
        .set('Cookie', owner.cookie)
        .set('Origin', DASHBOARD_ORIGIN)
        .send({ gateIds: [] })
        .expect(200);

      expect((await scan({ credential }, door, other.id).expect(200)).body).toMatchObject({
        outcome: 'WRONG_EVENT',
        otherEventName: details.name,
      });

      await post(`${orgPath()}/orders/${order.id}/cancel`)
        .send({ returnToSale: false })
        .expect(204);

      expect((await scan({ credential }).expect(200)).body).toMatchObject({ outcome: 'VOID' });
    });

    it('finds people with no contact details or money, and lets them in by hand', async () => {
      const order = await buy(await addTicket(), 1);
      const { tickets } = await read(order.id);
      const manualCode = tickets[0]?.manualCode ?? '';
      const found = await http()
        .get(`${path()}/search`)
        .query({ q: manualCode.toLowerCase() })
        .set('Cookie', door.cookie)
        .expect(200);

      expect(found.body).toMatchObject({
        items: [{ holderName: 'Ada Byron', manualCode, status: 'VALID', admission: null }],
      });
      expect(JSON.stringify(found.body)).not.toContain(buyer.email);
      expect(JSON.stringify(found.body)).not.toContain(buyer.phone);
      expect(JSON.stringify(found.body)).not.toContain('Minor');

      await http().get(`${path()}/search`).query({ q: 'a' }).set('Cookie', door.cookie).expect(422);

      const ticketId = tickets[0]?.id ?? '';

      expect((await scan({ ticketId }).expect(200)).body).toMatchObject({ outcome: 'ADMITTED' });

      const stats = await http().get(`${path()}/stats`).set('Cookie', door.cookie).expect(200);

      expect((stats.body as { admitted: number }).admitted).toBeGreaterThan(0);
    });

    it('undoes a mistaken entry, so the ticket can come in again', async () => {
      const order = await buy(await addTicket(), 1);
      const credential = await credentialOf(order.id);
      const { tickets } = await read(order.id);
      const undo = () => post(`${path()}/tickets/${tickets[0]?.id ?? ''}/undo`, door);

      await scan({ credential }).expect(200);
      await undo().expect(204);
      await undo().expect(204);

      expect((await scan({ credential }).expect(200)).body).toMatchObject({ outcome: 'ADMITTED' });

      const types = (await read(order.id)).timeline.map(({ type }) => type);

      expect(types.filter((type) => type === 'TICKET_ADMISSION_UNDONE')).toHaveLength(1);
    });

    it('needs an override to refund or cancel a used ticket, and not for an amount', async () => {
      const order = await buy(await addTicket(), 2);

      await scan({ credential: await credentialOf(order.id) }).expect(200);

      await refund(order.id, { kind: 'FULL', includeFees: true }).expect(409);
      await post(`${orgPath()}/orders/${order.id}/cancel`)
        .send({ returnToSale: false })
        .expect(409);
      await refund(order.id, { kind: 'AMOUNT', amountMinor: 100 }).expect(201);
      await refund(order.id, { kind: 'FULL', includeFees: true, overrideScanned: true }).expect(
        201,
      );
    });

    it('is for the people at the door, and nobody outside the organisation', async () => {
      const order = await buy(await addTicket(), 1);
      const credential = await credentialOf(order.id);

      await scan({ credential }, finance).expect(403);
      await http().get(`${path()}/stats`).set('Cookie', finance.cookie).expect(403);
      await post(
        `/v1/organizations/${strangerOrganizationId}/events/${event.id}/checkin/scans`,
        stranger,
      )
        .send({ credential })
        .expect(404);
      await expect(prisma.scan.count({ where: { ticket: { orderId: order.id } } })).resolves.toBe(
        0,
      );
    });
  });

  describe('refunding a whole cancelled event', () => {
    let bulkEvent: { id: string; slug: string };
    let bulkCategory: string;

    const runPath = () => `${orgPath()}/events/${bulkEvent.id}/refund-run`;
    const view = async () =>
      refundRunSchema.parse(
        (await http().get(runPath()).set('Cookie', owner.cookie).expect(200)).body,
      );
    const advance = () => app.get(RefundRunsService, { strict: false }).advance();

    async function setUpEvent() {
      const created = await post(`${orgPath()}/events`)
        .send({ ...details, name: `Bulk ${randomUUID().slice(0, 6)}` })
        .expect(201);

      bulkEvent = created.body as typeof bulkEvent;

      const category = await post(`${orgPath()}/events/${bulkEvent.id}/ticket-categories`)
        .send({ name: 'General', description: '' })
        .expect(201);

      bulkCategory = (category.body as { id: string }).id;
      event = bulkEvent;
      categoryId = bulkCategory;

      const paid = await addTicket();
      const free = await addTicket({ kind: 'FREE', priceMinor: 0 });
      const { version } = await prisma.event.findUniqueOrThrow({ where: { id: bulkEvent.id } });

      await post(`${orgPath()}/events/${bulkEvent.id}/publish`)
        .set('If-Match', String(version))
        .expect(200);

      return { paid, free };
    }

    async function cancelEvent() {
      const { version } = await prisma.event.findUniqueOrThrow({ where: { id: bulkEvent.id } });

      await post(`${orgPath()}/events/${bulkEvent.id}/cancel`)
        .set('If-Match', String(version))
        .expect(200);
    }

    it('only runs on a cancelled event, and only for those who can refund', async () => {
      await setUpEvent();
      await post(runPath()).expect(409);
      await cancelEvent();
      await post(runPath(), manager).expect(403);
      await http()
        .get(`/v1/organizations/${strangerOrganizationId}/events/${bulkEvent.id}/refund-run`)
        .set('Cookie', stranger.cookie)
        .expect(404);
    });

    it('refunds every paid order, cancels free ones, and finishes', async () => {
      const { paid, free } = await setUpEvent();
      const first = await buy(paid, 2);
      const second = await buy(paid, 1);
      const third = await buy(free, 1);

      await refund(second.id, { kind: 'AMOUNT', amountMinor: 500 }).expect(201);
      await cancelEvent();
      stripe.refundRequests = [];

      await expect(view()).resolves.toMatchObject({
        status: 'NOT_STARTED',
        remainingOrders: 3,
        remaining: { amountMinor: first.totalMinor + second.totalMinor - 500 },
      });

      await post(runPath(), finance).expect(202);
      await post(runPath()).expect(202);
      await advance();
      await advance();

      expect(
        stripe.refundRequests
          .map(({ amountMinor }) => amountMinor)
          .sort((first, second) => first - second),
      ).toEqual(
        [first.totalMinor, second.totalMinor - 500].sort((first, second) => first - second),
      );
      await expect(read(first.id)).resolves.toMatchObject({ status: 'REFUNDED' });
      await expect(read(second.id)).resolves.toMatchObject({ status: 'REFUNDED' });
      await expect(
        prisma.refund.findFirst({ where: { orderId: first.id } }),
      ).resolves.toMatchObject({
        reason: 'EVENT_CANCELLED',
        includeFees: true,
        returnToSale: false,
      });
      await expect(read(third.id)).resolves.toMatchObject({ status: 'CANCELLED' });
      await expect(view()).resolves.toMatchObject({
        status: 'FINISHED',
        remainingOrders: 0,
        refundedOrders: 2,
        failures: [],
      });
      await expect(
        prisma.auditLog.count({
          where: { targetId: bulkEvent.id, action: 'REFUND_RUN_STARTED' },
        }),
      ).resolves.toBe(1);
    });

    it('finishes on an event with guests, and leaves the guests to the guest list', async () => {
      const { paid } = await setUpEvent();
      const order = await buy(paid, 1);

      await post(`${orgPath()}/events/${bulkEvent.id}/guests`)
        .send({
          firstName: 'Nina',
          lastName: 'Simone',
          email: '',
          note: '',
          ticketTypeId: paid.id,
          quantity: 1,
          sendEmail: false,
        })
        .expect(201);
      await cancelEvent();
      await post(runPath()).expect(202);
      await advance();
      await advance();

      await expect(read(order.id)).resolves.toMatchObject({ status: 'REFUNDED' });
      await expect(view()).resolves.toMatchObject({
        status: 'FINISHED',
        remainingOrders: 0,
        failures: [],
      });
    });

    describe('telling the team what is owed', () => {
      const cancelled = () =>
        prisma.outboxEvent.findFirstOrThrow({
          where: { topic: 'event.cancelled', payload: { path: ['eventId'], equals: bulkEvent.id } },
        });
      const notices = () =>
        prisma.outboxEvent.findMany({
          where: {
            topic: 'team.notice',
            payload: { path: ['eventId'], equals: bulkEvent.id },
          },
        });
      const handler = () =>
        new RefundsOwedHandler(
          { on: vi.fn() } as unknown as DomainEventRegistry,
          app.get(RefundRunsRepository, { strict: false }),
          prisma,
        );
      const attention = async () =>
        attentionListSchema
          .parse(
            (await http().get(`${orgPath()}/attention`).set('Cookie', owner.cookie).expect(200))
              .body,
          )
          .items.filter(({ eventId }) => eventId === bulkEvent.id);

      it('stays once after the outbox has been emptied by retention (decision 566)', async () => {
        const { paid } = await setUpEvent();

        await buy(paid, 1);
        await cancelEvent();

        const { payload } = await cancelled();

        await handler().onCancelled(payload);
        expect(await notices()).toHaveLength(1);

        // Retention deletes published outbox rows after a week, and the handler once read them to
        // know it had already written. A late redelivery of `event.cancelled` must still do nothing.
        await prisma.outboxEvent.deleteMany({
          where: { topic: 'team.notice', payload: { path: ['eventId'], equals: bulkEvent.id } },
        });
        await handler().onCancelled(payload);

        expect(await notices()).toHaveLength(0);
      });

      it('emails the people who can refund, once, with what is owed', async () => {
        const { paid, free } = await setUpEvent();
        const first = await buy(paid, 2);
        const second = await buy(paid, 1);

        await buy(free, 1);
        await cancelEvent();

        const { payload } = await cancelled();

        await handler().onCancelled(payload);
        await handler().onCancelled(payload);

        const sent = await notices();

        expect(sent).toHaveLength(1);
        expect(sent[0]?.payload).toMatchObject({
          kind: 'REFUNDS_OWED',
          organizationId,
          eventId: bulkEvent.id,
          eventSlug: bulkEvent.slug,
          orders: 2,
          amountMinor: first.totalMinor + second.totalMinor,
        });
      });

      it('keeps an event manager’s bell working when the event that owes is not theirs', async () => {
        const { paid } = await setUpEvent();

        await buy(paid, 1);
        await cancelEvent();

        // The owner made this event, so the manager is assigned to none of it.
        const reply = await http()
          .get(`${orgPath()}/attention`)
          .set('Cookie', manager.cookie)
          .expect(200);
        const theirs = attentionListSchema
          .parse(reply.body)
          .items.filter(({ eventId }) => eventId === bulkEvent.id);

        expect(theirs).toEqual([]);
        await expect(attention()).resolves.toMatchObject([{ kind: 'REFUNDS_OWED' }]);
      });

      it('says nothing when only free tickets were sold', async () => {
        const { free } = await setUpEvent();

        await buy(free, 1);
        await cancelEvent();
        await handler().onCancelled((await cancelled()).payload);

        expect(await notices()).toHaveLength(0);
      });

      it('stays in the bell until everyone has their money back', async () => {
        const { paid } = await setUpEvent();
        const order = await buy(paid, 1);

        expect(await attention()).toEqual([]);

        await cancelEvent();

        expect(await attention()).toEqual([
          expect.objectContaining({
            kind: 'REFUNDS_OWED',
            eventSlug: bulkEvent.slug,
            orders: 1,
            amount: { amountMinor: order.totalMinor, currency: 'GBP' },
          }),
        ]);

        await post(runPath()).expect(202);
        await advance();

        expect(await attention()).toEqual([]);
      });
    });

    it('reports what failed, retries only that, and carries on past it', async () => {
      const { paid } = await setUpEvent();
      const first = await buy(paid, 1);
      const second = await buy(paid, 1);

      await cancelEvent();
      await post(runPath()).expect(202);
      stripe.refusal = 'Insufficient funds';
      await advance();

      const failed = await view();

      expect(failed.status).toBe('FINISHED');
      expect(failed.failures.map(({ code }) => code).sort()).toEqual(
        [first.code, second.code].sort(),
      );
      expect(failed.failures[0]?.reason).toBe('Insufficient funds');

      const report = await http()
        .get(`${runPath()}/report`)
        .set('Cookie', owner.cookie)
        .expect(200);

      expect(report.text).toContain('Insufficient funds');

      stripe.refusal = null;
      stripe.refundRequests = [];
      await post(`${runPath()}/retry`).expect(202);
      await post(`${runPath()}/retry`).expect(409);
      await advance();

      expect(stripe.refundRequests).toHaveLength(2);
      await expect(view()).resolves.toMatchObject({
        status: 'FINISHED',
        refundedOrders: 2,
        failures: [],
      });
    });

    it('waits for a refund that is still pending before finishing', async () => {
      const { paid } = await setUpEvent();
      const order = await buy(paid, 1);

      await cancelEvent();
      await post(runPath()).expect(202);
      stripe.refundStatus = 'pending';
      await advance();
      await expect(view()).resolves.toMatchObject({ status: 'RUNNING', inProgressOrders: 1 });
      await advance();
      expect(stripe.refundRequests).toHaveLength(1);

      const pending = await prisma.refund.findFirstOrThrow({ where: { orderId: order.id } });

      stripe.refundStatus = 'succeeded';
      await app.get(RefundSettlement, { strict: false }).fromProvider({
        provider: 'STRIPE',
        accountId: order.paymentAccountId,
        reference: `re_${pending.id}`,
      });
      await advance();
      await expect(view()).resolves.toMatchObject({ status: 'FINISHED', refundedOrders: 1 });
    });

    it('leaves orders Stripe never saw for a person, and says how many', async () => {
      const { paid } = await setUpEvent();
      const order = await buy(paid, 1);

      await prisma.order.update({
        where: { id: order.id },
        data: { paymentProvider: null, paymentReference: null },
      });
      await cancelEvent();
      await post(runPath()).expect(202);
      await advance();

      await expect(view()).resolves.toMatchObject({
        status: 'FINISHED',
        manualOrders: 1,
        remainingOrders: 0,
      });
    });
  });
});
