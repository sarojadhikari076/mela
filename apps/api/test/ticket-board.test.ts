import { randomUUID } from 'node:crypto';

import {
  attentionListSchema,
  categoryListSchema,
  categorySchema,
  poolListSchema,
  problemSchema,
  ticketBoardOrderSchema,
  ticketTypeListSchema,
  ticketTypeSchema,
} from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { PrismaService } from '#core/database/prisma.service.js';

import {
  addMember,
  assignToEvent,
  createAccount,
  createOrganization,
  DASHBOARD_ORIGIN,
  type Account,
} from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';
import { eventPayload, ticketTypePayload, type TicketTypePayload } from './support/payloads.js';

const eventDetails = eventPayload({ description: '' });

/** One place sold of a ticket, as an order, without a checkout. */
async function sellOne(prisma: PrismaService, eventId: string, ticketTypeId: string) {
  const event = await prisma.event.findUniqueOrThrow({ where: { id: eventId } });
  const order = await prisma.order.create({
    data: {
      organizationId: event.organizationId,
      eventId,
      checkoutId: randomUUID(),
      code: `ML-${randomUUID().slice(0, 6).toUpperCase()}`,
      status: 'PAID',
      firstName: 'Ada',
      lastName: 'Byron',
      email: 'ada@example.com',
      subtotalMinor: 2500,
      discountMinor: 0,
      buyerFeeMinor: 0,
      vatMinor: 0,
      totalMinor: 2500,
      platformFeeMinor: 0,
      currency: event.currency,
      feeMode: 'PASS_ON',
      vatRateBp: 0,
      pricingVersion: 1,
      paidAt: new Date(),
    },
  });

  await prisma.orderItem.create({
    data: {
      organizationId: order.organizationId,
      eventId: order.eventId,
      orderId: order.id,
      ticketTypeId,
      nameSnapshot: 'Weekend Pass',
      itemType: 'ADMISSION',
      unitPriceMinor: 2500,
      quantity: 1,
      discountMinor: 0,
      buyerFeeMinor: 0,
      vatRateBp: 0,
    },
  });
}

describe('the ticket board', () => {
  let app: INestApplication<App>;
  let owner: Account;
  let organizationId: string;
  let eventId: string;
  let categoryId: string;
  let otherCategoryId: string;

  const send = (
    method: 'post' | 'patch' | 'put' | 'delete',
    account: Account,
    path: string,
    version?: number,
  ) => {
    const call = request(app.getHttpServer())
      [method](path)
      .set('Cookie', account.cookie)
      .set('Origin', DASHBOARD_ORIGIN);

    return version === undefined ? call : call.set('If-Match', String(version));
  };

  const eventPath = (event = eventId, org = organizationId) =>
    `/v1/organizations/${org}/events/${event}`;

  const ticket = (change: Partial<TicketTypePayload> = {}) => ticketTypePayload(categoryId, change);

  async function createCategory(name: string, event = eventId) {
    const response = await send('post', owner, `${eventPath(event)}/ticket-categories`)
      .send({ name, description: '' })
      .expect(201);

    return categorySchema.parse(response.body);
  }

  async function createTicket(change: object = {}) {
    const response = await send('post', owner, `${eventPath()}/ticket-types`)
      .send(ticket(change))
      .expect(201);

    return ticketTypeSchema.parse(response.body);
  }

  async function listTickets() {
    const response = await request(app.getHttpServer())
      .get(`${eventPath()}/ticket-types`)
      .set('Cookie', owner.cookie)
      .expect(200);

    return ticketTypeListSchema.parse(response.body).items;
  }

  const move = (id: string, category: string, before: string | null = null) =>
    send('post', owner, `${eventPath()}/ticket-types/${id}/move`).send({
      categoryId: category,
      beforeTicketTypeId: before,
    });

  async function order(category = categoryId) {
    const tickets = await listTickets();

    return tickets.filter((row) => row.categoryId === category).map(({ name }) => name);
  }

  async function newEvent(): Promise<string> {
    const response = await send('post', owner, `/v1/organizations/${organizationId}/events`)
      .send(eventDetails)
      .expect(201);

    return (response.body as { id: string }).id;
  }

  beforeAll(async () => {
    app = await createHttpApp();
    owner = await createAccount(app);
    organizationId = (await createOrganization(app, owner)).id;
  });

  beforeEach(async () => {
    eventId = await newEvent();
    categoryId = (await createCategory('General admission')).id;
    otherCategoryId = (await createCategory('Merchandise')).id;
  });

  afterAll(async () => {
    await app.close();
  });

  describe('categories', () => {
    it('adds new categories last', async () => {
      await createCategory('Parking');

      const response = await request(app.getHttpServer())
        .get(`${eventPath()}/ticket-categories`)
        .set('Cookie', owner.cookie)
        .expect(200);

      expect(categoryListSchema.parse(response.body).items.map(({ name }) => name)).toEqual([
        'General admission',
        'Merchandise',
        'Parking',
      ]);
    });

    it('adds a starter set after anything already there', async () => {
      const response = await send('post', owner, `${eventPath()}/ticket-categories/starter`)
        .send({ starter: 'GIG' })
        .expect(201);

      expect(categoryListSchema.parse(response.body).items.map(({ name }) => name)).toEqual([
        'Tickets',
        'Merchandise',
        'Access',
      ]);
    });

    it('reorders, and keeps anything the caller did not know about at the end', async () => {
      const parking = await createCategory('Parking');
      const response = await send('put', owner, `${eventPath()}/ticket-categories/order`)
        .send({ categoryIds: [parking.id, categoryId] })
        .expect(200);

      expect(categoryListSchema.parse(response.body).items.map(({ name }) => name)).toEqual([
        'Parking',
        'General admission',
        'Merchandise',
      ]);
    });

    it("refuses to reorder another event's category", async () => {
      const elsewhere = await newEvent();
      const { id } = await createCategory('Elsewhere', elsewhere);

      await send('put', owner, `${eventPath()}/ticket-categories/order`)
        .send({ categoryIds: [id] })
        .expect(404);
    });

    it('renames with a version, and refuses a stale edit', async () => {
      const path = `${eventPath()}/ticket-categories/${categoryId}`;

      await send('patch', owner, path, 1).send({ name: 'Passes', description: '' }).expect(200);

      const response = await send('patch', owner, path, 1)
        .send({ name: 'Other', description: '' })
        .expect(409);

      expect(problemSchema.parse(response.body).code).toBe('CATEGORY_EDIT_CONFLICT');
    });

    it('only deletes an empty category', async () => {
      const { id } = await createTicket();
      const path = `${eventPath()}/ticket-categories/${categoryId}`;
      const response = await send('delete', owner, path).expect(409);

      expect(problemSchema.parse(response.body).code).toBe('CATEGORY_NOT_EMPTY');

      await move(id, otherCategoryId).expect(200);
      await send('delete', owner, path).expect(204);
    });
  });

  describe('moving cards', () => {
    it('puts new tickets at the end of their category', async () => {
      await createTicket({ name: 'A' });
      await createTicket({ name: 'B' });

      expect(await order()).toEqual(['A', 'B']);
    });

    it('moves up and down within a category', async () => {
      const a = await createTicket({ name: 'A' });
      const b = await createTicket({ name: 'B' });
      const c = await createTicket({ name: 'C' });

      await move(c.id, categoryId, a.id).expect(200);
      expect(await order()).toEqual(['C', 'A', 'B']);

      await move(c.id, categoryId, b.id).expect(200);
      expect(await order()).toEqual(['A', 'C', 'B']);

      await move(c.id, categoryId).expect(200);
      expect(await order()).toEqual(['A', 'B', 'C']);
    });

    it('moves between categories, and says where everything landed', async () => {
      const a = await createTicket({ name: 'A' });
      const b = await createTicket({ name: 'B' });
      const c = await createTicket({ name: 'C', categoryId: otherCategoryId });
      const response = await move(a.id, otherCategoryId, c.id).expect(200);

      expect(ticketBoardOrderSchema.parse(response.body).categories).toEqual([
        { id: categoryId, ticketTypeIds: [b.id] },
        { id: otherCategoryId, ticketTypeIds: [a.id, c.id] },
      ]);
    });

    it('moves into an empty category', async () => {
      const a = await createTicket({ name: 'A' });

      await move(a.id, otherCategoryId).expect(200);
      expect(await order(otherCategoryId)).toEqual(['A']);
    });

    it("doesn't change the version, so a card can move while it's being edited", async () => {
      const a = await createTicket({ name: 'A' });

      await move(a.id, categoryId).expect(200);
      await send('patch', owner, `${eventPath()}/ticket-types/${a.id}`, a.version)
        .send(ticket({ name: 'Edited' }))
        .expect(200);
    });

    it('still works when the card it should land before has gone elsewhere', async () => {
      const a = await createTicket({ name: 'A' });
      const b = await createTicket({ name: 'B', categoryId: otherCategoryId });

      await move(a.id, categoryId, b.id).expect(200);
      expect(await order()).toEqual(['A']);
    });

    it('ends up with one consistent order after parallel moves', async () => {
      const tickets = await Promise.all(
        ['A', 'B', 'C', 'D', 'E', 'F'].map((name) => createTicket({ name })),
      );

      await Promise.all(tickets.map(({ id }) => move(id, otherCategoryId).expect(200)));

      const moved = await prismaPositions(otherCategoryId);

      expect(moved).toHaveLength(6);
      expect(new Set(moved).size).toBe(6);
    });

    it('refuses a category from another event', async () => {
      const a = await createTicket();
      const elsewhere = await newEvent();
      const { id } = await createCategory('Elsewhere', elsewhere);
      const response = await move(a.id, id).expect(404);

      expect(problemSchema.parse(response.body).code).toBe('CATEGORY_NOT_FOUND');
      expect(await order()).toHaveLength(1);
    });

    it("refuses a card that doesn't exist, without changing anything", async () => {
      const a = await createTicket();

      await move('01900000-0000-7000-8000-000000000000', categoryId).expect(404);
      expect(await order()).toEqual([a.name]);
    });

    it("can't be pointed at another event's category at the database", async () => {
      const a = await createTicket();
      const elsewhere = await newEvent();
      const { id } = await createCategory('Elsewhere', elsewhere);

      await expect(
        app.get(PrismaService).ticketType.update({ where: { id: a.id }, data: { categoryId: id } }),
      ).rejects.toThrow();
    });
  });

  async function prismaPositions(category: string) {
    const rows = await app
      .get(PrismaService)
      .ticketType.findMany({ where: { categoryId: category }, select: { position: true } });

    return rows.map(({ position }) => position);
  }

  describe('stock', () => {
    it('gives a ticket its own limit without listing it as a shared pool', async () => {
      const created = await createTicket({ ownCapacity: 250 });

      expect(created).toMatchObject({
        ownCapacity: 250,
        poolIds: [],
        stock: { capacity: 250, available: 250, sold: 0, held: 0 },
      });

      const response = await request(app.getHttpServer())
        .get(`${eventPath()}/pools`)
        .set('Cookie', owner.cookie)
        .expect(200);

      expect(poolListSchema.parse(response.body).items).toEqual([]);
    });

    it('limits a ticket by the tightest of its own limit and a shared pool', async () => {
      const response = await send('post', owner, `${eventPath()}/pools`)
        .send({ name: 'Site', capacity: 5000 })
        .expect(201);
      const site = (response.body as { id: string }).id;
      const created = await createTicket({ ownCapacity: 200, poolIds: [site] });

      expect(created.stock).toMatchObject({ capacity: 200, available: 200 });

      await app.get(PrismaService).inventoryPool.update({
        where: { id: site },
        data: { sold: 4950 },
      });

      const [row] = await listTickets();

      expect(row?.stock).toMatchObject({ capacity: 5000, available: 50, sold: 4950 });
    });

    it('changes its own limit on edit, but not below what is sold', async () => {
      const created = await createTicket({ ownCapacity: 100 });
      const path = `${eventPath()}/ticket-types/${created.id}`;
      const edited = await send('patch', owner, path, 1)
        .send(ticket({ ownCapacity: 150 }))
        .expect(200);

      expect(ticketTypeSchema.parse(edited.body).ownCapacity).toBe(150);

      const prisma = app.get(PrismaService);
      const { poolId } = await prisma.ticketTypePool.findFirstOrThrow({
        where: { ticketTypeId: created.id },
      });

      await prisma.inventoryPool.update({ where: { id: poolId }, data: { sold: 120 } });

      const response = await send('patch', owner, path, 2)
        .send(ticket({ ownCapacity: 119 }))
        .expect(409);

      expect(problemSchema.parse(response.body).code).toBe('POOL_CAPACITY_TOO_LOW');
      expect((await listTickets())[0]).toMatchObject({ ownCapacity: 150, version: 2 });
    });

    it('swaps its own limit for a shared pool only while nothing is sold', async () => {
      const pool = await send('post', owner, `${eventPath()}/pools`)
        .send({ name: 'Site', capacity: 500 })
        .expect(201);
      const site = (pool.body as { id: string }).id;
      const created = await createTicket({ ownCapacity: 100 });
      const edited = await send('patch', owner, `${eventPath()}/ticket-types/${created.id}`, 1)
        .send(ticket({ ownCapacity: null, poolIds: [site] }))
        .expect(200);

      expect(ticketTypeSchema.parse(edited.body)).toMatchObject({
        ownCapacity: null,
        poolIds: [site],
        stock: { capacity: 500 },
      });
    });

    it('keeps which pools a sold ticket draws on, and lets its limit still change', async () => {
      const created = await createTicket();
      await sellOne(app.get(PrismaService), eventId, created.id);

      // Moving it onto a shared pool would leave its sale counted where it no longer draws...
      const pool = await send('post', owner, `${eventPath()}/pools`)
        .send({ name: 'Field', capacity: 500 })
        .expect(201);
      const path = `${eventPath()}/ticket-types/${created.id}`;
      const refused = await send('patch', owner, path, created.version)
        .send(ticket({ ownCapacity: null, poolIds: [(pool.body as { id: string }).id] }))
        .expect(409);

      expect(problemSchema.parse(refused.body).code).toBe('TICKET_POOLS_LOCKED');

      // ...while its own limit can still change, as can anything else about it.
      await send('patch', owner, path, created.version)
        .send(ticket({ ownCapacity: 200 }))
        .expect(200);
    });

    it("can't draw on another ticket's own limit", async () => {
      const created = await createTicket();
      const prisma = app.get(PrismaService);
      const { poolId } = await prisma.ticketTypePool.findFirstOrThrow({
        where: { ticketTypeId: created.id },
      });
      const response = await send('post', owner, `${eventPath()}/ticket-types`)
        .send(ticket({ poolIds: [poolId] }))
        .expect(422);

      expect(problemSchema.parse(response.body).code).toBe('POOL_NOT_IN_EVENT');
    });
  });

  describe('selling rules', () => {
    it('stores a sales window and entry window, and validates their order', async () => {
      const created = await createTicket({
        salesStartsAt: '2030-01-01T09:00:00.000Z',
        salesEndsAt: '2030-06-01T09:00:00+01:00',
        validFrom: '2030-07-03T09:00:00.000Z',
        validUntil: '2030-07-03T23:00:00.000Z',
      });

      expect(created).toMatchObject({
        salesStartsAt: '2030-01-01T09:00:00.000Z',
        salesEndsAt: '2030-06-01T08:00:00.000Z',
        validFrom: '2030-07-03T09:00:00.000Z',
      });

      await send('post', owner, `${eventPath()}/ticket-types`)
        .send(
          ticket({
            salesStartsAt: '2030-02-01T09:00:00.000Z',
            salesEndsAt: '2030-01-01T09:00:00.000Z',
          }),
        )
        .expect(422);
    });

    it.each([
      ['a maximum below the minimum', { minPerOrder: 5, maxPerOrder: 2 }, 'maxPerOrder'],
      ['no quantity', { minPerOrder: 0 }, 'minPerOrder'],
      ['a parent limit on a ticket sold alone', { maxPerParent: 1 }, 'maxPerParent'],
      ['an impossible age', { minimumAge: 200 }, 'minimumAge'],
      ['nothing to limit it', { ownCapacity: null, poolIds: [] }, 'ownCapacity'],
    ])('rejects %s', async (_case, change, field) => {
      const response = await send('post', owner, `${eventPath()}/ticket-types`)
        .send(ticket(change))
        .expect(422);

      expect(problemSchema.parse(response.body)).toMatchObject({
        code: 'VALIDATION_FAILED',
        meta: {
          fields: expect.arrayContaining([expect.objectContaining({ path: field })]) as unknown,
        },
      });
    });

    it('shows ready on a draft event, and paused or archived when told to', async () => {
      const created = await createTicket();

      expect(created.salesState).toBe('READY');

      const status = (value: string) =>
        send('post', owner, `${eventPath()}/ticket-types/${created.id}/status`)
          .send({ status: value })
          .expect(200);

      expect(ticketTypeSchema.parse((await status('PAUSED')).body).salesState).toBe('PAUSED');
      expect(ticketTypeSchema.parse((await status('ARCHIVED')).body).salesState).toBe('ARCHIVED');
      expect(ticketTypeSchema.parse((await status('ACTIVE')).body).salesState).toBe('READY');
    });

    it('holds a release back until the earlier ticket sells out', async () => {
      const early = await createTicket({ name: 'Early', ownCapacity: 10 });
      const standard = await createTicket({ name: 'Standard', releaseAfterId: early.id });

      expect(standard.salesState).toBe('WAITING_FOR_RELEASE');

      const prisma = app.get(PrismaService);
      const { poolId } = await prisma.ticketTypePool.findFirstOrThrow({
        where: { ticketTypeId: early.id },
      });

      await prisma.inventoryPool.update({ where: { id: poolId }, data: { sold: 10 } });

      const tickets = await listTickets();

      expect(tickets.find(({ id }) => id === early.id)?.salesState).toBe('SOLD_OUT');
      expect(tickets.find(({ id }) => id === standard.id)?.salesState).toBe('READY');
    });

    it('refuses a release loop', async () => {
      const first = await createTicket({ name: 'First' });
      const second = await createTicket({ name: 'Second', releaseAfterId: first.id });
      const response = await send('patch', owner, `${eventPath()}/ticket-types/${first.id}`, 1)
        .send(ticket({ name: 'First', releaseAfterId: second.id }))
        .expect(422);

      expect(problemSchema.parse(response.body).code).toBe('INVALID_RELEASE');
    });

    it('attaches an add-on to the tickets it can be bought with', async () => {
      const pass = await createTicket({ name: 'Pass' });
      const addOn = await createTicket({
        name: 'Personal assistant',
        saleMode: 'ADD_ON',
        kind: 'FREE',
        priceMinor: 0,
        maxPerParent: 1,
        parentIds: [pass.id],
      });

      expect(addOn).toMatchObject({ saleMode: 'ADD_ON', maxPerParent: 1, parentIds: [pass.id] });

      const response = await send('post', owner, `${eventPath()}/ticket-types`)
        .send(ticket({ saleMode: 'ADD_ON', parentIds: [addOn.id] }))
        .expect(422);

      expect(problemSchema.parse(response.body).code).toBe('INVALID_ADD_ON_PARENT');
    });

    it("won't turn a ticket with add-ons into an add-on itself", async () => {
      const pass = await createTicket({ name: 'Pass' });

      await createTicket({ saleMode: 'ADD_ON', parentIds: [pass.id] });

      const response = await send('patch', owner, `${eventPath()}/ticket-types/${pass.id}`, 1)
        .send(ticket({ name: 'Pass', saleMode: 'ADD_ON' }))
        .expect(422);

      expect(problemSchema.parse(response.body).code).toBe('INVALID_ADD_ON_PARENT');
    });

    it('duplicates as a draft, with its own separate limit', async () => {
      const original = await createTicket({ name: 'Tier 1', ownCapacity: 40 });
      const response = await send(
        'post',
        owner,
        `${eventPath()}/ticket-types/${original.id}/duplicate`,
      ).expect(201);
      const copy = ticketTypeSchema.parse(response.body);

      expect(copy).toMatchObject({
        name: 'Tier 1 (copy)',
        status: 'DRAFT',
        salesState: 'DRAFT',
        ownCapacity: 40,
      });

      const prisma = app.get(PrismaService);
      const links = await prisma.ticketTypePool.findMany({
        where: { ticketTypeId: { in: [original.id, copy.id] } },
      });

      expect(new Set(links.map(({ poolId }) => poolId)).size).toBe(2);
    });
  });

  describe('what needs attention', () => {
    const attention = async (account = owner) => {
      const response = await request(app.getHttpServer())
        .get(`/v1/organizations/${organizationId}/attention`)
        .set('Cookie', account.cookie)
        .expect(200);

      return attentionListSchema
        .parse(response.body)
        .items.filter((item) => item.eventId === eventId);
    };

    it('only looks at published events, and clears itself when resolved', async () => {
      const prisma = app.get(PrismaService);
      const { id } = await createTicket({ name: 'Nearly gone', ownCapacity: 10 });
      const { poolId } = await prisma.ticketTypePool.findFirstOrThrow({
        where: { ticketTypeId: id },
      });

      await prisma.inventoryPool.update({ where: { id: poolId }, data: { sold: 9 } });
      expect(await attention()).toEqual([]);

      await prisma.event.update({ where: { id: eventId }, data: { status: 'PUBLISHED' } });
      expect(await attention()).toMatchObject([
        { kind: 'LOW_STOCK', ticketName: 'Nearly gone', available: 1 },
      ]);

      await prisma.inventoryPool.update({ where: { id: poolId }, data: { capacity: 100 } });
      expect(await attention()).toEqual([]);
    });

    it("doesn't show another organization's tickets", async () => {
      const prisma = app.get(PrismaService);

      await createTicket({ name: 'Paused one' }).then(({ id }) =>
        send('post', owner, `${eventPath()}/ticket-types/${id}/status`)
          .send({ status: 'PAUSED' })
          .expect(200),
      );
      await prisma.event.update({ where: { id: eventId }, data: { status: 'PUBLISHED' } });

      expect(await attention()).toHaveLength(1);

      const stranger = await createAccount(app);

      await request(app.getHttpServer())
        .get(`/v1/organizations/${organizationId}/attention`)
        .set('Cookie', stranger.cookie)
        .expect(404);
    });
  });

  describe('access', () => {
    it('lets door staff read but not rearrange', async () => {
      const door = await createAccount(app);
      const { id } = await createTicket();

      await addMember(app, organizationId, door, 'door_staff');
      await assignToEvent(app, organizationId, eventId, door);
      await request(app.getHttpServer())
        .get(`${eventPath()}/ticket-categories`)
        .set('Cookie', door.cookie)
        .expect(200);
      await send('post', door, `${eventPath()}/ticket-types/${id}/move`)
        .send({ categoryId, beforeTicketTypeId: null })
        .expect(403);
      await send('put', door, `${eventPath()}/ticket-categories/order`)
        .send({ categoryIds: [categoryId] })
        .expect(403);
      await send('post', door, `${eventPath()}/ticket-types/${id}/status`)
        .send({ status: 'PAUSED' })
        .expect(403);
    });

    it("can't reach another organization's board", async () => {
      const stranger = await createAccount(app);
      const { id } = await createTicket();

      await request(app.getHttpServer())
        .post(`${eventPath()}/ticket-types/${id}/move`)
        .set('Cookie', stranger.cookie)
        .set('Origin', DASHBOARD_ORIGIN)
        .send({ categoryId, beforeTicketTypeId: null })
        .expect(404);
    });
  });
});
