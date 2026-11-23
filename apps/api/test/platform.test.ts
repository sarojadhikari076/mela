import {
  membershipListSchema,
  platformAuditListSchema,
  platformEventListSchema,
  platformOrganizationDetailSchema,
  platformOrganizationListSchema,
  platformOverviewSchema,
  platformSystemSchema,
  platformUserDetailSchema,
  platformUserListSchema,
  problemSchema,
  publicEventListSchema,
} from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { PrismaService } from '#core/database/prisma.service.js';

import {
  anyAddress,
  createAccount,
  createOrganization,
  DASHBOARD_ORIGIN,
  type Account,
} from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';
import { eventPayload } from './support/payloads.js';

const PASSWORD = 'correct-horse-battery-staple';

const details = eventPayload({
  name: 'Harbour Lights Weekender',
  description: 'Two days on the quay.',
  venueName: 'The Quay',
  venueAddress: '1 Harbour Road',
  startsAt: '2027-08-06T15:00:00.000Z',
  endsAt: '2027-08-08T22:00:00.000Z',
});

describe('platform console', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let admin: Account;
  let support: Account;
  let organiser: Account;
  let organizationId: string;

  beforeAll(async () => {
    app = await createHttpApp();
    prisma = app.get(PrismaService);
    admin = await createAccount(app);
    support = await createAccount(app);
    organiser = await createAccount(app);
    organizationId = (await createOrganization(app, organiser)).id;
    await prisma.user.update({ where: { id: admin.id }, data: { platformRole: 'ADMIN' } });
    await prisma.user.update({ where: { id: support.id }, data: { platformRole: 'SUPPORT' } });
  });

  afterAll(async () => {
    await app.close();
  });

  const server = () => app.getHttpServer();
  const get = (account: Account, path: string) =>
    request(server()).get(`/v1${path}`).set('Cookie', account.cookie);
  const send = (account: Account, method: 'post' | 'put', path: string, body: object = {}) =>
    request(server())
      [method](`/v1${path}`)
      .set('Cookie', account.cookie)
      .set('Origin', DASHBOARD_ORIGIN)
      .send(body);

  /** Straight to published, because the lifecycle isn't what these tests are about. */
  async function publishedEvent(name = details.name, isListed = true) {
    const created = await send(organiser, 'post', `/organizations/${organizationId}/events`, {
      ...details,
      name,
      isListed,
    }).expect(201);
    const { id, slug } = created.body as { id: string; slug: string };

    await prisma.event.update({ where: { id }, data: { status: 'PUBLISHED' } });

    return { id, slug };
  }

  async function signIn(email: string) {
    return request(server())
      .post('/v1/auth/sign-in/email')
      .set('X-Forwarded-For', anyAddress())
      .set('Origin', DASHBOARD_ORIGIN)
      .send({ email, password: PASSWORD });
  }

  describe('who can open it', () => {
    it('answers someone who isn’t staff as if it weren’t there', async () => {
      await get(organiser, '/platform/overview').expect(404);
      await request(server()).get('/v1/platform/overview').expect(401);
    });

    it('tells the dashboard who is staff', async () => {
      const me = await get(support, '/me').expect(200);

      expect((me.body as { platformRole: string | null }).platformRole).toBe('SUPPORT');
      expect(
        ((await get(organiser, '/me')).body as { platformRole: string | null }).platformRole,
      ).toBeNull();
    });

    it('lets support read everything and change nothing but notes', async () => {
      platformOverviewSchema.parse((await get(support, '/platform/overview').expect(200)).body);
      platformOrganizationListSchema.parse(
        (await get(support, '/platform/organizations').expect(200)).body,
      );
      platformUserListSchema.parse((await get(support, '/platform/users').expect(200)).body);

      await send(support, 'post', `/platform/organizations/${organizationId}/suspend`, {
        reason: 'Testing what support may do',
      }).expect(403);
      await send(support, 'post', `/platform/organizations/${organizationId}/notes`, {
        body: 'Called about payouts. Sent them the Stripe guide.',
      }).expect(201);
    });

    it('treats a malformed or unknown id as missing', async () => {
      await get(admin, '/platform/organizations/not-an-id').expect(404);
      await get(admin, '/platform/users/019a3f0e-0000-7000-8000-000000000000').expect(404);
    });
  });

  describe('overview', () => {
    it('counts the platform, with 30 days of trend', async () => {
      const overview = platformOverviewSchema.parse(
        (await get(admin, '/platform/overview').expect(200)).body,
      );

      expect(overview.counts.organizations).toBeGreaterThanOrEqual(1);
      expect(overview.counts.users).toBeGreaterThanOrEqual(3);
      expect(overview.trend).toHaveLength(30);
    });
  });

  describe('suspending an organisation', () => {
    it('stops its sales and changes, keeps reads, and is undone by reinstating', async () => {
      const event = await publishedEvent('Suspension Test Night');
      const eventsPath = `/organizations/${organizationId}/events`;

      await send(admin, 'post', `/platform/organizations/${organizationId}/suspend`, {
        reason: 'Chargebacks above 3% while we check their ID',
      }).expect(204);

      const refused = await send(organiser, 'post', eventsPath, details).expect(403);

      expect(problemSchema.parse(refused.body).code).toBe('ORGANIZATION_SUSPENDED');
      await get(organiser, eventsPath).expect(200);
      await request(server()).get(`/v1/public/events/${event.slug}`).expect(404);

      const memberships = membershipListSchema.parse(
        (await get(organiser, '/organizations').expect(200)).body,
      );

      expect(memberships.items.find(({ id }) => id === organizationId)?.suspension).toMatchObject({
        reason: 'Chargebacks above 3% while we check their ID',
      });

      await send(admin, 'post', `/platform/organizations/${organizationId}/reinstate`).expect(204);
      await send(organiser, 'post', eventsPath, details).expect(201);
      await request(server()).get(`/v1/public/events/${event.slug}`).expect(200);

      const detail = platformOrganizationDetailSchema.parse(
        (await get(admin, `/platform/organizations/${organizationId}`).expect(200)).body,
      );

      expect(detail.organization.suspendedAt).toBeNull();
      expect(detail.history.map(({ action }) => action)).toEqual(
        expect.arrayContaining(['ORGANIZATION_SUSPENDED', 'ORGANIZATION_REINSTATED']),
      );
      expect(detail.notes[0]?.body).toBe('Called about payouts. Sent them the Stripe guide.');
    });

    it('asks why', async () => {
      const response = await send(
        admin,
        'post',
        `/platform/organizations/${organizationId}/suspend`,
        { reason: 'no' },
      ).expect(422);

      expect(problemSchema.parse(response.body).code).toBe('VALIDATION_FAILED');
    });
  });

  describe('events', () => {
    it('lists a published event only once it’s approved, and keeps its link working', async () => {
      const event = await publishedEvent('Discovery Test Night');
      const listed = async () =>
        publicEventListSchema
          .parse((await request(server()).get('/v1/public/events').expect(200)).body)
          .items.some(({ id }) => id === event.id);

      expect(await listed()).toBe(false);
      await request(server()).get(`/v1/public/events/${event.slug}`).expect(200);

      const pending = platformEventListSchema.parse(
        (await get(admin, '/platform/events?discovery=PENDING').expect(200)).body,
      );

      expect(pending.items.map(({ id }) => id)).toContain(event.id);

      await send(admin, 'post', `/platform/events/${event.id}/discovery`, {
        decision: 'REJECTED',
      }).expect(422);
      await send(admin, 'post', `/platform/events/${event.id}/discovery`, {
        decision: 'APPROVED',
      }).expect(204);

      expect(await listed()).toBe(true);
    });

    it('never lists an event whose organiser did not ask, however it is approved', async () => {
      const event = await publishedEvent('Private Wedding Reception', false);
      const listed = async () =>
        publicEventListSchema
          .parse((await request(server()).get('/v1/public/events').expect(200)).body)
          .items.some(({ id }) => id === event.id);

      // Its own link sells tickets, which is the whole point of a private event.
      await request(server()).get(`/v1/public/events/${event.slug}`).expect(200);

      // It isn't in the review queue either, so staff are never put in front of it.
      const pending = platformEventListSchema.parse(
        (await get(admin, '/platform/events?discovery=PENDING&listed=yes').expect(200)).body,
      );

      expect(pending.items.map(({ id }) => id)).not.toContain(event.id);

      // Approving it anyway still doesn't list it. Both sides have to agree.
      await send(admin, 'post', `/platform/events/${event.id}/discovery`, {
        decision: 'APPROVED',
      }).expect(204);

      expect(await listed()).toBe(false);
    });

    it('takes an event down and restores it', async () => {
      const event = await publishedEvent('Takedown Test Night');

      await send(admin, 'post', `/platform/events/${event.id}/take-down`, {
        reason: 'Reported as a counterfeit listing',
      }).expect(204);
      await request(server()).get(`/v1/public/events/${event.slug}`).expect(404);

      const seen = await get(organiser, `/organizations/${organizationId}/events/${event.id}`);

      expect((seen.body as { takedown: { reason: string } }).takedown.reason).toBe(
        'Reported as a counterfeit listing',
      );

      await send(admin, 'post', `/platform/events/${event.id}/restore`).expect(204);
      await request(server()).get(`/v1/public/events/${event.slug}`).expect(200);
    });
  });

  describe('accounts', () => {
    it('disables an account, signing it out, and enables it again', async () => {
      const person = await createAccount(app);

      await send(admin, 'post', `/platform/users/${person.id}/disable`, {
        reason: 'Account reported as compromised',
      }).expect(204);
      await get(person, '/me').expect(401);

      const refused = await signIn(person.email);

      expect(refused.status).toBe(403);
      expect((refused.body as { code?: string }).code).toBe('ACCOUNT_DISABLED');

      await send(admin, 'post', `/platform/users/${person.id}/enable`).expect(204);
      expect((await signIn(person.email)).status).toBe(200);
    });

    it('lets support sign someone out everywhere', async () => {
      const person = await createAccount(app);

      const ended = await send(support, 'post', `/platform/users/${person.id}/sign-out`).expect(
        200,
      );

      expect(ended.body).toEqual({ sessions: 1 });
      await get(person, '/me').expect(401);
    });

    it('resets two-step verification and tells the person', async () => {
      const person = await createAccount(app);

      await prisma.user.update({ where: { id: person.id }, data: { twoFactorEnabled: true } });
      await prisma.twoFactor.create({
        data: { userId: person.id, secret: 'secret', backupCodes: 'codes', verified: true },
      });

      await send(admin, 'post', `/platform/users/${person.id}/reset-two-factor`, {
        reason: 'Lost phone. Checked ID on a video call.',
      }).expect(204);

      const after = await prisma.user.findUniqueOrThrow({ where: { id: person.id } });

      expect(after.twoFactorEnabled).toBe(false);
      expect(await prisma.twoFactor.count({ where: { userId: person.id } })).toBe(0);
      expect(
        await prisma.outboxEvent.count({
          where: {
            topic: 'user.two_factor_changed',
            payload: { path: ['userId'], equals: person.id },
          },
        }),
      ).toBe(1);
    });

    it('grants and removes platform access, but never to yourself', async () => {
      const person = await createAccount(app);

      await send(admin, 'put', `/platform/users/${person.id}/platform-role`, {
        role: 'SUPPORT',
      }).expect(422);
      await send(admin, 'put', `/platform/users/${person.id}/platform-role`, {
        role: 'SUPPORT',
        reason: 'Joining support for the launch',
      }).expect(204);
      await get(person, '/platform/overview').expect(200);

      await send(admin, 'put', `/platform/users/${person.id}/platform-role`, {
        role: null,
        reason: 'Leaving the support rota',
      }).expect(204);
      await get(person, '/platform/overview').expect(404);

      const own = await send(admin, 'put', `/platform/users/${admin.id}/platform-role`, {
        role: null,
        reason: 'Trying to lock myself out',
      }).expect(409);

      expect(problemSchema.parse(own.body).code).toBe('CANNOT_CHANGE_OWN_ACCESS');
      await send(admin, 'post', `/platform/users/${admin.id}/disable`, {
        reason: 'Trying to lock myself out',
      }).expect(409);

      const detail = platformUserDetailSchema.parse(
        (await get(admin, `/platform/users/${person.id}`).expect(200)).body,
      );

      expect(detail.history[0]?.details).toEqual({ from: 'Support', to: 'No platform access' });
    });

    it('finds staff by filter', async () => {
      const staff = platformUserListSchema.parse(
        (await get(admin, '/platform/users?filter=staff&pageSize=100').expect(200)).body,
      );

      expect(staff.items.map(({ id }) => id)).toEqual(
        expect.arrayContaining([admin.id, support.id]),
      );
      expect(staff.items.every(({ platformRole }) => platformRole !== null)).toBe(true);
    });
  });

  describe('the platform log', () => {
    it('records who did what, and can’t be changed', async () => {
      const log = platformAuditListSchema.parse(
        (await get(admin, '/platform/audit-log?target=ORGANIZATION').expect(200)).body,
      );

      expect(log.items.length).toBeGreaterThan(0);
      expect(log.items.every(({ targetType }) => targetType === 'ORGANIZATION')).toBe(true);

      const [entry] = log.items;

      await expect(
        prisma.platformAuditEntry.update({
          where: { id: entry?.id ?? '' },
          data: { reason: 'rewritten' },
        }),
      ).rejects.toThrow(/append-only/);
    });
  });

  describe('system', () => {
    it('describes health, configuration and queues, with no secrets', async () => {
      const response = await get(admin, '/platform/system').expect(200);
      const system = platformSystemSchema.parse(response.body);

      expect(system.readiness.checks.database).toBe('up');
      expect(system.database.migrations).toBeGreaterThan(0);
      // The tests have no Resend key, so mail goes to Mailpit, and the console says so.
      expect(system.environment.email).toBe('mailpit');
      expect(JSON.stringify(response.body)).not.toMatch(/sk_(test|live)_/);
    });

    it('refuses to retry a queue that doesn’t exist, and support can’t retry at all', async () => {
      await send(admin, 'post', '/platform/system/queues/no-such-queue/retry').expect(404);
      await send(support, 'post', '/platform/system/queues/no-such-queue/retry').expect(403);
    });
  });
});
