import { randomUUID } from 'node:crypto';

import type { INestApplication } from '@nestjs/common';
import type { CreatedCheckout } from '@ticketpulse/contracts';
import Stripe from 'stripe';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, expect, it } from 'vitest';

import { EnvService } from '#core/config/env.service.js';
import { PrismaService } from '#core/database/prisma.service.js';

import { StripeWebhookProcessor } from '../src/modules/payments/application/stripe-webhook.processor.js';

import { createAccount, createOrganization, DASHBOARD_ORIGIN } from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';
import { FakeStripe } from './support/fake-stripe.js';

/**
 * Doc 11's must-have test 2: **each event delivered twice and out of order.**
 *
 * The repeat half was already covered — `checkout-payment.test.ts` races eight confirmations and
 * asserts one order. The **order** half was the gap doc 18 named, and it is the half that
 * actually happens: Stripe makes no promise about delivery order, retries for days, and a
 * connected account's events can arrive while the one that created the order is still queued.
 *
 * The property under test is the same one in every case: **intake stores, the processor decides,
 * and the decision is made from the current state rather than from the event's contents.** An
 * event that arrives early changes nothing and is not lost; an event that arrives late cannot
 * undo what a newer one already did.
 *
 * It gets a database of its own, because it processes webhooks with ids it invents and asserts on
 * counts of the rows they produce.
 */
const STRIPE_ACCOUNT = 'acct_ordering_test';

type PostOptions = { id?: string; account?: string };

const buyer = {
  firstName: 'Ada',
  lastName: 'Byron',
  email: 'ada@example.com',
  phone: '07700 900123',
  addressLine1: '1 Clifton Road',
  addressLine2: '',
  city: 'Bristol',
  postcode: 'BS1 5TR',
  country: 'GB',
  ageConfirmed: false,
  answers: [],
  attendees: [],
};

const details = {
  name: 'Out of order',
  description: 'For webhook ordering.',
  venueName: 'Venue',
  venueAddress: 'Address',
  city: 'Bristol',
  timezone: 'Europe/London',
  startsAt: '2030-07-02T15:00:00.000Z',
  endsAt: '2030-07-04T22:00:00.000Z',
};

let app: INestApplication<App>;
let prisma: PrismaService;
let stripe: FakeStripe;
let webhookSecret: string;
let organizationId: string;
let ticketTypeId: string;
let eventSlug: string;

const http = () => request(app.getHttpServer());
const processor = () => app.get(StripeWebhookProcessor, { strict: false });

/**
 * One signed event, exactly as Stripe posts it. The id is ours, so repeats are deliberate.
 *
 * `account` is the connected account the event is *about*, and it is the envelope's field
 * rather than anything in `data`. Getting that wrong is easy and quiet: the first version of
 * the stranger test below put `acct_a_stranger` in `data.object.id` and left the envelope
 * naming this file's own account, so the processor dutifully disconnected it and the event read
 * as handled.
 */
function post(
  type: string,
  objectId: string,
  { id = `evt_${randomUUID()}`, account = STRIPE_ACCOUNT }: PostOptions = {},
) {
  const payload = JSON.stringify({
    id,
    object: 'event',
    type,
    account,
    api_version: '2026-10-28.endive',
    created: 1,
    livemode: false,
    pending_webhooks: 1,
    request: null,
    data: {
      object: { id: objectId, object: type.startsWith('refund') ? 'refund' : 'payment_intent' },
    },
  });

  return {
    id,
    send: () =>
      http()
        .post('/v1/webhooks/stripe')
        .set('content-type', 'application/json')
        .set(
          'stripe-signature',
          Stripe.webhooks.generateTestHeaderString({ payload, secret: webhookSecret }),
        )
        .send(payload),
  };
}

const withToken = (call: request.Test, token: string) => call.set('x-checkout-token', token);

/** A checkout taken to the point where Stripe says it is paid, with no webhook delivered. */
async function readyToPay() {
  const created = await http()
    .post('/v1/checkouts')
    .send({
      eventSlug,
      clientKey: randomUUID(),
      deviceKey: randomUUID(),
      lines: [{ ticketTypeId, quantity: 1, choiceIds: [] }],
    })
    .expect(201);
  const started = created.body as CreatedCheckout;

  await withToken(http().patch(`/v1/checkouts/${started.id}`), started.token)
    .send(buyer)
    .expect(200);
  await withToken(http().post(`/v1/checkouts/${started.id}/payment`), started.token).expect(200);

  const paymentIntentId = `pi_${started.id}`;

  stripe.pay(paymentIntentId);

  return { started, paymentIntentId };
}

const ordersFor = (checkoutId: string) => prisma.order.count({ where: { checkoutId } });
const queuedFor = (paymentIntentId: string) =>
  prisma.outboxEvent.count({
    where: {
      topic: 'payment.succeeded',
      payload: { path: ['paymentIntentId'], equals: paymentIntentId },
    },
  });

beforeAll(async () => {
  stripe = new FakeStripe();
  app = await createHttpApp(stripe);
  prisma = app.get(PrismaService);
  webhookSecret = app.get(EnvService).get('STRIPE_WEBHOOK_SECRET') ?? '';

  const owner = await createAccount(app);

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

  const as = (path: string) =>
    http().post(`/v1${path}`).set('Cookie', owner.cookie).set('Origin', DASHBOARD_ORIGIN);
  const created = await as(`/organizations/${organizationId}/events`).send(details).expect(201);
  const event = created.body as { id: string; slug: string };

  eventSlug = event.slug;

  const category = await as(`/organizations/${organizationId}/events/${event.id}/ticket-categories`)
    .send({ name: 'General', description: '' })
    .expect(201);
  const ticket = await as(`/organizations/${organizationId}/events/${event.id}/ticket-types`)
    .send({
      categoryId: (category.body as { id: string }).id,
      name: 'Weekend Pass',
      description: '',
      itemType: 'ADMISSION',
      saleMode: 'STANDALONE',
      visibility: 'PUBLIC',
      kind: 'PAID',
      priceMinor: 2000,
      currency: 'GBP',
      ownCapacity: 100,
      poolIds: [],
      salesStartsAt: null,
      salesEndsAt: null,
      validFrom: null,
      validUntil: null,
      releaseAfterId: null,
      minPerOrder: 1,
      maxPerOrder: 10,
      maxPerParent: null,
      minimumAge: null,
      parentIds: [],
      optionGroupIds: [],
      imageId: null,
    })
    .expect(201);

  ticketTypeId = (ticket.body as { id: string }).id;
  await prisma.event.update({ where: { id: event.id }, data: { status: 'PUBLISHED' } });
});

afterAll(async () => {
  await app.close();
});

it('takes one order when the same event is delivered twice', async () => {
  const { paymentIntentId } = await readyToPay();
  const event = post('payment_intent.succeeded', paymentIntentId);

  await event.send().expect(204);
  await event.send().expect(204);
  await processor().process(event.id);
  await processor().process(event.id);

  expect(await queuedFor(paymentIntentId)).toBe(1);
  expect(await prisma.webhookEvent.count({ where: { providerEventId: event.id } })).toBe(1);
});

it('takes one order when two different events say the same payment succeeded', async () => {
  const { started, paymentIntentId } = await readyToPay();
  const first = post('payment_intent.succeeded', paymentIntentId);
  const second = post('payment_intent.succeeded', paymentIntentId);

  await first.send().expect(204);
  await second.send().expect(204);
  // Deliberately the newer one first: Stripe makes no promise about order.
  await processor().process(second.id);
  await processor().process(first.id);

  expect(await queuedFor(paymentIntentId)).toBe(2);
  await expect(ordersFor(started.id)).resolves.toBeLessThanOrEqual(1);
});

it('is unmoved by a payment event that arrives after the buyer already finished', async () => {
  const { started, paymentIntentId } = await readyToPay();

  // The confirmation page gets there first, which is what happens whenever a buyer waits.
  await withToken(http().post(`/v1/checkouts/${started.id}/payment/confirm`), started.token).expect(
    200,
  );

  const late = post('payment_intent.succeeded', paymentIntentId);

  await late.send().expect(204);
  await processor().process(late.id);

  expect(await ordersFor(started.id)).toBe(1);
});

it('keeps a refund event that arrives before the refund exists, rather than losing it', async () => {
  const stripeRefundId = `re_${randomUUID()}`;
  const early = post('refund.updated', stripeRefundId);

  await early.send().expect(204);
  await processor().process(early.id);

  // Stored and published: the handler decides from Stripe's current state, so an event about a
  // refund this side has not written yet is not a reason to drop it.
  expect(
    await prisma.outboxEvent.count({
      where: {
        topic: 'refund.changed',
        payload: { path: ['stripeRefundId'], equals: stripeRefundId },
      },
    }),
  ).toBe(1);
});

it('refuses an event whose signature does not match, however it is ordered', async () => {
  const { paymentIntentId } = await readyToPay();
  const payload = JSON.stringify({ id: `evt_${randomUUID()}`, type: 'payment_intent.succeeded' });

  await http()
    .post('/v1/webhooks/stripe')
    .set('content-type', 'application/json')
    .set('stripe-signature', 't=1,v1=not-a-signature')
    .send(payload)
    .expect(400);

  expect(await queuedFor(paymentIntentId)).toBe(0);
});

it('ignores an event for an account this platform does not know', async () => {
  const stranger = post('v2.core.account.closed', 'acct_a_stranger', {
    account: 'acct_a_stranger',
  });

  await stranger.send().expect(204);
  await processor().process(stranger.id);

  const stored = await prisma.webhookEvent.findFirstOrThrow({
    where: { providerEventId: stranger.id },
  });

  expect(stored.status).toBe('IGNORED');
});
