import type { INestApplication } from '@nestjs/common';
import {
  poolSchema,
  problemSchema,
  ticketTypeListSchema,
  ticketTypeSchema,
} from '@ticketpulse/contracts';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { PrismaService } from '../src/core/database/prisma.service.js';

import {
  addMember,
  createAccount,
  createOrganization,
  DASHBOARD_ORIGIN,
  type Account,
} from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';

const eventDetails = {
  name: 'Riverside Festival',
  description: '',
  venueName: 'Riverside Park',
  venueAddress: '1 River Road',
  city: 'Bristol',
  timezone: 'Europe/London',
  startsAt: '2027-07-02T15:00:00.000Z',
  endsAt: '2027-07-04T22:00:00.000Z',
};

describe('capacity pools and ticket types', () => {
  let app: INestApplication<App>;
  let owner: Account;
  let organizationId: string;
  let eventId: string;
  let poolId: string;
  let categoryId: string;

  const send = (method: 'post' | 'patch', account: Account, path: string, version?: number) => {
    const call = request(app.getHttpServer())
      [method](path)
      .set('Cookie', account.cookie)
      .set('Origin', DASHBOARD_ORIGIN);

    return version === undefined ? call : call.set('If-Match', String(version));
  };

  const get = (account: Account, path: string) =>
    request(app.getHttpServer()).get(path).set('Cookie', account.cookie);

  const eventPath = (event = eventId, org = organizationId) =>
    `/v1/organizations/${org}/events/${event}`;

  async function createEvent(account: Account, org: string): Promise<string> {
    const response = await send('post', account, `/v1/organizations/${org}/events`)
      .send(eventDetails)
      .expect(201);

    return (response.body as { id: string }).id;
  }

  async function createPool(capacity = 100, event = eventId) {
    const response = await send('post', owner, `${eventPath(event)}/pools`)
      .send({ name: 'General admission', capacity })
      .expect(201);

    return poolSchema.parse(response.body);
  }

  async function createCategory(event = eventId) {
    const response = await send('post', owner, `${eventPath(event)}/ticket-categories`)
      .send({ name: 'General admission', description: '' })
      .expect(201);

    return (response.body as { id: string }).id;
  }

  const ticket = (change: object = {}) => ({
    categoryId,
    name: 'Weekend Pass',
    description: 'All three days.',
    itemType: 'ADMISSION',
    saleMode: 'STANDALONE',
    visibility: 'PUBLIC',
    kind: 'PAID',
    priceMinor: 2000,
    currency: 'GBP',
    ownCapacity: null,
    poolIds: [poolId],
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
    ...change,
  });

  const createTicket = (body: object = ticket()) =>
    send('post', owner, `${eventPath()}/ticket-types`).send(body);

  beforeAll(async () => {
    app = await createHttpApp();
    owner = await createAccount(app);
    organizationId = (await createOrganization(app, owner)).id;
    eventId = await createEvent(owner, organizationId);
    poolId = (await createPool()).id;
    categoryId = await createCategory();
  });

  afterAll(async () => {
    await app.close();
  });

  describe('pools', () => {
    it('starts with everything available', async () => {
      expect(await createPool(250)).toMatchObject({
        capacity: 250,
        held: 0,
        sold: 0,
        available: 250,
        version: 1,
      });
    });

    it.each([
      ['a negative capacity', { name: 'Bad', capacity: -1 }],
      ['a fractional capacity', { name: 'Bad', capacity: 1.5 }],
      ['an enormous capacity', { name: 'Bad', capacity: 1_000_001 }],
      ['a client-set sold count', { name: 'Bad', capacity: 10, sold: 5 }],
    ])('rejects %s', async (_case, body) => {
      await send('post', owner, `${eventPath()}/pools`).send(body).expect(422);
    });

    it('updates capacity, moving the version on', async () => {
      const pool = await createPool();
      const response = await send('patch', owner, `${eventPath()}/pools/${pool.id}`, 1)
        .send({ name: 'Renamed', capacity: 150 })
        .expect(200);

      expect(poolSchema.parse(response.body)).toMatchObject({
        name: 'Renamed',
        capacity: 150,
        version: 2,
      });
    });

    it('refuses a stale edit', async () => {
      const pool = await createPool();
      const path = `${eventPath()}/pools/${pool.id}`;

      await send('patch', owner, path, 1).send({ name: 'First', capacity: 100 }).expect(200);

      const response = await send('patch', owner, path, 1)
        .send({ name: 'Second', capacity: 100 })
        .expect(409);

      expect(problemSchema.parse(response.body).code).toBe('POOL_EDIT_CONFLICT');
    });

    it('requires If-Match', async () => {
      const pool = await createPool();
      const response = await send('patch', owner, `${eventPath()}/pools/${pool.id}`)
        .send({ name: 'Edit', capacity: 100 })
        .expect(428);

      expect(problemSchema.parse(response.body).code).toBe('VERSION_REQUIRED');
    });

    it('refuses to cut capacity below what is already sold or held', async () => {
      const pool = await createPool(100);

      await app.get(PrismaService).inventoryPool.update({
        where: { id: pool.id },
        data: { sold: 60, held: 20 },
      });

      const path = `${eventPath()}/pools/${pool.id}`;
      const response = await send('patch', owner, path, 1)
        .send({ name: 'Too small', capacity: 79 })
        .expect(409);

      expect(problemSchema.parse(response.body).code).toBe('POOL_CAPACITY_TOO_LOW');

      await send('patch', owner, path, 1).send({ name: 'Just fits', capacity: 80 }).expect(200);
    });

    it.each([
      ['oversold', { sold: 101 }],
      ['oversold by holds', { sold: 60, held: 41 }],
      ['a negative sold count', { sold: -1 }],
      ['a negative held count', { held: -1 }],
    ])('refuses %s at the database', async (_case, data) => {
      const pool = await createPool(100);

      await expect(
        app.get(PrismaService).inventoryPool.update({ where: { id: pool.id }, data }),
      ).rejects.toThrow();
    });
  });

  describe('ticket types', () => {
    it('quotes the all-in price, passing the fee on by default', async () => {
      const response = await createTicket().expect(201);

      expect(ticketTypeSchema.parse(response.body)).toMatchObject({
        price: { amountMinor: 2000, currency: 'GBP' },
        buyerPays: { amountMinor: 2065, currency: 'GBP' },
        organiserReceives: { amountMinor: 2000, currency: 'GBP' },
        poolIds: [poolId],
        version: 1,
      });
    });

    it('quotes the event fee mode', async () => {
      const id = await createEvent(owner, organizationId);
      const pool = await createPool(10, id);
      const category = await createCategory(id);

      await app.get(PrismaService).event.update({ where: { id }, data: { feeMode: 'ABSORB' } });

      const response = await send('post', owner, `${eventPath(id)}/ticket-types`)
        .send(ticket({ poolIds: [pool.id], categoryId: category }))
        .expect(201);

      expect(ticketTypeSchema.parse(response.body)).toMatchObject({
        buyerPays: { amountMinor: 2000 },
        organiserReceives: { amountMinor: 1935 },
      });
    });

    it('charges nothing on a free ticket', async () => {
      const response = await createTicket(ticket({ kind: 'FREE', priceMinor: 0 })).expect(201);

      expect(ticketTypeSchema.parse(response.body).buyerPays.amountMinor).toBe(0);
    });

    it('accepts a donation ticket with no minimum', async () => {
      await createTicket(ticket({ kind: 'DONATION', priceMinor: 0 })).expect(201);
    });

    it('can draw from two pools at once', async () => {
      const camping = await createPool(20);
      const response = await createTicket(ticket({ poolIds: [poolId, camping.id] })).expect(201);

      expect(ticketTypeSchema.parse(response.body).poolIds.sort()).toEqual(
        [poolId, camping.id].sort(),
      );
    });

    it.each([
      ['a free ticket with a price', { kind: 'FREE', priceMinor: 100 }, 'priceMinor'],
      ['a paid ticket at zero', { kind: 'PAID', priceMinor: 0 }, 'priceMinor'],
      ['a paid ticket below the minimum', { kind: 'PAID', priceMinor: 49 }, 'priceMinor'],
      ['a negative price', { priceMinor: -100 }, 'priceMinor'],
      ['a fractional price', { priceMinor: 19.99 }, 'priceMinor'],
      ['an enormous price', { priceMinor: 1_000_001 }, 'priceMinor'],
      ['an unsupported currency', { currency: 'USD' }, 'currency'],
      ['nothing to limit it', { poolIds: [] }, 'ownCapacity'],
    ])('rejects %s', async (_case, change, field) => {
      const response = await createTicket(ticket(change)).expect(422);

      expect(problemSchema.parse(response.body)).toMatchObject({
        code: 'VALIDATION_FAILED',
        meta: {
          fields: expect.arrayContaining([expect.objectContaining({ path: field })]) as unknown,
        },
      });
    });

    it('rejects the same pool twice', async () => {
      await createTicket(ticket({ poolIds: [poolId, poolId] })).expect(422);
    });

    it('rejects a client-set all-in price', async () => {
      await createTicket({ ...ticket(), buyerPays: 1 }).expect(422);
    });

    it('refuses a pool from another event of the same organization', async () => {
      const otherEvent = await createEvent(owner, organizationId);
      const otherPool = await createPool(10, otherEvent);
      const response = await createTicket(ticket({ poolIds: [otherPool.id] })).expect(422);

      expect(problemSchema.parse(response.body).code).toBe('POOL_NOT_IN_EVENT');
    });

    it("refuses a link to another event's pool at the database", async () => {
      const created = ticketTypeSchema.parse((await createTicket().expect(201)).body);
      const otherEvent = await createEvent(owner, organizationId);
      const otherPool = await createPool(10, otherEvent);

      await expect(
        app.get(PrismaService).ticketTypePool.create({
          data: {
            ticketTypeId: created.id,
            poolId: otherPool.id,
            eventId,
            organizationId,
          },
        }),
      ).rejects.toThrow();
    });

    it('updates a ticket type and its pools', async () => {
      const created = ticketTypeSchema.parse((await createTicket().expect(201)).body);
      const camping = await createPool(20);
      const response = await send('patch', owner, `${eventPath()}/ticket-types/${created.id}`, 1)
        .send(ticket({ name: 'Day Pass', priceMinor: 3000, poolIds: [camping.id] }))
        .expect(200);

      expect(ticketTypeSchema.parse(response.body)).toMatchObject({
        name: 'Day Pass',
        poolIds: [camping.id],
        buyerPays: { amountMinor: 3080 },
        version: 2,
      });
    });

    it('lets only one of two parallel edits win', async () => {
      const created = ticketTypeSchema.parse((await createTicket().expect(201)).body);
      const path = `${eventPath()}/ticket-types/${created.id}`;
      const responses = await Promise.all([
        send('patch', owner, path, 1).send(ticket({ name: 'One' })),
        send('patch', owner, path, 1).send(ticket({ name: 'Two' })),
      ]);

      expect(responses.map(({ status }) => status).sort((first, second) => first - second)).toEqual(
        [200, 409],
      );
    });

    it('keeps its version and pools when a new pool is rejected', async () => {
      const created = ticketTypeSchema.parse((await createTicket().expect(201)).body);
      const otherEvent = await createEvent(owner, organizationId);
      const otherPool = await createPool(10, otherEvent);

      await send('patch', owner, `${eventPath()}/ticket-types/${created.id}`, 1)
        .send(ticket({ poolIds: [otherPool.id] }))
        .expect(422);

      const response = await get(owner, `${eventPath()}/ticket-types`).expect(200);
      const { items } = ticketTypeListSchema.parse(response.body);

      expect(items.find(({ id }) => id === created.id)).toMatchObject({
        poolIds: [poolId],
        version: 1,
      });
    });
  });

  describe('access', () => {
    it('lets finance read but not change', async () => {
      const member = await createAccount(app);

      await addMember(app, organizationId, member, 'finance');
      await get(member, `${eventPath()}/pools`).expect(200);
      await get(member, `${eventPath()}/ticket-types`).expect(200);
      await send('post', member, `${eventPath()}/pools`)
        .send({ name: 'No', capacity: 1 })
        .expect(403);
      await send('post', member, `${eventPath()}/ticket-types`).send(ticket()).expect(403);
    });

    it('treats a missing or malformed event as missing', async () => {
      const missing = '019a3f0e-0000-7000-8000-000000000000';

      await get(owner, `${eventPath(missing)}/pools`).expect(404);
      await get(owner, `${eventPath('not-a-uuid')}/ticket-types`).expect(404);
      await send('post', owner, `${eventPath(missing)}/pools`)
        .send({ name: 'No', capacity: 1 })
        .expect(404);
    });

    it("can't reach another organization's pools or tickets through its own", async () => {
      const other = await createAccount(app);
      const otherOrg = (await createOrganization(app, other)).id;
      const ownEvent = await createEvent(other, otherOrg);
      const ticketId = ticketTypeSchema.parse((await createTicket().expect(201)).body).id;

      await get(other, `${eventPath(eventId, otherOrg)}/pools`).expect(404);
      await get(other, `${eventPath(eventId, otherOrg)}/ticket-types`).expect(404);

      // A real event of theirs, with an id from the victim.
      await send('patch', other, `${eventPath(ownEvent, otherOrg)}/pools/${poolId}`, 1)
        .send({ name: 'Hijacked', capacity: 1 })
        .expect(404);

      const ownPool = await send('post', other, `${eventPath(ownEvent, otherOrg)}/pools`)
        .send({ name: 'Theirs', capacity: 1 })
        .expect(201);

      await send('patch', other, `${eventPath(ownEvent, otherOrg)}/ticket-types/${ticketId}`, 1)
        .send(ticket({ poolIds: [poolSchema.parse(ownPool.body).id] }))
        .expect(404);

      const response = await send('post', other, `${eventPath(ownEvent, otherOrg)}/ticket-types`)
        .send(ticket({ poolIds: [poolId] }))
        .expect(422);

      expect(problemSchema.parse(response.body).code).toBe('POOL_NOT_IN_EVENT');
    });
  });
});
