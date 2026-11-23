import { randomUUID } from 'node:crypto';

import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { PrismaService } from '#core/database/prisma.service.js';

import { SalesMoments } from '../src/modules/catalog/application/sales-moments.service.js';
import { SalesPushesHandler } from '../src/modules/catalog/application/sales-pushes.handler.js';
import { PoolsService } from '../src/modules/inventory/index.js';
import type { OutgoingPush } from '../src/modules/notifications/index.js';
import { ORDER_PAID_TOPIC, OrdersRepository } from '../src/modules/orders/index.js';

import {
  addMember,
  anyAddress,
  connectPayouts,
  createAccount,
  createOrganization,
  type Account,
} from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';
import { assertOwnDatabase, useOwnDatabase } from './support/database.js';
import { DoorDesk, type DoorEvent } from './support/door-desk.js';
import { NO_REGISTRY } from './support/handlers.js';
import { PushDesk, pushesTo } from './support/push-desk.js';

/**
 * An organiser's pushes (decision 1016): an event's first sale, a ticket selling out and a new
 * issue, each to the roles that act on it, and of the roles scoped to events only to the people
 * on that event (ADR 0003), never to a manager or door staff working another.
 *
 * Its own database, so nobody else's sales are counted as this event's first.
 */
let app: INestApplication<App>;
let dropDatabase: () => Promise<void>;
let owner: Account;
let organizationId: string;
let event: DoorEvent;
let admin: Account;
let finance: Account;
let onManager: Account;
let offManager: Account;
let onDoor: Account;
let offDoor: Account;

const desk = new DoorDesk({
  app: () => app,
  owner: () => owner,
  organizationId: () => organizationId,
});
const pushDesk = new PushDesk(() => app);

/** Runs the worker's handler for each order paid since the last, then delivers what it wrote. */
async function afterPaid(): Promise<OutgoingPush[]> {
  const prisma = app.get(PrismaService);
  const paid = await prisma.outboxEvent.findMany({
    where: { topic: ORDER_PAID_TOPIC },
    orderBy: { createdAt: 'asc' },
  });
  const strict = { strict: false };
  const handler = new SalesPushesHandler(
    NO_REGISTRY,
    new SalesMoments(app.get(OrdersRepository, strict), app.get(PoolsService, strict)),
    prisma,
  );

  await prisma.outboxEvent.deleteMany({ where: { id: { in: paid.map(({ id }) => id) } } });

  for (const { payload } of paid) {
    await handler.handle(payload);
  }

  return pushDesk.deliver();
}

/** What each person's phones were told, by title. */
const titlesFor = (pushes: readonly OutgoingPush[], people: readonly Account[]) =>
  people.map((person) => pushesTo(pushes, person).map(({ title }) => title));

beforeAll(async () => {
  dropDatabase = await useOwnDatabase('sales_pushes');
  app = await createHttpApp();
  await assertOwnDatabase(app, 'sales_pushes');
  owner = await createAccount(app);
  ({ id: organizationId } = await createOrganization(app, owner));
  await connectPayouts(app, organizationId);
  event = await desk.event('Dhun Nights', 2);
  admin = await createAccount(app);
  finance = await createAccount(app);
  onManager = await createAccount(app);
  offManager = await createAccount(app);
  onDoor = await createAccount(app);
  offDoor = await createAccount(app);
  await addMember(app, organizationId, admin, 'admin');
  await addMember(app, organizationId, finance, 'finance');
  await addMember(app, organizationId, onManager, 'event_manager');
  await addMember(app, organizationId, offManager, 'event_manager');
  await addMember(app, organizationId, onDoor, 'door_staff');
  await addMember(app, organizationId, offDoor, 'door_staff');

  for (const person of [onManager, onDoor]) {
    await desk
      .send('put', `/events/${event.id}/staff/${person.id}`)
      .send({ gateIds: [] })
      .expect(200);
  }

  for (const person of [owner, admin, finance, onManager, offManager, onDoor, offDoor]) {
    await pushDesk.register(person).expect(200);
  }

  await pushDesk.deliver();
});

afterAll(async () => {
  await app.close();
  await dropDatabase();
});

describe('an event’s first sale', () => {
  it('is pushed to those who read its orders, and of its managers only those on it', async () => {
    await desk.ticket(event);

    const pushes = await afterPaid();

    for (const person of [owner, admin, finance, onManager]) {
      expect(pushesTo(pushes, person)).toMatchObject([
        {
          title: 'First sale',
          body: 'Dhun Nights has sold its first ticket.',
          data: { userId: person.id, organizationId, path: `/event/${event.id}` },
        },
      ]);
    }

    expect(titlesFor(pushes, [offManager, onDoor, offDoor])).toEqual([[], [], []]);
  });
});

describe('a ticket selling out', () => {
  it('is pushed as its last place sells, once, to those who change its tickets', async () => {
    await desk.ticket(event);

    const pushes = await afterPaid();

    for (const person of [owner, admin, onManager]) {
      expect(pushesTo(pushes, person)).toMatchObject([
        {
          title: 'Sold out',
          body: 'Entry has sold out at Dhun Nights.',
          data: { path: `/event/${event.id}` },
        },
      ]);
    }

    // The second sale is no one's first, and finance changes no tickets.
    expect(titlesFor(pushes, [finance, offManager, onDoor, offDoor])).toEqual([[], [], [], []]);
  });
});

describe('a new issue', () => {
  it('is pushed to those who work issues, and of the event’s people only those on it', async () => {
    await request(app.getHttpServer())
      .post(`/v1/events/${event.slug}/issues`)
      .set('X-Forwarded-For', anyAddress())
      .send({
        kind: 'LOST_ITEM',
        summary: 'Lost a blue rucksack',
        details: 'It has a laptop inside.',
        item: 'Blue rucksack',
        location: 'Main stage bar',
        when: 'About 9pm',
        name: 'Ada Byron',
        email: `ada-${randomUUID()}@example.com`,
        phone: '',
      })
      .expect(201);

    const pushes = await pushDesk.deliver();
    const issue = await app
      .get(PrismaService)
      .issue.findFirstOrThrow({ where: { eventId: event.id } });

    for (const person of [owner, admin, onManager, onDoor]) {
      expect(pushesTo(pushes, person)).toMatchObject([
        {
          title: 'New issue',
          body: 'Lost something at Dhun Nights. Open it to reply.',
          data: { path: `/issue/${issue.id}` },
        },
      ]);
    }

    // Nothing in a push names the reporter or how to reach them (decision 1001).
    expect(JSON.stringify(pushes)).not.toContain('Ada');
    expect(titlesFor(pushes, [finance, offManager, offDoor])).toEqual([[], [], []]);
  });
});
