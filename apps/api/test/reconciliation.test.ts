import { randomUUID } from 'node:crypto';

import { createdCheckoutSchema, type CreatedCheckout } from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { SYSTEM_ACTOR } from '#core/audit/audit-log.js';
import { PrismaService } from '#core/database/prisma.service.js';
import { Clock } from '#core/time/clock.js';

import { PaymentReconciliation } from '../src/modules/checkout/application/payment-reconciliation.service.js';
import { AccountReconciliation } from '../src/modules/payments/application/account-reconciliation.service.js';

import {
  createAccount,
  createOrganization,
  DASHBOARD_ORIGIN,
  type Account,
} from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';
import { assertOwnDatabase, useOwnDatabase } from './support/database.js';
import { FakeStripe } from './support/fake-stripe.js';
import { buyerPayload, eventPayload, ticketTypePayload } from './support/payloads.js';

const details = eventPayload({
  name: 'Harbour Lights',
  description: 'A night on the quay.',
  venueName: 'The Quay',
  venueAddress: '2 Harbour Walk',
  refundPolicy: 'UP_TO_7_DAYS',
  startsAt: '2030-08-02T18:00:00.000Z',
  endsAt: '2030-08-02T23:00:00.000Z',
});
const buyer = buyerPayload({
  firstName: 'Mary',
  lastName: 'Anning',
  email: 'mary@example.com',
  phone: '07700 900456',
  addressLine1: '3 Broad Street',
  city: 'Lyme Regis',
  postcode: 'DT7 3QD',
});
const STRIPE_ACCOUNT = `acct_${randomUUID()}`;
const MINUTE_MS = 60_000;

describe('reconciling with Stripe', () => {
  let app: INestApplication<App>;
  let dropDatabase: () => Promise<void>;
  let prisma: PrismaService;
  let stripe: FakeStripe;
  let owner: Account;
  let organizationId: string;
  let ticketId: string;
  let event: { id: string; slug: string };

  const http = () => request(app.getHttpServer());
  const as = (path: string) =>
    http().post(path).set('Cookie', owner.cookie).set('Origin', DASHBOARD_ORIGIN);
  const orgPath = () => `/v1/organizations/${organizationId}`;
  const withToken = (call: request.Test, token: string) => call.set('x-checkout-token', token);
  const intentOf = ({ id }: CreatedCheckout) => `pi_${id}`;
  const orderOf = ({ id }: CreatedCheckout) =>
    prisma.order.findUnique({ where: { checkoutId: id }, include: { items: true } });
  const checkoutOf = ({ id }: CreatedCheckout) =>
    prisma.checkout.findUniqueOrThrow({ where: { id } });

  /** A checkout whose payment has started, as a buyer leaves it before the webhook. */
  async function startedCheckout(): Promise<CreatedCheckout> {
    const created = await http()
      .post('/v1/checkouts')
      .send({
        eventSlug: event.slug,
        clientKey: randomUUID(),
        deviceKey: randomUUID(),
        lines: [{ ticketTypeId: ticketId, quantity: 2, choiceIds: [] }],
      })
      .expect(201);
    const started = createdCheckoutSchema.parse(created.body);

    await withToken(http().patch(`/v1/checkouts/${started.id}`), started.token)
      .send(buyer)
      .expect(200);
    await withToken(http().post(`/v1/checkouts/${started.id}/payment`), started.token).expect(200);

    return started;
  }

  function reconcileAt(minutesLater: number) {
    vi.spyOn(app.get(Clock), 'now').mockReturnValue(
      new Date(Date.now() + minutesLater * MINUTE_MS),
    );

    return app.get(PaymentReconciliation).reconcile(organizationId);
  }

  beforeAll(async () => {
    stripe = new FakeStripe();
    // This file drives a global sweep with a mocked clock, so it gets a database of its
    // own rather than expiring other files' live rows. See `support/database.ts`.
    dropDatabase = await useOwnDatabase('reconciliation');
    app = await createHttpApp(stripe);
    await assertOwnDatabase(app, 'reconciliation');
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

    event = (await as(`${orgPath()}/events`).send(details).expect(201)).body as typeof event;

    const category = await as(`${orgPath()}/events/${event.id}/ticket-categories`)
      .send({ name: 'General', description: '' })
      .expect(201);
    const ticket = await as(`${orgPath()}/events/${event.id}/ticket-types`)
      .send(
        ticketTypePayload((category.body as { id: string }).id, {
          name: 'Quayside',
          priceMinor: 1500,
        }),
      )
      .expect(201);

    ticketId = (ticket.body as { id: string }).id;

    const { version } = await prisma.event.findUniqueOrThrow({ where: { id: event.id } });

    await as(`${orgPath()}/events/${event.id}/publish`)
      .set('If-Match', String(version))
      .expect(200);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  afterAll(async () => {
    await app.close();
    await dropDatabase();
  });

  describe('payments', () => {
    // Doc 11, must-have test 3: stop between payment and order, then recover.
    it('finishes an order whose webhook never came', async () => {
      const started = await startedCheckout();

      stripe.pay(intentOf(started));

      await reconcileAt(6);

      const order = await orderOf(started);

      expect(order).toMatchObject({
        paymentReference: intentOf(started),
        totalMinor: stripe.payments.get(intentOf(started))?.amountMinor,
      });
      expect(order?.items).toMatchObject([{ quantity: 2 }]);
      expect(await checkoutOf(started)).toMatchObject({ status: 'COMPLETED' });
    });

    it('changes nothing when it runs again, or races the webhook', async () => {
      const started = await startedCheckout();

      stripe.pay(intentOf(started));
      await Promise.all([reconcileAt(6), reconcileAt(6)]);
      await reconcileAt(7);

      expect(await prisma.order.count({ where: { checkoutId: started.id } })).toBe(1);
    });

    it('leaves a payment that only just started to its webhook', async () => {
      const started = await startedCheckout();

      stripe.pay(intentOf(started));
      await reconcileAt(1);

      expect(await orderOf(started)).toBeNull();
    });

    it('leaves an unpaid checkout that is still open', async () => {
      const started = await startedCheckout();

      await reconcileAt(20);

      expect(await orderOf(started)).toBeNull();
      expect(stripe.payments.get(intentOf(started))?.status).toBe('requires_payment_method');
    });

    it('finishes a payment on a checkout whose hold lapsed, if the tickets are still there', async () => {
      const started = await startedCheckout();

      await prisma.checkout.update({ where: { id: started.id }, data: { status: 'EXPIRED' } });
      stripe.pay(intentOf(started));
      await reconcileAt(90);

      expect(await orderOf(started)).not.toBeNull();
      expect(stripe.refunds).not.toContain(intentOf(started));
    });

    it("stops an abandoned payment, so it can't be paid later", async () => {
      const started = await startedCheckout();

      await prisma.checkout.update({ where: { id: started.id }, data: { status: 'EXPIRED' } });

      await reconcileAt(30);

      expect(stripe.payments.get(intentOf(started))?.status).toBe('requires_payment_method');

      await reconcileAt(90);

      expect(stripe.payments.get(intentOf(started))?.status).toBe('canceled');
      expect(await checkoutOf(started)).toMatchObject({
        status: 'EXPIRED',
        paymentReference: null,
      });
    });

    it('takes the payment back at once when the buyer cancels, so it is never paid', async () => {
      const started = await startedCheckout();

      await withToken(http().delete(`/v1/checkouts/${started.id}`), started.token).expect(204);

      expect(stripe.payments.get(intentOf(started))?.status).toBe('canceled');
      expect(await checkoutOf(started)).toMatchObject({
        status: 'CANCELLED',
        paymentReference: null,
      });
    });

    it('finishes a paid checkout queued behind one the provider will not answer for', async () => {
      const broken = await startedCheckout();
      const paid = await startedCheckout();
      const retrieve = stripe.retrievePayment.bind(stripe);

      stripe.pay(intentOf(paid));
      vi.spyOn(stripe, 'retrievePayment').mockImplementation((accountId, id) =>
        id === intentOf(broken)
          ? Promise.reject(new Error('No such payment_intent'))
          : retrieve(accountId, id),
      );

      const result = await reconcileAt(6);

      expect(result.failed).toBeGreaterThanOrEqual(1);
      expect(await orderOf(paid)).not.toBeNull();
      expect((await checkoutOf(broken)).paymentCheckedAt).toBeInstanceOf(Date);
    });

    it('keeps checking a payment that is still moving', async () => {
      const started = await startedCheckout();

      await prisma.checkout.update({ where: { id: started.id }, data: { status: 'EXPIRED' } });
      stripe.setStatus(intentOf(started), 'processing');

      await reconcileAt(90);

      expect(await checkoutOf(started)).toMatchObject({ paymentReference: intentOf(started) });

      stripe.pay(intentOf(started));
      await reconcileAt(100);

      expect(await orderOf(started)).not.toBeNull();
    });
  });

  describe('accounts', () => {
    it('catches a change whose webhook never came, and records it as Mela', async () => {
      stripe.state = { chargesEnabled: false, payoutsEnabled: false, detailsDue: true };
      await app.get(AccountReconciliation).refresh(STRIPE_ACCOUNT);

      expect(
        await prisma.paymentAccount.findUniqueOrThrow({ where: { organizationId } }),
      ).toMatchObject({ chargesEnabled: false, payoutsEnabled: false, detailsDue: true });

      const entry = await prisma.auditLog.findFirst({
        where: { organizationId, action: 'PAYOUTS_STATUS_CHANGED' },
        orderBy: { createdAt: 'desc' },
      });

      expect(entry).toMatchObject({ actorId: SYSTEM_ACTOR.id, actorName: 'Mela' });

      stripe.state = { chargesEnabled: true, payoutsEnabled: true, detailsDue: false };
      await app.get(AccountReconciliation).refresh(STRIPE_ACCOUNT);
    });

    it('ignores an account nobody has', async () => {
      await expect(app.get(AccountReconciliation).refresh(`acct_${randomUUID()}`)).resolves.toBe(
        false,
      );
    });
  });
});
