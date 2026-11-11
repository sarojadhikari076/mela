import { randomUUID } from 'node:crypto';

import {
  checkoutPaymentSchema,
  createdCheckoutSchema,
  eventReadinessSchema,
  orderDetailSchema,
  problemSchema,
  type CreatedCheckout,
} from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { PrismaService } from '#core/database/prisma.service.js';
import { Clock } from '#core/time/clock.js';

import { PaymentReconciliation } from '../src/modules/checkout/application/payment-reconciliation.service.js';

import {
  createAccount,
  createOrganization,
  DASHBOARD_ORIGIN,
  type Account,
} from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';
import { FakeKhalti } from './support/fake-khalti.js';
import { buyerPayload, eventPayload, ticketTypePayload } from './support/payloads.js';

/** Rs 1,500 with Nepal's 5% passed on, in paisa. */
const TICKET_MINOR = 150_000;
const BUYER_PAYS_MINOR = 157_500;
const MINUTE_MS = 60_000;

/**
 * Decision 436: rupees are paid through Khalti. Mela collects, the buyer pays on Khalti's own page,
 * and a lookup is the only answer trusted. Khalti can't cancel a payment link, so a checkout never
 * has two open at once.
 */
let app: INestApplication<App>;
let prisma: PrismaService;
let khalti: FakeKhalti;
let owner: Account;
let organizationId: string;
let event: { id: string; slug: string };
let ticketId: string;

const http = () => request(app.getHttpServer());
const orgPath = (path = '') => `/v1/organizations/${organizationId}${path}`;
const asOwner = (method: 'get' | 'post', path: string) =>
  http()[method](orgPath(path)).set('Cookie', owner.cookie).set('Origin', DASHBOARD_ORIGIN);
const withToken = (call: request.Test, { token }: CreatedCheckout) =>
  call.set('x-checkout-token', token);
const startPayment = (checkout: CreatedCheckout) =>
  withToken(http().post(`/v1/checkouts/${checkout.id}/payment`), checkout);
const confirm = (checkout: CreatedCheckout) =>
  withToken(http().post(`/v1/checkouts/${checkout.id}/payment/confirm`), checkout);
const checkoutRow = ({ id }: CreatedCheckout) =>
  prisma.checkout.findUniqueOrThrow({ where: { id } });
const pidxOf = ({ id }: CreatedCheckout) => khalti.latestFor(id)?.[0] ?? '';

async function checkout(): Promise<CreatedCheckout> {
  const created = createdCheckoutSchema.parse(
    (
      await http()
        .post('/v1/checkouts')
        .send({
          eventSlug: event.slug,
          clientKey: randomUUID(),
          deviceKey: randomUUID(),
          lines: [{ ticketTypeId: ticketId, quantity: 1, choiceIds: [] }],
        })
        .expect(201)
    ).body,
  );

  await withToken(http().patch(`/v1/checkouts/${created.id}`), created)
    .send(buyerPayload())
    .expect(200);

  return created;
}

async function paid() {
  const started = await checkout();

  await startPayment(started).expect(200);
  khalti.pay(pidxOf(started));

  return started;
}

beforeAll(async () => {
  khalti = new FakeKhalti();
  app = await createHttpApp(undefined, undefined, khalti);
  prisma = app.get(PrismaService);
  owner = await createAccount(app);
  ({ id: organizationId } = await createOrganization(app, owner, 'NPR'));

  event = (
    await asOwner('post', '/events')
      .send(eventPayload({ refundPolicy: 'UP_TO_7_DAYS' }))
      .expect(201)
  ).body as typeof event;

  const category = await asOwner('post', `/events/${event.id}/ticket-categories`)
    .send({ name: 'Entry', description: '' })
    .expect(201);

  ticketId = (
    (
      await asOwner('post', `/events/${event.id}/ticket-types`)
        .send(
          ticketTypePayload((category.body as { id: string }).id, {
            priceMinor: TICKET_MINOR,
            currency: 'NPR',
          }),
        )
        .expect(201)
    ).body as { id: string }
  ).id;

  const { version } = await prisma.event.findUniqueOrThrow({ where: { id: event.id } });

  await asOwner('post', `/events/${event.id}/publish`).set('If-Match', String(version)).expect(200);
});

afterEach(() => {
  vi.restoreAllMocks();
});

afterAll(async () => {
  await app.close();
});

describe('Khalti: starting a rupee payment', () => {
  it('lets a paid rupee event go on sale once Khalti can take the money', async () => {
    const readiness = eventReadinessSchema.parse(
      (await asOwner('get', `/events/${event.id}/readiness`).expect(200)).body,
    );

    expect(readiness.checks).toContainEqual({ check: 'PAYOUTS', isRequired: true, isDone: true });
  });

  it("sends the buyer to Khalti for the server's total, with Mela as the payee", async () => {
    const started = await checkout();
    const body = checkoutPaymentSchema.parse((await startPayment(started).expect(200)).body);
    const [pidx, payment] = khalti.latestFor(started.id) ?? [];

    expect(body).toEqual({
      orderCode: null,
      confirmation: { provider: 'KHALTI', url: `https://test-pay.khalti.test/?pidx=${pidx ?? ''}` },
    });
    expect(payment).toMatchObject({ amountMinor: BUYER_PAYS_MINOR });
    expect(payment?.returnUrl).toMatch(new RegExp(`/e/${event.slug}/checkout/${started.id}$`));
    expect(await checkoutRow(started)).toMatchObject({
      paymentProvider: 'KHALTI',
      paymentReference: pidx,
      paymentAccountId: null,
    });
  });

  it('sends the buyer back to the same payment while Khalti can still take it', async () => {
    const started = await checkout();

    const first = checkoutPaymentSchema.parse((await startPayment(started).expect(200)).body);
    const again = checkoutPaymentSchema.parse((await startPayment(started).expect(200)).body);

    expect(again.confirmation).toEqual(first.confirmation);
    expect(
      [...khalti.payments.values()].filter(({ purchaseOrderId }) =>
        purchaseOrderId.startsWith(started.id),
      ),
    ).toHaveLength(1);
  });

  it('starts a new payment only once Khalti says the old one is over', async () => {
    const started = await checkout();

    await startPayment(started).expect(200);

    const first = pidxOf(started);

    khalti.setStatus(first, 'User canceled');
    await startPayment(started).expect(200);

    const second = pidxOf(started);

    expect(second).not.toBe(first);
    expect((await checkoutRow(started)).paymentReference).toBe(second);
  });
});

describe('Khalti: completing a payment', () => {
  it('writes the order once Khalti says it is complete, taken by Mela', async () => {
    const started = await paid();
    const body: unknown = (await confirm(started).expect(200)).body;

    expect(body).toMatchObject({ status: 'COMPLETED' });
    expect(
      await prisma.order.findUniqueOrThrow({ where: { checkoutId: started.id } }),
    ).toMatchObject({
      paymentProvider: 'KHALTI',
      paymentReference: pidxOf(started),
      paymentAccountId: null,
      totalMinor: BUYER_PAYS_MINOR,
      currency: 'NPR',
    });
  });

  it('writes no order while Khalti has not completed the payment', async () => {
    const started = await checkout();

    await startPayment(started).expect(200);
    khalti.setStatus(pidxOf(started), 'Pending');

    expect((await confirm(started).expect(200)).body).toMatchObject({ status: 'OPEN' });
  });

  it('gives a payment for the wrong amount back whole, and writes no order', async () => {
    const started = await checkout();

    await startPayment(started).expect(200);
    khalti.pay(pidxOf(started), BUYER_PAYS_MINOR - 100);

    expect((await confirm(started).expect(200)).body).toMatchObject({ status: 'REFUNDED' });
    expect(khalti.refunds).toContain(`txn_${pidxOf(started)}`);
    expect(await prisma.order.findUnique({ where: { checkoutId: started.id } })).toBeNull();
  });

  it('finds a payment whose buyer never came back, once Khalti has had time', async () => {
    const started = await paid();

    vi.spyOn(app.get(Clock), 'now').mockReturnValue(new Date(Date.now() + 6 * MINUTE_MS));
    await app.get(PaymentReconciliation).reconcile(organizationId);

    expect(await prisma.order.findUnique({ where: { checkoutId: started.id } })).not.toBeNull();
  });
});

describe("Khalti: an organiser's refund", () => {
  it("can't be refunded by an organiser yet, so it reads as not refundable", async () => {
    const started = await paid();

    await confirm(started).expect(200);

    const { id } = await prisma.order.findUniqueOrThrow({ where: { checkoutId: started.id } });
    const order = orderDetailSchema.parse((await asOwner('get', `/orders/${id}`).expect(200)).body);
    const refused = await asOwner('post', `/orders/${id}/refunds`)
      .send({
        clientKey: randomUUID(),
        reason: 'REQUESTED_BY_CUSTOMER',
        kind: 'FULL',
        includeFees: true,
      })
      .expect(409);

    expect(order.refundable.amountMinor).toBe(0);
    expect(order.payment).toEqual({ provider: 'KHALTI', reference: pidxOf(started) });
    expect(problemSchema.parse(refused.body).code).toBe('ORDER_NOT_REFUNDABLE');
  });
});
