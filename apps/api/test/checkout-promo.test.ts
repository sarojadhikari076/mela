import { randomUUID } from 'node:crypto';

import {
  checkoutSchema,
  createdCheckoutSchema,
  type CheckoutView,
  type CreatedCheckout,
} from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { PrismaService } from '#core/database/prisma.service.js';

import { CheckoutCompletion } from '../src/modules/checkout/application/checkout-completion.service.js';
import { ExpiredCheckoutsHandler } from '../src/modules/checkout/application/expired-checkouts.handler.js';
import { PaymentReconciliation } from '../src/modules/checkout/application/payment-reconciliation.service.js';
import { CheckoutsRepository } from '../src/modules/checkout/infrastructure/checkouts.repository.js';
import { HoldsService } from '../src/modules/inventory/index.js';
import {
  PromoRedemptionsRepository,
  PromoRedemptionsService,
} from '../src/modules/promotions/index.js';

import {
  connectPayouts,
  createAccount,
  createOrganization,
  DASHBOARD_ORIGIN,
  type Account,
} from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';
import { FakeStripe } from './support/fake-stripe.js';
import { NO_REGISTRY } from './support/handlers.js';
import {
  buyerPayload,
  eventPayload,
  ticketTypePayload,
  type TicketTypePayload,
} from './support/payloads.js';

const details = eventPayload({ name: 'Promo Festival', refundPolicy: 'UP_TO_7_DAYS' });
const buyer = buyerPayload();

type Ticket = { id: string };

type HeldCheckout = { token: string };

describe('promo codes at checkout', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let stripe: FakeStripe;
  let owner: Account;
  let organizationId: string;
  let categoryId: string;
  let event: { id: string; slug: string };
  let ticket: Ticket;

  const http = () => request(app.getHttpServer());
  const as = (path: string) =>
    http().post(path).set('Cookie', owner.cookie).set('Origin', DASHBOARD_ORIGIN);
  const orgPath = () => `/v1/organizations/${organizationId}`;
  const withToken = (call: request.Test, { token }: HeldCheckout) =>
    call.set('x-checkout-token', token);

  async function addTicket(change: Partial<TicketTypePayload> = {}): Promise<Ticket> {
    const body: unknown = (
      await as(`${orgPath()}/events/${event.id}/ticket-types`)
        .send(ticketTypePayload(categoryId, { ownCapacity: 1000, ...change }))
        .expect(201)
    ).body;

    return body as Ticket;
  }

  async function addCode(code: string, change: object = {}) {
    const body: unknown = (
      await as(`${orgPath()}/events/${event.id}/promo-codes`)
        .send({
          code,
          discountType: 'PERCENT',
          value: 1000,
          currency: 'GBP',
          ticketTypeIds: [],
          startsAt: null,
          endsAt: null,
          maxUses: null,
          maxPerCustomer: null,
          isActive: true,
          ...change,
        })
        .expect(201)
    ).body;

    return body as { id: string };
  }

  async function start(item = ticket, quantity = 2): Promise<CreatedCheckout> {
    const created = await http()
      .post('/v1/checkouts')
      .send({
        eventSlug: event.slug,
        clientKey: randomUUID(),
        deviceKey: randomUUID(),
        lines: [{ ticketTypeId: item.id, quantity, choiceIds: [] }],
      })
      .expect(201);

    return createdCheckoutSchema.parse(created.body);
  }

  const saveDetails = (checkout: CreatedCheckout, email = buyer.email) =>
    withToken(http().patch(`/v1/checkouts/${checkout.id}`), checkout).send({ ...buyer, email });

  const apply = (checkout: CreatedCheckout, code: string) =>
    withToken(http().post(`/v1/checkouts/${checkout.id}/promo-code`), checkout).send({ code });

  const removeCode = (checkout: CreatedCheckout) =>
    withToken(http().delete(`/v1/checkouts/${checkout.id}/promo-code`), checkout);

  const startPayment = (checkout: CreatedCheckout) =>
    withToken(http().post(`/v1/checkouts/${checkout.id}/payment`), checkout);

  async function applied(checkout: CreatedCheckout, code: string): Promise<CheckoutView> {
    const body: unknown = (await apply(checkout, code).expect(200)).body;

    return checkoutSchema.parse(body);
  }

  const usesOf = async (id: string) =>
    (await prisma.promoCode.findUniqueOrThrow({ where: { id } })).used;

  const checkoutRow = (checkout: CreatedCheckout) =>
    prisma.checkout.findUniqueOrThrow({ where: { id: checkout.id } });

  /** The payment the checkout points at now, which a change of price replaces. */
  async function paymentOf(checkout: CreatedCheckout) {
    const { paymentReference } = await checkoutRow(checkout);

    return paymentReference === null
      ? undefined
      : { id: paymentReference, ...stripe.payments.get(paymentReference) };
  }

  const redemptionOf = (checkoutId: string) =>
    prisma.promoRedemption.findFirstOrThrow({ where: { checkoutId } });

  const unique = (stem: string) => `${stem}${randomUUID().slice(0, 6).toUpperCase()}`;

  beforeAll(async () => {
    stripe = new FakeStripe();
    stripe.state = { chargesEnabled: true, payoutsEnabled: true, detailsDue: false };
    app = await createHttpApp(stripe);
    prisma = app.get(PrismaService);
    owner = await createAccount(app);
    ({ id: organizationId } = await createOrganization(app, owner));
    await connectPayouts(app, organizationId);

    const created = await as(`${orgPath()}/events`).send(details).expect(201);

    event = created.body as typeof event;

    const category = await as(`${orgPath()}/events/${event.id}/ticket-categories`)
      .send({ name: 'General admission', description: '' })
      .expect(201);

    categoryId = (category.body as { id: string }).id;
    ticket = await addTicket();

    const { version } = await prisma.event.findUniqueOrThrow({ where: { id: event.id } });
    const published = await as(`${orgPath()}/events/${event.id}/publish`)
      .set('If-Match', String(version))
      .expect(200);

    event = published.body as typeof event;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  afterAll(async () => {
    await app.close();
  });

  it('comes off each ticket, with the fee worked out on what is left', async () => {
    const code = unique('TEN');

    await addCode(code);

    const view = await applied(await start(), code.toLowerCase());

    expect(view).toMatchObject({
      promoCode: code,
      discount: { amountMinor: 400 },
      // Two £18 tickets, each with a 62p fee.
      bookingFee: { amountMinor: 124 },
      total: { amountMinor: 3724 },
      lines: [{ total: { amountMinor: 4000 } }],
    });
  });

  it('takes a fixed amount off each ticket, and never below free', async () => {
    const code = unique('FIVER');

    await addCode(code, { discountType: 'FIXED', value: 500 });

    const view = await applied(await start(), code);

    expect(view.discount.amountMinor).toBe(1000);

    const everything = unique('ALL');

    await addCode(everything, { discountType: 'FIXED', value: 5000 });
    expect((await applied(await start(), everything)).total.amountMinor).toBe(0);
  });

  it.each([
    ['a code that does not exist', () => 'NOPE-NOPE'],
    ['nonsense', () => '!!'],
  ])('gives the same answer for %s', async (_name, code) => {
    const { body } = (await apply(await start(), code()).expect(422)) as {
      body: { code: string };
    };

    expect(body.code).toBe('PROMO_CODE_NOT_VALID');
  });

  it('refuses a paused, ended or unstarted code the same way', async () => {
    const checkout = await start();

    for (const change of [
      { isActive: false },
      { endsAt: '2020-01-01T00:00:00.000Z', startsAt: null },
      { startsAt: '2090-01-01T00:00:00.000Z' },
    ]) {
      const code = unique('NOT');

      await addCode(code, change);
      await apply(checkout, code).expect(422);
    }
  });

  it("refuses a code for tickets that aren't in this basket", async () => {
    const other = await addTicket({ name: 'Other' });
    const code = unique('OTHER');

    await addCode(code, { ticketTypeIds: [other.id] });
    await apply(await start(), code).expect(422);
  });

  it('only discounts the tickets a code is for', async () => {
    const other = await addTicket({ name: 'Other' });
    const code = unique('PART');

    await addCode(code, { ticketTypeIds: [other.id] });

    const created = await http()
      .post('/v1/checkouts')
      .send({
        eventSlug: event.slug,
        clientKey: randomUUID(),
        deviceKey: randomUUID(),
        lines: [
          { ticketTypeId: ticket.id, quantity: 1, choiceIds: [] },
          { ticketTypeId: other.id, quantity: 1, choiceIds: [] },
        ],
      })
      .expect(201);

    const view = await applied(createdCheckoutSchema.parse(created.body), code);

    expect(view.discount.amountMinor).toBe(200);
  });

  it("refuses a code that can't save anything, on a free ticket", async () => {
    const free = await addTicket({ kind: 'FREE', priceMinor: 0, name: 'Free' });
    const code = unique('FREE');

    await addCode(code);
    await apply(await start(free), code).expect(422);
  });

  it('needs the checkout token', async () => {
    const checkout = await start();

    await http().post(`/v1/checkouts/${checkout.id}/promo-code`).send({ code: 'ANY' }).expect(404);
  });

  it('counts one use, however often it is applied', async () => {
    const code = unique('ONCE');
    const { id } = await addCode(code);
    const checkout = await start();

    await applied(checkout, code);
    await applied(checkout, code);

    expect(await usesOf(id)).toBe(1);
  });

  it('gives a use back when a code is removed or replaced', async () => {
    const first = unique('FIRST');
    const second = unique('SECOND');
    const { id: firstId } = await addCode(first);
    const { id: secondId } = await addCode(second, { value: 2000 });
    const checkout = await start();

    await applied(checkout, first);
    expect((await applied(checkout, second)).discount.amountMinor).toBe(800);
    expect(await usesOf(firstId)).toBe(0);
    expect(await usesOf(secondId)).toBe(1);

    const body: unknown = (await removeCode(checkout).expect(200)).body;

    expect(checkoutSchema.parse(body)).toMatchObject({
      promoCode: null,
      discount: { amountMinor: 0 },
      total: { amountMinor: 4130 },
    });
    expect(await usesOf(secondId)).toBe(0);
  });

  it('gives a use back when a buyer abandons the checkout', async () => {
    const code = unique('BYE');
    const { id } = await addCode(code);
    const checkout = await start();

    await applied(checkout, code);
    await withToken(http().delete(`/v1/checkouts/${checkout.id}`), checkout).expect(204);

    expect(await usesOf(id)).toBe(0);
  });

  it('never lets more buyers through than a code has uses', async () => {
    const code = unique('LIMIT');
    const { id } = await addCode(code, { maxUses: 3 });
    const checkouts = await Promise.all(Array.from({ length: 12 }, () => start()));
    const results = await Promise.all(checkouts.map((checkout) => apply(checkout, code)));

    expect(results.filter(({ status }) => status === 200)).toHaveLength(3);
    expect(results.filter(({ status }) => status === 422)).toHaveLength(9);
    expect(await usesOf(id)).toBe(3);
  });

  describe('per customer', () => {
    it('counts a buyer whose email is already known', async () => {
      const code = unique('MINE');

      await addCode(code, { maxPerCustomer: 1 });

      const first = await start();
      const second = await start();

      await saveDetails(first).expect(200);
      await saveDetails(second).expect(200);
      await applied(first, code);
      await apply(second, code).expect(422);
    });

    it('checks again when the email arrives after the code', async () => {
      const code = unique('LATER');
      const { id } = await addCode(code, { maxPerCustomer: 1 });
      const first = await start();
      const second = await start();

      await applied(first, code);
      await applied(second, code);
      await saveDetails(first, 'shared@example.com').expect(200);

      const refused = (await saveDetails(second, 'shared@example.com').expect(422)) as {
        body: { code: string };
      };

      expect(refused.body.code).toBe('PROMO_CODE_NOT_VALID');

      const body: unknown = (
        await withToken(http().get(`/v1/checkouts/${second.id}`), second).expect(200)
      ).body;

      // Their details are kept, and the discount is gone, so they can carry on without it.
      expect(checkoutSchema.parse(body)).toMatchObject({
        email: 'shared@example.com',
        promoCode: null,
        total: { amountMinor: 4130 },
      });
      expect(await usesOf(id)).toBe(1);
    });

    it("doesn't treat buyers with no email yet as one person", async () => {
      const code = unique('ANON');

      await addCode(code, { maxPerCustomer: 1 });
      await applied(await start(), code);
      await applied(await start(), code);
    });
  });

  describe('with payment', () => {
    it('charges the discounted total, and takes our fee on that', async () => {
      const code = unique('PAY');

      await addCode(code);

      const checkout = await start();

      await saveDetails(checkout).expect(200);
      await applied(checkout, code);
      await startPayment(checkout).expect(200);

      expect(await paymentOf(checkout)).toMatchObject({
        amountMinor: 3724,
        platformFeeMinor: 124,
      });
    });

    it('replaces a payment already made for the old price', async () => {
      const code = unique('SWAP');

      await addCode(code);

      const checkout = await start();

      await saveDetails(checkout).expect(200);
      await startPayment(checkout).expect(200);

      const first = await paymentOf(checkout);

      await applied(checkout, code);

      expect(stripe.payments.get(first?.id ?? '')?.status).toBe('canceled');

      await startPayment(checkout).expect(200);

      expect(await paymentOf(checkout)).toMatchObject({ amountMinor: 3724 });
    });

    it('refuses to change the price once a payment is going through', async () => {
      const code = unique('LATE');
      const { id } = await addCode(code);
      const checkout = await start();

      await saveDetails(checkout).expect(200);
      await startPayment(checkout).expect(200);
      stripe.pay((await paymentOf(checkout))?.id ?? '');

      const { body } = (await apply(checkout, code).expect(409)) as { body: { code: string } };

      expect(body.code).toBe('PAYMENT_IN_PROGRESS');
      expect(await usesOf(id)).toBe(0);
    });

    it('turns a paid checkout into an order that keeps the discount', async () => {
      const code = unique('KEEP');
      const { id } = await addCode(code);
      const checkout = await start();

      await saveDetails(checkout).expect(200);
      await applied(checkout, code);
      await startPayment(checkout).expect(200);

      const { id: paymentIntentId = '', accountId = '' } = (await paymentOf(checkout)) ?? {};

      stripe.pay(paymentIntentId);
      await app
        .get(CheckoutCompletion)
        .fromPayment({ provider: 'STRIPE', reference: paymentIntentId, accountId });

      const order = await prisma.order.findUniqueOrThrow({
        where: { checkoutId: checkout.id },
        include: { items: true },
      });

      expect(order).toMatchObject({
        promoCode: code,
        subtotalMinor: 4000,
        discountMinor: 400,
        totalMinor: 3724,
        platformFeeMinor: 124,
      });
      expect(order.items[0]?.discountMinor).toBe(400);
      expect((await redemptionOf(checkout.id)).status).toBe('CONFIRMED');
      expect(await usesOf(id)).toBe(1);
    });

    it('finishes an order made free, with no payment at all', async () => {
      const code = unique('GIFT');

      await addCode(code, { value: 10_000 });

      const checkout = await start();

      await saveDetails(checkout).expect(200);
      await applied(checkout, code);

      const { body } = (await startPayment(checkout).expect(200)) as {
        body: { orderCode: string | null; confirmation: unknown };
      };

      expect(body.confirmation).toBeNull();
      expect(body.orderCode).not.toBeNull();
      expect((await redemptionOf(checkout.id)).status).toBe('CONFIRMED');
    });
  });

  describe('with a payment left open', () => {
    const HOUR_MS = 3_600_000;

    /** A single-use code applied, and a payment started for the discounted price. */
    async function paying(code: string): Promise<CreatedCheckout> {
      const checkout = await start();

      await saveDetails(checkout).expect(200);
      await applied(checkout, code);
      await startPayment(checkout).expect(200);

      return checkout;
    }

    /** The hold runs out, and the worker hears of it, as `HOLD_EXPIRED_TOPIC` would tell it. */
    async function lapse(checkout: CreatedCheckout) {
      await prisma.hold.updateMany({
        where: { checkoutId: checkout.id },
        data: { expiresAt: new Date(Date.now() - 1) },
      });
      await app.get(HoldsService, { strict: false }).expireDue();
      await new ExpiredCheckoutsHandler(
        NO_REGISTRY,
        app.get(CheckoutsRepository, { strict: false }),
        app.get(PromoRedemptionsRepository, { strict: false }),
      ).handle({ checkoutId: checkout.id });
    }

    const cancel = (checkout: CreatedCheckout) =>
      withToken(http().delete(`/v1/checkouts/${checkout.id}`), checkout);

    it('cancels the payment with the checkout, so it can never finish the order', async () => {
      const code = unique('ONCE');
      const { id } = await addCode(code, { maxUses: 1 });
      const checkout = await paying(code);
      const payment = await paymentOf(checkout);

      await cancel(checkout).expect(204);

      expect(stripe.payments.get(payment?.id ?? '')?.status).toBe('canceled');
      expect(await checkoutRow(checkout)).toMatchObject({
        status: 'CANCELLED',
        paymentReference: null,
      });
      expect(await usesOf(id)).toBe(0);
    });

    it('refuses to cancel once the money is moving, and keeps the code for that order', async () => {
      const code = unique('MOVING');
      const { id } = await addCode(code, { maxUses: 1 });
      const checkout = await paying(code);
      const { id: paymentIntentId = '', accountId = '' } = (await paymentOf(checkout)) ?? {};

      stripe.pay(paymentIntentId);

      const { body } = (await cancel(checkout).expect(409)) as { body: { code: string } };

      expect(body.code).toBe('PAYMENT_IN_PROGRESS');
      expect(await usesOf(id)).toBe(1);
      // A second buyer can't take the use the paying one still holds.
      await apply(await start(), code).expect(422);

      await app
        .get(CheckoutCompletion)
        .fromPayment({ provider: 'STRIPE', reference: paymentIntentId, accountId });

      expect(
        await prisma.order.findUniqueOrThrow({ where: { checkoutId: checkout.id } }),
      ).toMatchObject({ promoCode: code, discountMinor: 400 });
      expect(await usesOf(id)).toBe(1);
    });

    it('keeps the use of a checkout that lapsed while its payment could finish it', async () => {
      const code = unique('LAPSED');
      const { id } = await addCode(code, { maxUses: 1 });
      const checkout = await paying(code);

      await lapse(checkout);

      expect((await checkoutRow(checkout)).status).toBe('EXPIRED');
      expect((await redemptionOf(checkout.id)).status).toBe('HELD');
      expect(await usesOf(id)).toBe(1);
      await apply(await start(), code).expect(422);

      // An hour on, reconciliation closes the payment nobody finished, and the use goes back.
      await prisma.checkout.update({
        where: { id: checkout.id },
        data: { paymentStartedAt: new Date(Date.now() - 2 * HOUR_MS) },
      });
      await app.get(PaymentReconciliation, { strict: false }).reconcile(organizationId);

      expect(await checkoutRow(checkout)).toMatchObject({ paymentReference: null });
      expect((await redemptionOf(checkout.id)).status).toBe('RELEASED');
      expect(await usesOf(id)).toBe(0);
    });

    it('gives the use back when a late payment is refunded instead of becoming an order', async () => {
      const code = unique('REFUNDED');
      const { id } = await addCode(code, { maxUses: 1 });
      const checkout = await paying(code);
      const { id: paymentIntentId = '', accountId = '' } = (await paymentOf(checkout)) ?? {};

      await lapse(checkout);
      // Paid for a different amount, which can never become an order, so it is sent back.
      stripe.pay(paymentIntentId, { amountMinor: 1 });

      expect(
        await app
          .get(CheckoutCompletion)
          .fromPayment({ provider: 'STRIPE', reference: paymentIntentId, accountId }),
      ).toBe('refunded');
      expect((await redemptionOf(checkout.id)).status).toBe('RELEASED');
      expect(await usesOf(id)).toBe(0);
    });
  });

  describe('with payment in another tab', () => {
    it('lets a payment started in another tab win over a code applied at the same moment', async () => {
      const code = unique('RACE');
      const { id } = await addCode(code);
      const checkout = await start();

      await saveDetails(checkout).expect(200);

      const promos = app.get(PromoRedemptionsService, { strict: false });
      const take = promos.apply.bind(promos);

      // The other tab starts paying after this one read the checkout and before it saved the code.
      vi.spyOn(promos, 'apply').mockImplementationOnce(async (input) => {
        await startPayment(checkout).expect(200);

        return take(input);
      });

      const { body } = (await apply(checkout, code).expect(409)) as { body: { code: string } };

      expect(body.code).toBe('PAYMENT_IN_PROGRESS');
      expect(await usesOf(id)).toBe(0);
      expect(await checkoutRow(checkout)).toMatchObject({ promoCodeId: null });
      // The payment that started stands, for the price the checkout still has.
      expect(await paymentOf(checkout)).toMatchObject({
        amountMinor: 4130,
        status: 'requires_payment_method',
      });
    });

    it('cancels a payment priced before a code applied in another tab', async () => {
      const code = unique('MOVE');

      await addCode(code);

      const checkout = await start();

      await saveDetails(checkout).expect(200);

      const create = stripe.createPayment.bind(stripe);

      // The other tab applies the code while this one is asking Stripe for the old price.
      vi.spyOn(stripe, 'createPayment').mockImplementationOnce(async (payment) => {
        await applied(checkout, code);

        return create(payment);
      });

      const { body } = (await startPayment(checkout).expect(409)) as { body: { code: string } };

      expect(body.code).toBe('CHECKOUT_CHANGED');
      expect(await paymentOf(checkout)).toBeUndefined();
      expect(
        [...stripe.payments.values()].filter(({ checkoutId }) => checkoutId === checkout.id),
      ).toEqual([expect.objectContaining({ amountMinor: 4130, status: 'canceled' })]);

      await startPayment(checkout).expect(200);

      expect(await paymentOf(checkout)).toMatchObject({ amountMinor: 3724 });
    });
  });
});
