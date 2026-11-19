import { randomUUID } from 'node:crypto';
import { setTimeout } from 'node:timers/promises';

import { problemSchema } from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import Stripe from 'stripe';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { parseEnv } from '#core/config/env.js';
import { PrismaService } from '#core/database/prisma.service.js';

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

type CreateOnboardingLinkArgs = { returnUrl: string; refreshUrl: string };

type CreateAccountArgs = {
  organizationId: string;
  name: string;
  email: string;
  replaces: string | null;
  country: string;
  currency: string;
};

/** Adds account creation to the shared stand-in. */
class FakeAccounts extends FakeStripe {
  created: CreateAccountArgs[] = [];
  links: { accountId: string; returnUrl: string; refreshUrl: string }[] = [];
  isDown = false;

  /** The pause lets parallel callers all see no account yet, as they would with real Stripe. */
  override async createAccount(account: CreateAccountArgs) {
    const earlier = this.created.filter((each) => each.organizationId === account.organizationId);

    this.created.push(account);
    await setTimeout(50);

    // A second account for the same organisation is a reconnection, which Stripe numbers apart.
    return `acct_${account.organizationId}${earlier.length > 0 ? `_${String(this.created.length)}` : ''}`;
  }

  override retrieveAccount() {
    return this.isDown ? Promise.reject(new Error('Stripe is down')) : Promise.resolve(this.state);
  }

  override createOnboardingLink(accountId: string, urls: CreateOnboardingLinkArgs) {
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

/** v1 Connect events are snapshots, carrying the account at the top level. */
function signedSnapshot(type: string, accountId: string, id = `evt_${randomUUID()}`) {
  const payload = JSON.stringify({
    id,
    object: 'event',
    type,
    account: accountId,
    api_version: '2026-10-28.endive',
    created: 1,
    livemode: false,
    pending_webhooks: 1,
    request: null,
    data: { object: { id: 'ca_platform', object: 'application' } },
  });

  return {
    id,
    payload,
    signature: Stripe.webhooks.generateTestHeaderString({ payload, secret: WEBHOOK_SECRET }),
  };
}

/** Accounts v2 names the account as the event's related object, with no context. */
function signedRelated(type: string, accountId: string, id = `evt_${randomUUID()}`) {
  const payload = JSON.stringify({
    id,
    object: 'v2.core.event',
    type,
    created: '2027-01-01T00:00:00.000Z',
    livemode: false,
    related_object: {
      id: accountId,
      type: 'v2.core.account',
      url: `/v2/core/accounts/${accountId}`,
    },
  });

  return {
    id,
    payload,
    signature: Stripe.webhooks.generateTestHeaderString({ payload, secret: WEBHOOK_SECRET }),
  };
}

type SignedWebhook = { payload: string; signature: string };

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
  const send = ({ payload, signature }: SignedWebhook) =>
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

  // A new owner each time: one account may belong to only so many organisations (decision 496).
  beforeEach(async () => {
    owner = await createAccount(app);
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

    expect(body).toEqual({
      status: 'NOT_CONNECTED',
      detailsDue: false,
      isAvailable: true,
      isOffered: true,
    });
  });

  it('creates one account and records it, however many links are asked for', async () => {
    const first = await asOwner('post', '/onboarding-link').expect(200);
    await asOwner('post', '/onboarding-link').expect(200);

    expect((first.body as { url: string }).url).toContain(stripeAccountId());
    expect(stripe.created).toEqual([
      {
        organizationId,
        name: 'Riverside Festival',
        email: owner.email,
        replaces: null,
        country: 'gb',
        currency: 'gbp',
      },
    ]);
    expect(stripe.links).toHaveLength(2);
    expect(stripe.links[0]).toMatchObject({
      returnUrl: `${DASHBOARD_ORIGIN}/settings/payments?stripe=returned`,
      refreshUrl: `${DASHBOARD_ORIGIN}/settings/payments?stripe=expired`,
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

  it("opens the account in the country that pays out in the organisation's currency", async () => {
    ({ id: organizationId } = await createOrganization(app, owner, 'AUD'));

    await asOwner('post', '/onboarding-link').expect(200);

    expect(stripe.created).toEqual([expect.objectContaining({ country: 'au', currency: 'aud' })]);
  });

  it('offers no account to an organisation selling in rupees', async () => {
    ({ id: organizationId } = await createOrganization(app, owner, 'NPR'));

    const body: unknown = (await asOwner('get', '').expect(200)).body;
    const refused = await asOwner('post', '/onboarding-link').expect(422);

    expect(body).toMatchObject({ status: 'NOT_CONNECTED', isOffered: false });
    expect(problemSchema.parse(refused.body).code).toBe('PAYOUTS_NOT_OFFERED');
    expect(stripe.created).toEqual([]);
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
      expect(await auditActions()).toContainEqual(['PAYOUTS_STATUS_CHANGED', 'Mela']);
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

    it('reads the account from the related object when there is no context', async () => {
      const event = signedRelated(REQUIREMENTS_UPDATED, stripeAccountId());

      stripe.state = ACTIVE;
      await send(event).expect(204);
      await processor.process(event.id);

      expect(await asOwner('get', '').expect(200)).toMatchObject({ body: { status: 'ACTIVE' } });
    });

    describe('when the organiser leaves Stripe', () => {
      const notices = () =>
        prisma.outboxEvent.count({
          where: {
            topic: 'team.notice',
            payload: { path: ['organizationId'], equals: organizationId },
          },
        });

      it.each([
        ['the account is closed', () => signedRelated('v2.core.account.closed', stripeAccountId())],
        [
          'they disconnect Mela',
          () => signedSnapshot('account.application.deauthorized', stripeAccountId()),
        ],
      ])('reads Disconnected when %s, once, however often it arrives', async (_name, make) => {
        stripe.state = ACTIVE;
        await asOwner('post', '/refresh').expect(200);

        const before = await notices();
        const event = make();

        await send(event).expect(204);
        await processor.process(event.id);
        await processor.process(event.id);

        const again = make();

        await send(again).expect(204);
        await processor.process(again.id);

        expect(await asOwner('get', '').expect(200)).toMatchObject({
          body: { status: 'DISCONNECTED' },
        });
        expect(
          (await auditActions()).filter(([action]) => action === 'PAYOUTS_STATUS_CHANGED'),
        ).toHaveLength(2);
        expect(await notices()).toBe(before + 1);
        expect(
          await prisma.webhookEvent.findFirst({ where: { providerEventId: event.id } }),
        ).toEqual(expect.objectContaining({ status: 'PROCESSED' }));
      });

      it('stays disconnected when a late account event arrives', async () => {
        const closed = signedRelated('v2.core.account.closed', stripeAccountId());

        await send(closed).expect(204);
        await processor.process(closed.id);

        const late = signedEvent(REQUIREMENTS_UPDATED, stripeAccountId());

        stripe.state = ACTIVE;
        await send(late).expect(204);
        await processor.process(late.id);
        await asOwner('post', '/refresh').expect(200);

        expect(await asOwner('get', '').expect(200)).toMatchObject({
          body: { status: 'DISCONNECTED' },
        });
      });

      it('connects a new Stripe account on the next onboarding link', async () => {
        const closed = signedRelated('v2.core.account.closed', stripeAccountId());

        await send(closed).expect(204);
        await processor.process(closed.id);
        stripe.created = [];

        const link = await asOwner('post', '/onboarding-link').expect(200);
        const account = await prisma.paymentAccount.findUniqueOrThrow({
          where: { organizationId },
        });

        expect(stripe.created).toHaveLength(1);
        // Named, so Stripe is asked under a new key and cannot answer with the closed account.
        expect(stripe.created[0]?.replaces).toMatch(/^acct_/);
        expect((link.body as { url: string }).url).toContain(account.stripeAccountId);
        expect(account).toMatchObject({ disconnectedAt: null, chargesEnabled: false });
        expect(await asOwner('get', '').expect(200)).toMatchObject({
          body: { status: 'ACTION_NEEDED' },
        });
      });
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

/**
 * What a deployment's environment looks like. The suite runs with `RATE_LIMITS` and
 * `TWO_FACTOR_REQUIRED` off — one address pretending to be many buyers, and accounts signing in
 * with a password alone — and both default to `on`, so a production environment simply leaves them
 * unset. They are named here because production refuses to boot with either off.
 *
 * `EMAIL_FROM` is named for the same reason: it *defaults*, to `hello@mela.local`, so a deployment
 * that forgets it boots cleanly and then cannot deliver a single ticket.
 */
const DEPLOYED = {
  NODE_ENV: 'production',
  RATE_LIMITS: 'on',
  TWO_FACTOR_REQUIRED: 'on',
  EMAIL_FROM: 'tickets@example.com',
};

describe('Stripe keys', () => {
  it('refuses a live key outside production', () => {
    const env = {
      ...process.env,
      STRIPE_SECRET_KEY: ['sk', 'live', 'example'].join('_'),
      // Production also refuses to boot without a way to send real email (decision 302).
      RESEND_API_KEY: 're_example',
    };

    expect(() => parseEnv({ ...env, NODE_ENV: 'development' })).toThrow('test key');
    expect(() => parseEnv({ ...env, NODE_ENV: 'staging' })).toThrow('test key');
    expect(() => parseEnv({ ...env, ...DEPLOYED })).not.toThrow();
  });

  it('refuses production with no way to send email, because a buyer would get no ticket', () => {
    const env = { ...process.env, ...DEPLOYED };

    expect(() => parseEnv(env)).toThrow('RESEND_API_KEY');
    expect(() => parseEnv({ ...env, RESEND_API_KEY: 're_example' })).not.toThrow();
  });

  /**
   * Both switches exist for a laptop, and `.env.example` ships both `off`. A deployment made by
   * copying that file would run with no sign-in limits and no two-step verification for owners,
   * admins and finance — and nothing about a running API would look wrong.
   */
  it.each(['RATE_LIMITS', 'TWO_FACTOR_REQUIRED'])(
    'refuses production with %s switched off',
    (name) => {
      const env = { ...process.env, ...DEPLOYED, RESEND_API_KEY: 're_example' };

      expect(() => parseEnv({ ...env, [name]: 'off' })).toThrow(name);
      expect(() => parseEnv(env)).not.toThrow();
    },
  );

  /**
   * The one switch in this group that is **not** safe to forget. `RATE_LIMITS` and
   * `TWO_FACTOR_REQUIRED` default to the strict side; `EMAIL_FROM` defaults to `hello@mela.local`,
   * a reserved name that can never receive or send mail. Left unset, the API boots, reports itself
   * ready, and every ticket email fails at Resend — the failure furthest from the cause.
   */
  it.each(['hello@mela.local', 'tickets@mela.localhost', 'x@mela.test', 'x@mela.invalid'])(
    'refuses production sending from %s, which can never be delivered',
    (from) => {
      const env = { ...process.env, ...DEPLOYED, RESEND_API_KEY: 're_example' };

      expect(() => parseEnv({ ...env, EMAIL_FROM: from })).toThrow('EMAIL_FROM');
      expect(() => parseEnv(env)).not.toThrow();
    },
  );

  it('leaves the default alone outside production, because that is what it is for', () => {
    const env = { ...process.env, NODE_ENV: 'development', EMAIL_FROM: 'hello@mela.local' };

    expect(() => parseEnv(env)).not.toThrow();
  });
});
