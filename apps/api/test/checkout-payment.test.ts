import { randomUUID } from 'node:crypto';

import { createdCheckoutSchema, type CreatedCheckout } from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import { ClsService } from 'nestjs-cls';
import Stripe from 'stripe';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { EnvService } from '#core/config/env.service.js';
import { PrismaService } from '#core/database/prisma.service.js';
import { TenantContext } from '#core/tenancy/tenant-context.js';

import { CheckoutCompletion } from '../src/modules/checkout/application/checkout-completion.service.js';
import { LatePaymentEmailHandler } from '../src/modules/checkout/application/late-payment-email.handler.js';
import { PaymentReconciliation } from '../src/modules/checkout/application/payment-reconciliation.service.js';
import { LATE_PAYMENT_REFUNDED_TOPIC } from '../src/modules/checkout/domain/checkout-topics.js';
import { CheckoutsRepository } from '../src/modules/checkout/infrastructure/checkouts.repository.js';
import { EventsService } from '../src/modules/events/index.js';
import { HoldsService, InsufficientCapacityError } from '../src/modules/inventory/index.js';
import { StripeWebhookProcessor } from '../src/modules/payments/application/stripe-webhook.processor.js';

import {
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

const details = eventPayload({ refundPolicy: 'UP_TO_7_DAYS' });
const buyer = buyerPayload();
const STRIPE_ACCOUNT = `acct_${randomUUID()}`;

type Ticket = { id: string };

describe('paying for a checkout', () => {
  let app: INestApplication<App>;
  let dropDatabase: () => Promise<void>;
  let prisma: PrismaService;
  let stripe: FakeStripe;
  let owner: Account;
  let organizationId: string;
  let categoryId: string;
  let event: { id: string; slug: string };

  const http = () => request(app.getHttpServer());
  const as = (path: string) =>
    http().post(path).set('Cookie', owner.cookie).set('Origin', DASHBOARD_ORIGIN);
  const orgPath = () => `/v1/organizations/${organizationId}`;
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET ?? '';

  async function addTicket(change: Partial<TicketTypePayload> = {}): Promise<Ticket> {
    const body: unknown = (
      await as(`${orgPath()}/events/${event.id}/ticket-types`)
        .send(ticketTypePayload(categoryId, change))
        .expect(201)
    ).body;

    return body as Ticket;
  }

  async function checkout(ticket: Ticket, quantity = 2): Promise<CreatedCheckout> {
    const created = await http()
      .post('/v1/checkouts')
      .send({
        eventSlug: event.slug,
        clientKey: randomUUID(),
        deviceKey: randomUUID(),
        lines: [{ ticketTypeId: ticket.id, quantity, choiceIds: [] }],
      })
      .expect(201);
    const parsed = createdCheckoutSchema.parse(created.body);

    await withToken(http().patch(`/v1/checkouts/${parsed.id}`), parsed.token)
      .send(buyer)
      .expect(200);

    return parsed;
  }

  const withToken = (call: request.Test, token: string) => call.set('x-checkout-token', token);
  const startPayment = ({ id, token }: CreatedCheckout) =>
    withToken(http().post(`/v1/checkouts/${id}/payment`), token);
  const confirm = ({ id, token }: CreatedCheckout) =>
    withToken(http().post(`/v1/checkouts/${id}/payment/confirm`), token);
  const intentOf = ({ id }: CreatedCheckout) => `pi_${id}`;

  const stock = (ticket: Ticket) =>
    prisma.inventoryPool.findFirstOrThrow({
      where: { ticketTypes: { some: { ticketTypeId: ticket.id } } },
    });

  const orderOf = ({ id }: CreatedCheckout) =>
    prisma.order.findUnique({ where: { checkoutId: id }, include: { items: true } });

  function sendEvent(
    paymentIntentId: string,
    id = `evt_${randomUUID()}`,
    account = STRIPE_ACCOUNT,
  ) {
    const payload = JSON.stringify({
      id,
      object: 'event',
      type: 'payment_intent.succeeded',
      account,
      api_version: '2026-10-28.endive',
      created: 1,
      livemode: false,
      pending_webhooks: 1,
      request: null,
      data: { object: { id: paymentIntentId, object: 'payment_intent' } },
    });

    return {
      id,
      response: http()
        .post('/v1/webhooks/stripe')
        .set('content-type', 'application/json')
        .set(
          'stripe-signature',
          Stripe.webhooks.generateTestHeaderString({ payload, secret: webhookSecret }),
        )
        .send(payload),
    };
  }

  beforeAll(async () => {
    stripe = new FakeStripe();
    // This file drives the global hold sweep, so it gets a database of its own rather than
    // racing another file's sweep for the same rows. See `support/database.ts`.
    dropDatabase = await useOwnDatabase('checkout_payment');
    app = await createHttpApp(stripe);
    await assertOwnDatabase(app, 'checkout_payment');
    prisma = app.get(PrismaService);
    owner = await createAccount(app);
    ({ id: organizationId } = await createOrganization(app, owner));
    await prisma.paymentAccount.create({
      data: {
        organizationId,
        stripeAccountId: STRIPE_ACCOUNT,
        chargesEnabled: true,
        payoutsEnabled: true,
        detailsDue: false,
      },
    });

    const created = await as(`${orgPath()}/events`).send(details).expect(201);

    event = created.body as typeof event;

    const category = await as(`${orgPath()}/events/${event.id}/ticket-categories`)
      .send({ name: 'General', description: '' })
      .expect(201);

    categoryId = (category.body as { id: string }).id;
    await addTicket();

    const { version } = await prisma.event.findUniqueOrThrow({ where: { id: event.id } });

    await as(`${orgPath()}/events/${event.id}/publish`)
      .set('If-Match', String(version))
      .expect(200);
  });

  beforeEach(async () => {
    stripe.refunds = [];
    await prisma.paymentAccount.update({
      where: { organizationId },
      data: { chargesEnabled: true, payoutsEnabled: true },
    });
  });

  afterAll(async () => {
    await app.close();
    await dropDatabase();
  });

  describe('starting', () => {
    it('charges the connected account the server total, with our fee', async () => {
      const started = await checkout(await addTicket());
      const body: unknown = (await startPayment(started).expect(200)).body;

      expect(body).toEqual({
        orderCode: null,
        confirmation: {
          provider: 'STRIPE',
          publishableKey: 'pk_test_integration',
          accountId: STRIPE_ACCOUNT,
          clientSecret: `${intentOf(started)}_secret`,
        },
      });
      expect(stripe.payments.get(intentOf(started))).toMatchObject({
        accountId: STRIPE_ACCOUNT,
        amountMinor: 4130,
        platformFeeMinor: 130,
        currency: 'GBP',
      });
    });

    it('extends the hold once, however often payment is started', async () => {
      const started = await checkout(await addTicket());
      const before = new Date(started.expiresAt).getTime();

      await startPayment(started).expect(200);
      await startPayment(started).expect(200);

      const { expiresAt, paymentReference } = await prisma.checkout.findUniqueOrThrow({
        where: { id: started.id },
      });
      const [hold] = await prisma.hold.findMany({ where: { checkoutId: started.id } });

      expect(expiresAt.getTime() - before).toBe(10 * 60 * 1_000);
      expect(hold?.expiresAt).toEqual(expiresAt);
      expect(paymentReference).toBe(intentOf(started));
    });

    it('needs the details first', async () => {
      const ticket = await addTicket();
      const created = await http()
        .post('/v1/checkouts')
        .send({
          eventSlug: event.slug,
          clientKey: randomUUID(),
          deviceKey: randomUUID(),
          lines: [{ ticketTypeId: ticket.id, quantity: 1, choiceIds: [] }],
        })
        .expect(201);

      await startPayment(createdCheckoutSchema.parse(created.body)).expect(422);
    });

    it("refuses when the organiser's account stopped taking payments", async () => {
      const started = await checkout(await addTicket());

      await prisma.paymentAccount.update({
        where: { organizationId },
        data: { payoutsEnabled: false },
      });

      const body: unknown = (await startPayment(started).expect(409)).body;

      expect(body).toMatchObject({ code: 'PAYMENTS_UNAVAILABLE' });
      expect(stripe.payments.has(intentOf(started))).toBe(false);
    });

    it('refuses a paid checkout up front, before holding anything', async () => {
      const ticket = await addTicket();
      const before = await stock(ticket);

      await prisma.paymentAccount.update({
        where: { organizationId },
        data: { chargesEnabled: false },
      });

      const body: unknown = (
        await http()
          .post('/v1/checkouts')
          .send({
            eventSlug: event.slug,
            clientKey: randomUUID(),
            deviceKey: randomUUID(),
            lines: [{ ticketTypeId: ticket.id, quantity: 1, choiceIds: [] }],
          })
          .expect(409)
      ).body;

      expect(body).toMatchObject({ code: 'PAYMENTS_UNAVAILABLE' });
      expect((await stock(ticket)).held).toBe(before.held);
    });

    it('still lets free tickets through while payments are off', async () => {
      const free = await addTicket({ kind: 'FREE', priceMinor: 0 });

      await prisma.paymentAccount.update({
        where: { organizationId },
        data: { chargesEnabled: false },
      });

      await checkout(free, 1);
    });

    it('says nobody was charged when Stripe refuses the payment', async () => {
      const started = await checkout(await addTicket());
      const createPayment = vi
        .spyOn(stripe, 'createPayment')
        .mockRejectedValueOnce(new Error('No such account'));
      const body: unknown = (await startPayment(started).expect(409)).body;

      expect(body).toMatchObject({
        code: 'PAYMENTS_UNAVAILABLE',
        detail: expect.stringContaining("haven't been charged") as string,
      });
      expect(body).not.toMatchObject({ detail: expect.stringContaining('No such') as string });
      createPayment.mockRestore();
    });

    it('refuses a checkout whose time is up', async () => {
      const started = await checkout(await addTicket());

      await prisma.checkout.update({
        where: { id: started.id },
        data: { expiresAt: new Date(Date.now() - 1) },
      });
      await startPayment(started).expect(409);
    });

    it('takes no payment once the event has stopped selling', async () => {
      const paid = await checkout(await addTicket());
      const free = await checkout(await addTicket({ kind: 'FREE', priceMinor: 0 }));

      // Cancelled while both buyers were filling in their details.
      await prisma.event.update({ where: { id: event.id }, data: { status: 'CANCELLED' } });

      try {
        const refused = await startPayment(paid).expect(409);

        expect(refused.body).toMatchObject({ code: 'TICKETS_UNAVAILABLE' });
        await startPayment(free).expect(409);
        await expect(orderOf(free)).resolves.toBeNull();
        await expect(
          prisma.checkout.findUniqueOrThrow({ where: { id: paid.id } }),
        ).resolves.toMatchObject({ paymentReference: null, paymentStartedAt: null });
      } finally {
        await prisma.event.update({ where: { id: event.id }, data: { status: 'PUBLISHED' } });
      }
    });

    it('needs the token', async () => {
      const started = await checkout(await addTicket());

      await http().post(`/v1/checkouts/${started.id}/payment`).expect(404);
    });
  });

  describe('a free order', () => {
    it('finishes with no payment, and no Stripe', async () => {
      const ticket = await addTicket({ kind: 'FREE', priceMinor: 0 });
      const started = await checkout(ticket);
      const body: unknown = (await startPayment(started).expect(200)).body;

      expect((body as { orderCode: string }).orderCode).toMatch(/^ML-/);
      expect(stripe.payments.has(intentOf(started))).toBe(false);
      expect(await stock(ticket)).toMatchObject({ held: 0, sold: 2 });
      expect(await orderOf(started)).toMatchObject({ totalMinor: 0, paymentReference: null });
    });
  });

  describe('when Stripe says it paid', () => {
    async function paid(ticket: Ticket) {
      const started = await checkout(ticket);

      await startPayment(started).expect(200);
      stripe.pay(intentOf(started));

      return started;
    }

    it('turns holds into sales and writes a full order, with its event', async () => {
      const ticket = await addTicket();
      const started = await paid(ticket);
      const { id, response } = sendEvent(intentOf(started));

      await response.expect(204);
      await app.get(StripeWebhookProcessor, { strict: false }).process(id);
      await app.get(CheckoutCompletion, { strict: false }).fromPayment({
        provider: 'STRIPE',
        reference: intentOf(started),
        accountId: STRIPE_ACCOUNT,
      });

      expect(await stock(ticket)).toMatchObject({ held: 0, sold: 2 });

      const order = await orderOf(started);

      expect(order).toMatchObject({
        email: 'ada@example.com',
        subtotalMinor: 4000,
        buyerFeeMinor: 130,
        totalMinor: 4130,
        platformFeeMinor: 130,
        feeMode: 'PASS_ON',
        status: 'PAID',
        paymentAccountId: STRIPE_ACCOUNT,
        items: [{ nameSnapshot: 'Weekend Pass', quantity: 2, unitPriceMinor: 2000 }],
      });
      expect(
        await prisma.outboxEvent.count({
          where: { topic: 'order.paid', payload: { path: ['orderId'], equals: order?.id ?? '' } },
        }),
      ).toBe(1);
    });

    it("stores the organisation's VAT rate on the order, and keeps it when the rate changes", async () => {
      // 20%, as a VAT-registered organiser would have it in Settings.
      await prisma.organization.update({
        where: { id: organizationId },
        data: { vatNumber: 'GB123456789', vatRateBp: 2000 },
      });

      const ticket = await addTicket();
      const started = await paid(ticket);

      await app.get(CheckoutCompletion, { strict: false }).fromPayment({
        provider: 'STRIPE',
        reference: intentOf(started),
        accountId: STRIPE_ACCOUNT,
      });

      const order = await orderOf(started);

      // The portion inside the £40 of tickets, which includes VAT: 4000 * 2000 / 12000. The
      // £1.30 booking fee is left out, because it is Mela's supply and not the
      // organiser's. What VAT that fee itself carries is doc 16's open question.
      expect(order).toMatchObject({
        vatRateBp: 2000,
        vatMinor: 667,
        totalMinor: 4130,
        items: [{ vatRateBp: 2000 }],
      });

      // Deregistering afterwards must not rewrite what a buyer was charged.
      await prisma.organization.update({
        where: { id: organizationId },
        data: { vatNumber: null, vatRateBp: 0 },
      });

      expect(await orderOf(started)).toMatchObject({ vatRateBp: 2000, vatMinor: 667 });
    });

    it('queues the payment from a verified webhook', async () => {
      const started = await paid(await addTicket());
      const { id, response } = sendEvent(intentOf(started));

      await response.expect(204);
      await app.get(StripeWebhookProcessor, { strict: false }).process(id);

      expect(
        await prisma.outboxEvent.count({
          where: {
            topic: 'payment.succeeded',
            payload: { path: ['paymentIntentId'], equals: intentOf(started) },
          },
        }),
      ).toBe(1);
    });

    it('never makes a second order, whatever repeats or races', async () => {
      const ticket = await addTicket();
      const started = await paid(ticket);

      await Promise.all(Array.from({ length: 8 }, () => confirm(started).expect(200)));
      await confirm(started).expect(200);

      expect(await prisma.order.count({ where: { checkoutId: started.id } })).toBe(1);
      expect(await stock(ticket)).toMatchObject({ held: 0, sold: 2 });
    });

    it('lets the confirmation page finish a missed webhook', async () => {
      const started = await paid(await addTicket());
      const body: unknown = (await confirm(started).expect(200)).body;

      expect(body).toMatchObject({ status: 'COMPLETED' });
      expect((body as { orderCode: string }).orderCode).toMatch(/^ML-/);
    });

    it('records who took the payment, its id there, and the account it landed in', async () => {
      const started = await paid(await addTicket());

      await confirm(started).expect(200);

      expect(await orderOf(started)).toMatchObject({
        paymentProvider: 'STRIPE',
        paymentReference: intentOf(started),
        paymentAccountId: STRIPE_ACCOUNT,
      });
    });

    /**
     * Decision 434: the checkout keeps the account its payment was made on. Asking the
     * organisation's account at the time instead would ask the new one, and record it on the order.
     */
    it('asks the account a payment was made on, even after the organiser reconnects', async () => {
      const started = await paid(await addTicket());

      await prisma.paymentAccount.update({
        where: { organizationId },
        data: { stripeAccountId: 'acct_reconnected' },
      });

      try {
        await confirm(started).expect(200);
      } finally {
        await prisma.paymentAccount.update({
          where: { organizationId },
          data: { stripeAccountId: STRIPE_ACCOUNT },
        });
      }

      expect(await orderOf(started)).toMatchObject({ paymentAccountId: STRIPE_ACCOUNT });
    });

    it('takes no order while the payment has not gone through', async () => {
      const started = await checkout(await addTicket());

      await startPayment(started).expect(200);

      const body: unknown = (await confirm(started).expect(200)).body;

      expect(body).toMatchObject({ status: 'OPEN', orderCode: null });
    });

    it('ignores a payment from another connected account', async () => {
      const started = await paid(await addTicket());

      await app.get(CheckoutCompletion, { strict: false }).fromPayment({
        provider: 'STRIPE',
        reference: intentOf(started),
        accountId: 'acct_someone_else',
      });

      expect(await orderOf(started)).toBeNull();
    });

    const noticeOf = ({ id }: CreatedCheckout) =>
      prisma.outboxEvent.findMany({
        where: {
          topic: LATE_PAYMENT_REFUNDED_TOPIC,
          payload: { path: ['checkoutId'], equals: id },
        },
      });

    it('gives back a payment for the wrong amount, writes no order, and frees the tickets', async () => {
      const ticket = await addTicket();
      const started = await checkout(ticket);

      await startPayment(started).expect(200);
      stripe.pay(intentOf(started), { amountMinor: 1 });

      const body: unknown = (await confirm(started).expect(200)).body;

      expect(body).toMatchObject({ status: 'REFUNDED', orderCode: null });
      expect(stripe.refunds).toEqual([intentOf(started)]);
      expect(await orderOf(started)).toBeNull();
      expect(await stock(ticket)).toMatchObject({ held: 0, sold: 0 });

      // The buyer is told what they paid, not what the basket said.
      const notices = await noticeOf(started);

      expect(notices.map(({ payload }) => payload)).toEqual([
        { checkoutId: started.id, amountMinor: 1, reason: 'NOT_ISSUED', byHand: false },
      ]);
    });

    it('writes no order for a payment Stripe has already given back', async () => {
      const ticket = await addTicket();
      const started = await paid(ticket);

      // As a crash between refunding and recording it leaves things: the money is back with the
      // buyer, and the checkout still looks unfinished.
      await stripe.refundPayment(STRIPE_ACCOUNT, intentOf(started));

      const body: unknown = (await confirm(started).expect(200)).body;

      expect(body).toMatchObject({ status: 'REFUNDED', orderCode: null });
      expect(stripe.refunds).toEqual([intentOf(started)]);
      expect(await orderOf(started)).toBeNull();
      expect(await stock(ticket)).toMatchObject({ held: 0, sold: 0 });
      expect(await noticeOf(started)).toHaveLength(1);
    });

    it("ignores a payment that says it's for another checkout", async () => {
      const started = await checkout(await addTicket());

      await startPayment(started).expect(200);
      stripe.pay(intentOf(started), { checkoutId: randomUUID() });
      await confirm(started).expect(200);

      expect(await orderOf(started)).toBeNull();
    });

    it('takes the tickets again if a hold lapsed and they are still there', async () => {
      const ticket = await addTicket();
      const started = await paid(ticket);

      await prisma.hold.updateMany({
        where: { checkoutId: started.id },
        data: { expiresAt: new Date(Date.now() - 1) },
      });
      await app.get(HoldsService, { strict: false }).expireDue();

      expect(await stock(ticket)).toMatchObject({ held: 0, sold: 0 });

      await confirm(started).expect(200);

      expect(await stock(ticket)).toMatchObject({ held: 0, sold: 2 });
      expect(stripe.refunds).toEqual([]);
      expect(await orderOf(started)).not.toBeNull();
    });

    it('refunds once if the tickets went to someone else, and never oversells', async () => {
      const ticket = await addTicket({ ownCapacity: 2 });
      const started = await paid(ticket);

      await prisma.hold.updateMany({
        where: { checkoutId: started.id },
        data: { expiresAt: new Date(Date.now() - 1) },
      });
      await app.get(HoldsService, { strict: false }).expireDue();

      const rival = await checkout(ticket);

      await startPayment(rival).expect(200);
      stripe.pay(intentOf(rival));
      await confirm(rival).expect(200);

      const body: unknown = (await confirm(started).expect(200)).body;

      expect(body).toMatchObject({ status: 'REFUNDED', orderCode: null });
      await confirm(started).expect(200);

      expect(stripe.refunds).toEqual([intentOf(started)]);
      expect(await orderOf(started)).toBeNull();
      expect(await stock(ticket)).toMatchObject({ held: 0, sold: 2, capacity: 2 });

      // Confirmed twice, and the buyer still hears once, with the amount and nothing to scan.
      const notices = await noticeOf(started);
      const { sent, sender } = fakeEmails();

      expect(notices).toHaveLength(1);
      expect(notices[0]?.payload).toMatchObject({ reason: 'SOLD_OUT', amountMinor: 4130 });

      await new LatePaymentEmailHandler(
        NO_REGISTRY,
        app.get(CheckoutsRepository, { strict: false }),
        app.get(EventsService, { strict: false }),
        sender,
        app.get(TenantContext, { strict: false }),
        app.get(ClsService, { strict: false }),
        app.get(EnvService),
      ).handle(notices[0]?.payload);

      expect(sent).toHaveLength(1);
      expect(sent[0]?.subject).toMatch(/^We’ve refunded your £41\.30 /);
      expect(sent[0]?.html).not.toContain('cid:');
    });

    // Decision 732: one call fails for capacity while a parallel one (the webhook, the confirm
    // poll or reconciliation) completes after a hold frees. The order stands; nothing goes back.
    it('never refunds an order a parallel call completed first', async () => {
      const ticket = await addTicket();
      const started = await paid(ticket);
      const completion = app.get(CheckoutCompletion, { strict: false });
      const complete = completion.complete.bind(completion);

      vi.spyOn(completion, 'complete').mockImplementationOnce(async (record, payment) => {
        await complete(record, payment);
        throw new InsufficientCapacityError();
      });

      await confirm(started).expect(200);

      expect(stripe.refunds).toEqual([]);
      expect(await orderOf(started)).not.toBeNull();
      expect(await noticeOf(started)).toHaveLength(0);
      expect(await prisma.checkout.findUniqueOrThrow({ where: { id: started.id } })).toMatchObject({
        status: 'COMPLETED',
      });
      expect(await stock(ticket)).toMatchObject({ held: 0, sold: 2 });
    });

    it('finishes a refund that a crash left claimed and unsent', async () => {
      const ticket = await addTicket();
      const started = await paid(ticket);

      // As a crash between claiming and refunding leaves it: claimed, and the money still kept.
      await prisma.checkout.update({
        where: { id: started.id },
        data: { status: 'REFUNDING', paymentStartedAt: new Date(Date.now() - 60 * 60_000) },
      });

      const body: unknown = (await confirm(started).expect(200)).body;

      expect(body).toMatchObject({ status: 'REFUNDED', orderCode: null });
      expect(stripe.refunds).toEqual([intentOf(started)]);
      expect(await orderOf(started)).toBeNull();
      expect(await stock(ticket)).toMatchObject({ held: 0, sold: 0 });
      expect(await noticeOf(started)).toHaveLength(1);
    });

    it('lets reconciliation find a refund a crash left claimed', async () => {
      const started = await paid(await addTicket());

      await prisma.checkout.update({
        where: { id: started.id },
        data: { status: 'REFUNDING', paymentStartedAt: new Date(Date.now() - 60 * 60_000) },
      });

      const result = await app
        .get(PaymentReconciliation, { strict: false })
        .reconcile(organizationId);

      expect(result).toMatchObject({ refunded: 1, completed: 0 });
      expect(stripe.refunds).toEqual([intentOf(started)]);
      expect(await prisma.checkout.findUniqueOrThrow({ where: { id: started.id } })).toMatchObject({
        status: 'REFUNDED',
      });
    });

    it('still emails a notice written before it carried an amount or a reason', async () => {
      const started = await paid(await addTicket());
      const { sent, sender } = fakeEmails();

      await new LatePaymentEmailHandler(
        NO_REGISTRY,
        app.get(CheckoutsRepository, { strict: false }),
        app.get(EventsService, { strict: false }),
        sender,
        app.get(TenantContext, { strict: false }),
        app.get(ClsService, { strict: false }),
        app.get(EnvService),
      ).handle({ checkoutId: started.id });

      expect(sent[0]?.subject).toMatch(/^We’ve refunded your £41\.30 /);
      expect(sent[0]?.text).toContain('someone else had bought the last');
    });
  });
});

describe('payment webhooks', () => {
  it('rejects a bad signature on a snapshot event', async () => {
    const app = await createHttpApp(new FakeStripe());
    const payload = JSON.stringify({
      id: 'evt_x',
      object: 'event',
      type: 'payment_intent.succeeded',
    });

    await request(app.getHttpServer())
      .post('/v1/webhooks/stripe')
      .set('content-type', 'application/json')
      .set('stripe-signature', 't=1,v1=nonsense')
      .send(payload)
      .expect(400);
    await app.close();
  });
});
