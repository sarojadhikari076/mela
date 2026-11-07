import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import type { EnvService } from '#core/config/env.service.js';
import { PrismaService } from '#core/database/prisma.service.js';
import type { EmailSender, OutgoingEmail } from '#core/email/email-sender.js';
import type { DomainEventRegistry } from '#core/outbox/domain-event-registry.js';

import { UserDirectory } from '../src/modules/identity/index.js';
import { OrganizationsService } from '../src/modules/organizations/index.js';
import { PlatformNoticesHandler } from '../src/modules/platform-admin/application/platform-notices.handler.js';
import { PLATFORM_NOTICE_TOPIC } from '../src/modules/platform-admin/infrastructure/platform-notices.js';

import {
  anyAddress,
  createAccount,
  createOrganization,
  DASHBOARD_ORIGIN,
  type Account,
} from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';
import { EMAIL_SITE } from './support/email-site.js';
import { eventPayload } from './support/payloads.js';

/**
 * Doc 18's Phase 7, item 6: the four platform actions that change what somebody can do and told
 * them nothing.
 *
 * Two halves, and the second is the one that was blocked on the owner. The action writes its
 * notice in the same transaction as its platform log entry, so an email can never claim something
 * that did not happen — and the handler sends **nothing at all** without a `SUPPORT_EMAIL`,
 * because a notice telling somebody their account has stopped working with nowhere to appeal is
 * worse than the dashboard banner they already see.
 */

const EVENT = eventPayload({
  name: 'Harbour Lights Weekender',
  description: 'Two days on the quay.',
  venueName: 'The Quay',
  venueAddress: '1 Harbour Road',
  startsAt: '2027-08-06T15:00:00.000Z',
  endsAt: '2027-08-08T22:00:00.000Z',
});

const NO_REGISTRY = { on: () => undefined } as unknown as DomainEventRegistry;

let app: INestApplication<App>;
let prisma: PrismaService;
let staff: Account;
let owner: Account;
let organizationId: string;
let sent: OutgoingEmail[];

const act = (path: string, body: object = {}) =>
  request(app.getHttpServer())
    .post(`/v1${path}`)
    .set('Cookie', staff.cookie)
    .set('Origin', DASHBOARD_ORIGIN)
    .send(body);

/** The handler as the worker would build it, with the support address this test wants. */
const handlerWith = (supportEmail: string | undefined) =>
  new PlatformNoticesHandler(
    NO_REGISTRY,
    app.get(OrganizationsService),
    app.get(UserDirectory),
    {
      send: (outgoing: OutgoingEmail) => {
        sent.push(outgoing);

        return Promise.resolve();
      },
      site: EMAIL_SITE,
    } as unknown as EmailSender,
    { get: () => supportEmail } as unknown as EnvService,
  );

/** The newest notice on the topic, as the worker would receive it. */
async function queued(kind: string) {
  const rows = await prisma.outboxEvent.findMany({
    where: { topic: PLATFORM_NOTICE_TOPIC, payload: { path: ['kind'], equals: kind } },
    orderBy: { createdAt: 'desc' },
    take: 1,
  });

  return rows[0]?.payload;
}

beforeAll(async () => {
  app = await createHttpApp();
  prisma = app.get(PrismaService);
  staff = await createAccount(app);
  owner = await createAccount(app);
  organizationId = (await createOrganization(app, owner)).id;
  await prisma.user.update({ where: { id: staff.id }, data: { platformRole: 'ADMIN' } });
});

beforeEach(() => {
  sent = [];
});

afterAll(async () => {
  await app.close();
});

async function publishedEvent() {
  const created = await request(app.getHttpServer())
    .post(`/v1/organizations/${organizationId}/events`)
    .set('Cookie', owner.cookie)
    .set('Origin', DASHBOARD_ORIGIN)
    .send(EVENT)
    .expect(201);
  const { id } = created.body as { id: string };

  await prisma.event.update({ where: { id }, data: { status: 'PUBLISHED' } });

  return id;
}

describe('the action records who to tell', () => {
  it('queues a notice when an organisation is suspended', async () => {
    await act(`/platform/organizations/${organizationId}/suspend`, {
      reason: 'Chargebacks over the threshold',
    }).expect(204);

    expect(await queued('ORGANIZATION_SUSPENDED')).toMatchObject({
      organizationId,
      reason: 'Chargebacks over the threshold',
    });

    await act(`/platform/organizations/${organizationId}/reinstate`).expect(204);
  });

  it('queues a notice naming both the event and its organisation when one is taken down', async () => {
    const eventId = await publishedEvent();

    await act(`/platform/events/${eventId}/take-down`, {
      reason: 'Reported as a duplicate',
    }).expect(204);

    expect(await queued('EVENT_TAKEN_DOWN')).toMatchObject({
      eventId,
      eventName: EVENT.name,
      organizationId,
      reason: 'Reported as a duplicate',
    });
  });

  it('queues a notice when an account is disabled', async () => {
    const person = await createAccount(app);

    await act(`/platform/users/${person.id}/disable`, { reason: 'Signed up to resell' }).expect(
      204,
    );

    expect(await queued('ACCOUNT_DISABLED')).toMatchObject({
      userId: person.id,
      reason: 'Signed up to resell',
    });
  });

  it('queues a notice when two-step verification is reset', async () => {
    const person = await createAccount(app);

    await act(`/platform/users/${person.id}/reset-two-factor`, {
      reason: 'Identity checked on a call',
    }).expect(204);

    expect(await queued('TWO_FACTOR_RESET')).toMatchObject({ userId: person.id });
  });

  it('says nothing when an action is undone, because nothing stopped working', async () => {
    const eventId = await publishedEvent();

    await act(`/platform/events/${eventId}/take-down`, {
      reason: 'Checking the restore path',
    }).expect(204);
    const before = await prisma.outboxEvent.count({ where: { topic: PLATFORM_NOTICE_TOPIC } });

    await act(`/platform/events/${eventId}/restore`).expect(204);

    expect(await prisma.outboxEvent.count({ where: { topic: PLATFORM_NOTICE_TOPIC } })).toBe(
      before,
    );
  });
});

describe('who hears it, and whether anyone does', () => {
  const suspended = {
    kind: 'ORGANIZATION_SUSPENDED' as const,
    organizationName: 'Harbour Sound Co.',
    reason: 'Chargebacks over the threshold',
    actionedAt: '2026-11-06T20:00:00.000Z',
  };

  it('sends nothing at all without a support address', async () => {
    await handlerWith(undefined).send({ ...suspended, organizationId });

    expect(sent).toEqual([]);
  });

  it('tells the people who answer for the organisation, and where to appeal', async () => {
    await handlerWith('support@ticketpulse.test').send({ ...suspended, organizationId });

    expect(sent.map(({ to }) => to)).toEqual([owner.email]);
    expect(sent[0]?.subject).toContain('Harbour Sound Co.');
    expect(sent[0]?.html).toContain('support@ticketpulse.test');
    expect(sent[0]?.html).toContain('Chargebacks over the threshold');
  });

  it('tells the person themselves when it is their account', async () => {
    const person = await createAccount(app);

    await handlerWith('support@ticketpulse.test').send({
      kind: 'ACCOUNT_DISABLED',
      userId: person.id,
      reason: 'Signed up to resell',
      actionedAt: '2026-11-06T20:00:00.000Z',
    });

    expect(sent.map(({ to }) => to)).toEqual([person.email]);
    expect(sent[0]?.html).toContain('support@ticketpulse.test');
  });

  it('never tells finance or door staff that the organisation was suspended', async () => {
    const member = await createAccount(app);

    await request(app.getHttpServer())
      .post(`/v1/organizations/${organizationId}/members`)
      .set('Cookie', owner.cookie)
      .set('Origin', DASHBOARD_ORIGIN)
      .set('X-Forwarded-For', anyAddress())
      .send({ userId: member.id, role: 'finance' });

    await handlerWith('support@ticketpulse.test').send({ ...suspended, organizationId });

    expect(sent.map(({ to }) => to)).not.toContain(member.email);
  });
});
