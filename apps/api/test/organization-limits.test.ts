import { randomUUID } from 'node:crypto';

import { eventSchema, organizationPlanSchema, problemSchema } from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { PrismaService } from '#core/database/prisma.service.js';

import { ScheduledPublisher } from '../src/modules/catalog/application/scheduled-publisher.js';

import {
  connectPayouts,
  createAccount,
  createOrganization,
  DASHBOARD_ORIGIN,
  type Account,
} from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';
import { eventPayload, ticketTypePayload } from './support/payloads.js';

/**
 * Decisions 492, 496 and 497: each limit refuses with `LIMIT_REACHED` naming it, a new organisation
 * has the lower ones, and two requests racing at a limit can't both get through.
 */
let app: INestApplication<App>;
let prisma: PrismaService;
let admin: Account;
let owner: Account;
let organizationId: string;

const http = () => request(app.getHttpServer());
const as = (account: Account, method: 'get' | 'post' | 'patch', path: string) =>
  http()[method](`/v1${path}`).set('Cookie', account.cookie).set('Origin', DASHBOARD_ORIGIN);
const orgPath = (path = '') => `/organizations/${organizationId}${path}`;

/** Staff set one of this organisation's limits, as the console does. */
const setLimit = (key: string, value: number) =>
  as(admin, 'patch', `/platform/organizations/${organizationId}/policy`)
    .send({ limitOverrides: { [key]: value }, reason: 'Testing the limit at the edge' })
    .expect(204);

const plan = async () =>
  organizationPlanSchema.parse((await as(owner, 'get', orgPath('/plan')).expect(200)).body);
const limitOf = async (key: string) => (await plan()).limits.find((limit) => limit.key === key);

function createEvent() {
  return as(owner, 'post', orgPath('/events')).send(eventPayload({ refundPolicy: 'UP_TO_7_DAYS' }));
}

/** An event with a free ticket, which is ready to publish. */
async function readyEvent() {
  const event = eventSchema.parse((await createEvent().expect(201)).body);
  const category = await as(owner, 'post', orgPath(`/events/${event.id}/ticket-categories`))
    .send({ name: 'Entry', description: '' })
    .expect(201);

  await as(owner, 'post', orgPath(`/events/${event.id}/ticket-types`))
    .send(ticketTypePayload((category.body as { id: string }).id))
    .expect(201);

  return event;
}

async function publish(id: string, status: number) {
  const { version } = await prisma.event.findUniqueOrThrow({ where: { id } });

  return as(owner, 'post', orgPath(`/events/${id}/publish`))
    .set('If-Match', String(version))
    .expect(status);
}

const refusal = (body: unknown) => problemSchema.parse(body);

beforeAll(async () => {
  app = await createHttpApp();
  prisma = app.get(PrismaService);
  admin = await createAccount(app);
  owner = await createAccount(app);
  await prisma.user.update({ where: { id: admin.id }, data: { platformRole: 'ADMIN' } });
  organizationId = (await createOrganization(app, owner, 'GBP', { trustLevel: 'NEW' })).id;
  await connectPayouts(app, organizationId);
});

afterAll(async () => {
  await app.close();
});

describe('a new organisation’s limits', () => {
  it('starts on the lower limits, and shows the organiser what is used', async () => {
    const shown = await plan();

    expect(shown.trustLevel).toBe('NEW');
    expect(shown.limits).toContainEqual({ key: 'eventsLive', limit: 3, used: 0 });
    expect(shown.limits).toContainEqual({ key: 'teamMembers', limit: 10, used: 1 });
    expect(shown.limits).toContainEqual({ key: 'guestEmailsPerDay', limit: 300, used: 0 });
    // Per-event limits have no single number used.
    expect(shown.limits).toContainEqual({ key: 'ticketTypesPerEvent', limit: 30, used: null });
  });

  it('follows staff raising it, without a restart', async () => {
    await setLimit('eventsLive', 5);

    expect(await limitOf('eventsLive')).toMatchObject({ limit: 5 });
  });
});

describe('events', () => {
  it('lets only one of three creates through at the last place', async () => {
    const used = await prisma.event.count({ where: { organizationId } });

    await setLimit('eventsTotal', used + 1);

    const statuses = (await Promise.all([createEvent(), createEvent(), createEvent()])).map(
      ({ status }) => status,
    );

    expect(statuses.filter((status) => status === 201)).toHaveLength(1);
    expect(statuses.filter((status) => status === 409)).toHaveLength(2);

    const response = await createEvent().expect(409);

    expect(refusal(response.body)).toMatchObject({
      code: 'LIMIT_REACHED',
      meta: { limit: 'eventsTotal', used: used + 1, max: used + 1 },
    });
    await setLimit('eventsTotal', 100);
  });

  it('counts live events when publishing, not when drafting', async () => {
    const first = await readyEvent();
    const second = await readyEvent();

    await setLimit('eventsLive', 1);
    await publish(first.id, 200);

    const response = await publish(second.id, 409);

    expect(refusal(response.body).meta).toMatchObject({ limit: 'eventsLive', used: 1, max: 1 });
    expect(await limitOf('eventsLive')).toMatchObject({ limit: 1, used: 1 });
  });

  it('fails a scheduled publish at the live limit, rather than trying it every minute', async () => {
    const waiting = await readyEvent();
    const { version } = await prisma.event.findUniqueOrThrow({ where: { id: waiting.id } });
    const soon = new Date(Date.now() + 60 * 60 * 1000).toISOString();

    await setLimit('eventsLive', 100);
    await as(owner, 'post', orgPath(`/events/${waiting.id}/publish-schedule`))
      .set('If-Match', String(version))
      .send({ publishAt: soon })
      .expect(200);
    await setLimit('eventsLive', (await limitOf('eventsLive'))?.used ?? 0);
    // Its time has come.
    await prisma.event.update({
      where: { id: waiting.id },
      data: { publishAt: new Date(Date.now() - 1000) },
    });
    await app.get(ScheduledPublisher).publishDue();

    const after = await prisma.event.findUniqueOrThrow({ where: { id: waiting.id } });

    expect(after).toMatchObject({ status: 'DRAFT', publishAt: null });
    expect(after.publishFailedAt).toBeInstanceOf(Date);
  });

  it('counts a copy as an event, so duplicating can’t pass the limit', async () => {
    const source = await readyEvent();
    const used = await prisma.event.count({ where: { organizationId } });

    await setLimit('eventsTotal', used);

    const response = await as(owner, 'post', orgPath(`/events/${source.id}/duplicate`))
      .send({ name: 'One too many', startsAt: '2031-07-01T10:00:00.000Z' })
      .expect(409);

    expect(refusal(response.body).meta).toMatchObject({ limit: 'eventsTotal', max: used });
    await setLimit('eventsTotal', 100);
  });
});

describe('tickets per event', () => {
  it('refuses a ticket past the event’s limit', async () => {
    const event = await readyEvent();

    await setLimit('ticketTypesPerEvent', 1);

    const category = await as(owner, 'post', orgPath(`/events/${event.id}/ticket-categories`))
      .send({ name: 'More', description: '' })
      .expect(201);
    const response = await as(owner, 'post', orgPath(`/events/${event.id}/ticket-types`))
      .send(ticketTypePayload((category.body as { id: string }).id))
      .expect(409);

    expect(refusal(response.body).meta).toMatchObject({ limit: 'ticketTypesPerEvent', used: 1 });
  });
});

describe('the team', () => {
  it('counts an open invitation as a place', async () => {
    await setLimit('teamMembers', 2);
    await as(owner, 'post', orgPath('/invitations'))
      .send({ email: `first-${randomUUID()}@example.com`, role: 'finance' })
      .expect(201);

    const response = await as(owner, 'post', orgPath('/invitations'))
      .send({ email: `second-${randomUUID()}@example.com`, role: 'finance' })
      .expect(409);

    expect(refusal(response.body).meta).toMatchObject({ limit: 'teamMembers', used: 2, max: 2 });
  });
});

describe('organisations per account', () => {
  it('lets one account make five, and refuses the sixth', async () => {
    const person = await createAccount(app);

    for (let made = 0; made < 5; made += 1) {
      await createOrganization(app, person);
    }

    const response = await http()
      .post('/v1/organizations')
      .set('Cookie', person.cookie)
      .set('Origin', DASHBOARD_ORIGIN)
      .send({ name: 'One too many', slug: `org-${randomUUID()}`, currency: 'GBP' })
      .expect(409);

    expect(refusal(response.body).meta).toMatchObject({
      limit: 'organizationsPerAccount',
      used: 5,
      max: 5,
    });
  });
});

describe('a daily allowance', () => {
  it('lets concurrent sends use it only up to the limit, and counts what they used', async () => {
    const { OrganizationLimits } = await import('../src/modules/platform-settings/index.js');
    const limits = app.get(OrganizationLimits, { strict: false });

    await setLimit('guestEmailsPerDay', 3);

    const sends = await Promise.allSettled(
      Array.from({ length: 6 }, () =>
        prisma.$transaction((transaction) =>
          limits.consumeDaily(transaction, organizationId, 'guestEmailsPerDay', 1, 3),
        ),
      ),
    );

    expect(sends.filter(({ status }) => status === 'fulfilled')).toHaveLength(3);
    expect(await limitOf('guestEmailsPerDay')).toMatchObject({ limit: 3, used: 3 });
  });

  it('takes a batch whole or not at all', async () => {
    const { OrganizationLimits } = await import('../src/modules/platform-settings/index.js');
    const limits = app.get(OrganizationLimits, { strict: false });

    await setLimit('guestEmailsPerDay', 5);
    await expect(
      prisma.$transaction((transaction) =>
        limits.consumeDaily(transaction, organizationId, 'guestEmailsPerDay', 3, 5),
      ),
    ).rejects.toMatchObject({ code: 'LIMIT_REACHED' });
    expect(await limitOf('guestEmailsPerDay')).toMatchObject({ used: 3 });
  });
});
