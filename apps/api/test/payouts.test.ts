import { randomUUID } from 'node:crypto';
import { setTimeout } from 'node:timers/promises';

import type { INestApplication } from '@nestjs/common';
import Stripe from 'stripe';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { parseEnv } from '../src/core/config/env.js';
import { PrismaService } from '../src/core/database/prisma.service.js';
import { StripeWebhookProcessor } from '../src/modules/payments/application/stripe-webhook.processor.js';
import type { StripeAccountState } from '../src/modules/payments/domain/payout-status.js';
import {
  addMember,
  createAccount,
  createOrganization,
  DASHBOARD_ORIGIN,
  type Account,
} from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';
import { FakeStripe } from './support/fake-stripe.js';

const WEBHOOK_SECRET = process.env.STRIPE_WEBHOOK_SECRET ?? '';
const REQUIREMENTS_UPDATED = 'v2.core.account[requirements].updated';

const ACTIVE: StripeAccountState = {
  chargesEnabled: true,
  payoutsEnabled: true,
  detailsDue: false,
};
const NEEDS_DETAILS: StripeAccountState = {
  chargesEnabled: false,
  payoutsEnabled: false,
  detailsDue: true,
};

/** Adds account creation to the shared stand-in. */
class FakeAccounts extends FakeStripe {
  created: { organizationId: string; name: string; email: string }[] = [];
  links: { accountId: string; returnUrl: string; refreshUrl: string }[] = [];
  isDown = false;

  /** The pause lets parallel callers all see no account yet, as they would with real Stripe. */
  override async createAccount(account: { organizationId: string; name: string; email: string }) {
    this.created.push(account);
    await setTimeout(50);

    return `acct_${account.organizationId}`;
  }

  override retrieveAccount() {
    return this.isDown ? Promise.reject(new Error('Stripe is down')) : Promise.resolve(this.state);
  }

  override createOnboardingLink(
    accountId: string,
    urls: { returnUrl: string; refreshUrl: string },
  ) {
    this.links.push({ accountId, ...urls });
    return Promise.resolve(`https://connect.stripe.test/${accountId}/${String(this.links.length)}`);
  }
}

function signedEvent(type: string, accountId: string | null, id = `evt_${randomUUID()}`) {
  const payload = JSON.stringify({
    id,
    object: 'v2.core.event',
    type,
    created: '2027-01-01T00:00:00.000Z',
    livemode: false,
    ...(accountId && { context: accountId }),
  });

  return {
    id,
    payload,
    signature: Stripe.webhooks.generateTestHeaderString({ payload, secret: WEBHOOK_SECRET }),
  };
}

describe('Stripe payouts', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let processor: StripeWebhookProcessor;
  let stripe: FakeAccounts;
  let owner: Account;
  let organizationId: string;

  const http = () => request(app.getHttpServer());
  const asOwner = (method: 'get' | 'post', path: string, account = owner) =>
    http()
      [method](`/v1/organizations/${organizationId}/stripe${path}`)
      .set('Cookie', account.cookie)
      .set('Origin', DASHBOARD_ORIGIN);
  const send = ({ payload, signature }: { payload: string; signature: string }) =>
    http()
      .post('/v1/webhooks/stripe')
      .set('stripe-signature', signature)
      .set('content-type', 'application/json')
      .send(payload);
  const stripeAccountId = () => `acct_${organizationId}`;
  const auditActions = async () =>
    (
      await prisma.auditLog.findMany({
        where: { organizationId, action: { startsWith: 'PAYOUTS' } },
        orderBy: { id: 'asc' },
      })
    ).map(({ action, actorName }) => [action, actorName]);

  beforeAll(async () => {
    stripe = new FakeAccounts();
    app = await createHttpApp(stripe);
    prisma = app.get(PrismaService);
    processor = app.get(StripeWebhookProcessor, { strict: false });
    owner = await createAccount(app);
  });

  beforeEach(async () => {
    ({ id: organizationId } = await createOrganization(app, owner));
    stripe.state = NEEDS_DETAILS;
    stripe.isDown = false;
    stripe.created = [];
    stripe.links = [];
  });

  afterAll(async () => {
    await app.close();
  });

  it('starts as not connected', async () => {
    const body: unknown = (await asOwner('get', '').expect(200)).body;

    expect(body).toEqual({ status: 'NOT_CONNECTED', detailsDue: false, isAvailable: true });
  });

  it('creates one account and records it, however many links are asked for', async () => {
    const first = await asOwner('post', '/onboarding-link').expect(200);
    await asOwner('post', '/onboarding-link').expect(200);

    expect((first.body as { url: string }).url).toContain(stripeAccountId());
    expect(stripe.created).toEqual([
      { organizationId, name: 'Riverside Festival', email: owner.email },
    ]);
    expect(stripe.links).toHaveLength(2);
    expect(stripe.links[0]).toMatchObject({
      returnUrl: `${DASHBOARD_ORIGIN}/settings?stripe=returned`,
      refreshUrl: `${DASHBOARD_ORIGIN}/settings?stripe=expired`,
    });
    expect(await auditActions()).toHaveLength(1);

    const body: unknown = (await asOwner('get', '').expect(200)).body;

    expect(body).toMatchObject({ status: 'ACTION_NEEDED', detailsDue: true });
  });

  it('keeps one account when two people click at once', async () => {
    await Promise.all([
      asOwner('post', '/onboarding-link').expect(200),
      asOwner('post', '/onboarding-link').expect(200),
    ]);

    expect(stripe.created).toHaveLength(2);
    expect(await prisma.paymentAccount.count({ where: { organizationId } })).toBe(1);
    expect(await auditActions()).toHaveLength(1);
  });

  it('has nothing to refresh before connecting', async () => {
    await asOwner('post', '/refresh').expect(404);

    expect(await auditActions()).toEqual([]);
  });

  it('picks up the new state on return from Stripe, and audits the change once', async () => {
    await asOwner('post', '/onboarding-link').expect(200);
    stripe.state = ACTIVE;

    const body: unknown = (await asOwner('post', '/refresh').expect(200)).body;
    await asOwner('post', '/refresh').expect(200);

    expect(body).toMatchObject({ status: 'ACTIVE', detailsDue: false });
    expect((await auditActions()).map(([action]) => action)).toEqual([
      'PAYOUTS_CONNECTED',
      'PAYOUTS_STATUS_CHANGED',
    ]);
  });

  describe('who can do what', () => {
    it.each([
      ['admin', 200, 403],
      ['finance', 200, 403],
      ['event_manager', 403, 403],
      ['door_staff', 403, 403],
    ] as const)('%s reads %i and connects %i', async (role, reads, connects) => {
      const member = await createAccount(app);

      await addMember(app, organizationId, member, role);
      await asOwner('get', '', member).expect(reads);
      await asOwner('post', '/onboarding-link', member).expect(connects);
      await asOwner('post', '/refresh', member).expect(connects);
    });

    it("can't reach another organisation's account", async () => {
      const stranger = await createAccount(app);

      await asOwner('post', '/onboarding-link').expect(200);
      await asOwner('get', '', stranger).expect(404);
      await asOwner('post', '/onboarding-link', stranger).expect(404);
      await asOwner('post', '/refresh', stranger).expect(404);
    });

    it('needs signing in', async () => {
      await http().get(`/v1/organizations/${organizationId}/stripe`).expect(401);
    });
  });

  describe('webhooks', () => {
    beforeEach(async () => {
      await asOwner('post', '/onboarding-link').expect(200);
    });

    it('takes account events on their own route, as Stripe needs', async () => {
      const event = signedEvent(REQUIREMENTS_UPDATED, stripeAccountId());

      await http()
        .post('/v1/webhooks/stripe/accounts')
        .set('stripe-signature', event.signature)
        .set('content-type', 'application/json')
        .send(event.payload)
        .expect(204);
      await http()
        .post('/v1/webhooks/stripe/accounts')
        .set('stripe-signature', 't=1,v1=nonsense')
        .set('content-type', 'application/json')
        .send(event.payload)
        .expect(400);

      expect(await prisma.webhookEvent.count({ where: { providerEventId: event.id } })).toBe(1);
    });

    it('refuses a bad signature and stores nothing', async () => {
      const event = signedEvent(REQUIREMENTS_UPDATED, stripeAccountId());

      await send({ ...event, signature: 't=1,v1=nonsense' }).expect(400);
      await http().post('/v1/webhooks/stripe').send(event.payload).expect(400);

      expect(await prisma.webhookEvent.count({ where: { providerEventId: event.id } })).toBe(0);
    });

    it('checks the signature against the exact bytes sent', async () => {
      const event = signedEvent(REQUIREMENTS_UPDATED, stripeAccountId());
      const respaced = event.payload.replace('{"id"', '{ "id"');

      await send({ payload: respaced, signature: event.signature }).expect(400);
    });

    it('stores an event once, and writes one job, however often it arrives', async () => {
      const event = signedEvent(REQUIREMENTS_UPDATED, stripeAccountId());

      await send(event).expect(204);
      await send(event).expect(204);

      expect(await prisma.webhookEvent.count({ where: { providerEventId: event.id } })).toBe(1);

      const jobs = await prisma.outboxEvent.findMany({
        where: {
          topic: 'stripe.webhook_received',
          payload: { path: ['providerEventId'], equals: event.id },
        },
      });

      expect(jobs).toHaveLength(1);
    });

    it("trusts Stripe's current state, and marks the change as automatic", async () => {
      const event = signedEvent(REQUIREMENTS_UPDATED, stripeAccountId());

      stripe.state = ACTIVE;
      await send(event).expect(204);
      await processor.process(event.id);

      const body: unknown = (await asOwner('get', '').expect(200)).body;

      expect(body).toMatchObject({ status: 'ACTIVE' });
      expect(await auditActions()).toContainEqual(['PAYOUTS_STATUS_CHANGED', 'TicketPulse']);
      expect(await prisma.webhookEvent.findFirst({ where: { providerEventId: event.id } })).toEqual(
        expect.objectContaining({ status: 'PROCESSED', processedAt: expect.any(Date) as Date }),
      );
    });

    it('processing an event twice changes nothing more', async () => {
      const event = signedEvent(REQUIREMENTS_UPDATED, stripeAccountId());

      stripe.state = ACTIVE;
      await send(event).expect(204);
      await processor.process(event.id);
      stripe.state = NEEDS_DETAILS;
      await processor.process(event.id);

      expect(await asOwner('get', '').expect(200)).toMatchObject({ body: { status: 'ACTIVE' } });
    });

    it("leaves an event to retry when Stripe can't be reached", async () => {
      const event = signedEvent(REQUIREMENTS_UPDATED, stripeAccountId());

      await send(event).expect(204);
      stripe.isDown = true;
      await expect(processor.process(event.id)).rejects.toThrow('Stripe is down');
      stripe.isDown = false;
      stripe.state = ACTIVE;
      await processor.process(event.id);

      expect(await asOwner('get', '').expect(200)).toMatchObject({ body: { status: 'ACTIVE' } });
    });

    it.each([
      ['an unknown account', REQUIREMENTS_UPDATED, () => 'acct_nobody'],
      ['an event type nothing reads', 'v2.core.account.created', stripeAccountId],
      ['an event with no account', REQUIREMENTS_UPDATED, () => null],
    ])('ignores %s', async (_name, type, accountId) => {
      const event = signedEvent(type, accountId());

      stripe.state = ACTIVE;
      await send(event).expect(204);
      await processor.process(event.id);

      expect(await asOwner('get', '').expect(200)).toMatchObject({
        body: { status: 'ACTION_NEEDED' },
      });
      expect(await prisma.webhookEvent.findFirst({ where: { providerEventId: event.id } })).toEqual(
        expect.objectContaining({ status: 'IGNORED' }),
      );
    });
  });
});

describe('Stripe keys', () => {
  it('refuses a live key outside production', () => {
    const env = { ...process.env, STRIPE_SECRET_KEY: ['sk', 'live', 'example'].join('_') };

    expect(() => parseEnv({ ...env, NODE_ENV: 'development' })).toThrow('test key');
    expect(() => parseEnv({ ...env, NODE_ENV: 'staging' })).toThrow('test key');
    expect(() => parseEnv({ ...env, NODE_ENV: 'production' })).not.toThrow();
  });
});
