import { randomUUID } from 'node:crypto';

import {
  auditListSchema,
  eventSchema,
  membershipListSchema,
  organizationSchema,
  problemSchema,
  type OrganizationOffers,
} from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { PrismaService } from '#core/database/prisma.service.js';

import {
  addMember,
  createAccount,
  createOrganization,
  DASHBOARD_ORIGIN,
  type Account,
} from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';
import { eventPayload } from './support/payloads.js';

/**
 * Decision 670: an organisation says what it offers, tickets, a venue or both, and the dashboard's
 * menus and setup follow it. Every organisation made before venues offers tickets, and ticketing
 * behaves as it did. Tickets can't be switched off while an event is still to come, or its orders
 * would vanish from the menus while buyers can still buy.
 */
let app: INestApplication<App>;
let owner: Account;

const http = () => request(app.getHttpServer());
const org = (organizationId: string, path = '') => `/v1/organizations/${organizationId}${path}`;
const read = (path: string, account = owner) => http().get(path).set('Cookie', account.cookie);
const setOffers = (organizationId: string, offers: OrganizationOffers, account = owner) =>
  http()
    .patch(org(organizationId))
    .set('Cookie', account.cookie)
    .set('Origin', DASHBOARD_ORIGIN)
    .send({ offers });

async function offersOf(organizationId: string): Promise<OrganizationOffers> {
  return organizationSchema.parse((await read(org(organizationId)).expect(200)).body).offers;
}

/** An event in draft, through the API, and then put on sale directly: publishing is tested apart. */
async function eventOnSale(organizationId: string, endsAt = '2030-07-04T22:00:00.000Z') {
  const response = await http()
    .post(org(organizationId, '/events'))
    .set('Cookie', owner.cookie)
    .set('Origin', DASHBOARD_ORIGIN)
    .send(eventPayload({ endsAt, startsAt: '2020-07-02T15:00:00.000Z' }))
    .expect(201);
  const { id } = eventSchema.parse(response.body);
  const prisma = app.get(PrismaService);

  await prisma.event.update({ where: { id }, data: { status: 'PUBLISHED' } });
  await prisma.occurrence.updateMany({
    where: { eventId: id },
    data: { endsAt: new Date(endsAt) },
  });

  return id;
}

beforeAll(async () => {
  app = await createHttpApp();
});

// Each test makes its own organisation, and one account may belong to only so many (decision 496).
beforeEach(async () => {
  owner = await createAccount(app);
});

afterAll(async () => {
  await app.close();
});

describe('what an organisation offers', () => {
  it('is tickets for an organisation that doesn’t say, as every one did before venues', async () => {
    const { id } = await createOrganization(app, owner);

    expect(await offersOf(id)).toBe('TICKETS');
  });

  it('can be a venue from the start, and every membership says so', async () => {
    const response = await http()
      .post('/v1/organizations')
      .set('Cookie', owner.cookie)
      .set('Origin', DASHBOARD_ORIGIN)
      .send({
        name: 'Utsav Party Palace',
        slug: `palace-${randomUUID()}`,
        currency: 'NPR',
        offers: 'VENUE',
      })
      .expect(201);
    const { id, offers } = organizationSchema.parse(response.body);
    const { items } = membershipListSchema.parse(
      (await read('/v1/organizations').expect(200)).body,
    );

    expect(offers).toBe('VENUE');
    expect(items.find((membership) => membership.id === id)?.offers).toBe('VENUE');
  });

  it('refuses anything but tickets, a venue or both', async () => {
    const { id } = await createOrganization(app, owner);
    const response = await http()
      .patch(org(id))
      .set('Cookie', owner.cookie)
      .set('Origin', DASHBOARD_ORIGIN)
      .send({ offers: 'NOTHING' })
      .expect(422);

    expect(problemSchema.parse(response.body).code).toBe('VALIDATION_FAILED');
    expect(await offersOf(id)).toBe('TICKETS');
  });

  it('is changed by the owner and admins, and the change is in the audit log', async () => {
    const { id } = await createOrganization(app, owner);
    const admin = await createAccount(app);

    await addMember(app, id, admin, 'admin');

    await setOffers(id, 'BOTH').expect(200);
    await setOffers(id, 'VENUE', admin).expect(200);
    // Saving what it already is changes nothing, so it records nothing.
    await setOffers(id, 'VENUE').expect(200);

    const { items } = auditListSchema.parse(
      (await read(org(id, '/audit-log?category=SETTINGS')).expect(200)).body,
    );
    const changes = items.filter(({ action }) => action === 'ORGANIZATION_OFFERS_CHANGED');

    expect(changes.map(({ before, after }) => [before?.offers, after?.offers])).toEqual([
      ['BOTH', 'VENUE'],
      ['TICKETS', 'BOTH'],
    ]);
  });

  it.each(['event_manager', 'finance', 'door_staff', 'seller'] as const)(
    'is not changed by %s',
    async (role) => {
      const { id } = await createOrganization(app, owner);
      const member = await createAccount(app);

      await addMember(app, id, member, role);

      await setOffers(id, 'VENUE', member).expect(403);
      expect(await offersOf(id)).toBe('TICKETS');
    },
  );
});

describe('switching tickets off', () => {
  it('is refused while an event is on sale or still to come', async () => {
    const { id } = await createOrganization(app, owner);

    await eventOnSale(id);

    const response = await setOffers(id, 'VENUE').expect(409);

    expect(problemSchema.parse(response.body).code).toBe('TICKETS_STILL_SELLING');
    expect(await offersOf(id)).toBe('TICKETS');
  });

  it('is allowed alongside a venue, since tickets stay on', async () => {
    const { id } = await createOrganization(app, owner);

    await eventOnSale(id);
    await setOffers(id, 'BOTH').expect(200);

    expect(await offersOf(id)).toBe('BOTH');
  });

  it('is allowed once every event is over, or was only ever a draft', async () => {
    const { id } = await createOrganization(app, owner);

    await eventOnSale(id, '2021-07-04T22:00:00.000Z');
    await http()
      .post(org(id, '/events'))
      .set('Cookie', owner.cookie)
      .set('Origin', DASHBOARD_ORIGIN)
      .send(eventPayload())
      .expect(201);
    await setOffers(id, 'VENUE').expect(200);

    expect(await offersOf(id)).toBe('VENUE');
  });
});
