import type { INestApplication } from '@nestjs/common';
import { eventSchema, problemSchema } from '@ticketpulse/contracts';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { PrismaService } from '../src/core/database/prisma.service.js';
import { EventCopyRepository } from '../src/modules/catalog/infrastructure/event-copy.repository.js';
import { imageKey } from '../src/modules/media/domain/image-keys.js';
import { ObjectStorage } from '../src/modules/media/infrastructure/object-storage.js';

import {
  addMember,
  createAccount,
  createOrganization,
  DASHBOARD_ORIGIN,
  type Account,
} from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';

const details = {
  name: 'Riverside Festival 2030',
  summary: 'Three days by the river.',
  description: 'Music and camping.',
  eventType: 'FESTIVAL',
  venueName: 'Riverside Park',
  venueAddress: '1 River Road',
  city: 'Bristol',
  timezone: 'Europe/London',
  minimumAge: 16,
  refundPolicy: 'CUSTOM',
  refundPolicyDetails: 'Ask us.',
  startsAt: '2030-07-02T15:00:00.000Z',
  endsAt: '2030-07-04T22:00:00.000Z',
};

const NEW_START = '2031-07-02T15:00:00.000Z';
const YEAR_SHIFT_MS = Date.parse(NEW_START) - Date.parse(details.startsAt);

describe('duplicating an event', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let owner: Account;
  let finance: Account;
  let organizationId: string;
  let otherOwner: Account;
  let otherOrganizationId: string;

  beforeAll(async () => {
    app = await createHttpApp();
    prisma = app.get(PrismaService);
    owner = await createAccount(app);
    organizationId = (await createOrganization(app, owner)).id;
    finance = await createAccount(app);
    await addMember(app, organizationId, finance, 'finance');
    otherOwner = await createAccount(app);
    otherOrganizationId = (await createOrganization(app, otherOwner)).id;
  });

  afterAll(async () => {
    await app.close();
  });

  const post = (account: Account, path: string) =>
    request(app.getHttpServer())
      .post(path)
      .set('Cookie', account.cookie)
      .set('Origin', DASHBOARD_ORIGIN);

  const eventPath = (id: string, org = organizationId) => `/v1/organizations/${org}/events/${id}`;

  const ticketBody = (categoryId: string, change: object = {}) => ({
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
    ...change,
  });

  /** One of everything that points at something else. */
  async function buildSource() {
    const created = await post(owner, `/v1/organizations/${organizationId}/events`)
      .send(details)
      .expect(201);
    const eventId = eventSchema.parse(created.body).id;
    const path = eventPath(eventId);
    const idOf = (response: request.Response) => (response.body as { id: string }).id;
    const categoryId = idOf(
      await post(owner, `${path}/ticket-categories`)
        .send({ name: 'General', description: 'Entry' })
        .expect(201),
    );
    const poolId = idOf(
      await post(owner, `${path}/pools`).send({ name: 'Site', capacity: 500 }).expect(201),
    );
    const groupId = idOf(
      await post(owner, `${path}/option-groups`)
        .send({
          name: 'T-shirt size',
          description: '',
          type: 'SINGLE_CHOICE',
          scope: 'PER_ITEM',
          isRequired: false,
          isSensitive: false,
          choices: [
            { id: null, name: 'Small', priceChangeMinor: 0, currency: 'GBP', capacity: 40 },
            { id: null, name: 'Large', priceChangeMinor: 200, currency: 'GBP', capacity: null },
          ],
        })
        .expect(201),
    );
    const early = idOf(
      await post(owner, `${path}/ticket-types`)
        .send(
          ticketBody(categoryId, {
            name: 'Early Bird',
            ownCapacity: 50,
            poolIds: [poolId],
            salesStartsAt: '2030-01-01T10:00:00.000Z',
            salesEndsAt: '2030-03-01T10:00:00.000Z',
            validFrom: '2030-07-02T15:00:00.000Z',
            optionGroupIds: [groupId],
          }),
        )
        .expect(201),
    );
    const standard = idOf(
      await post(owner, `${path}/ticket-types`)
        .send(
          ticketBody(categoryId, { name: 'Standard', poolIds: [poolId], releaseAfterId: early }),
        )
        .expect(201),
    );
    const addOn = idOf(
      await post(owner, `${path}/ticket-types`)
        .send(
          ticketBody(categoryId, {
            name: 'Parking',
            itemType: 'PARKING',
            saleMode: 'ADD_ON',
            ownCapacity: 20,
            parentIds: [standard],
          }),
        )
        .expect(201),
    );
    const retired = idOf(
      await post(owner, `${path}/ticket-types`)
        .send(
          ticketBody(categoryId, {
            name: 'Retired',
            ownCapacity: 5,
            optionGroupIds: [groupId],
          }),
        )
        .expect(201),
    );

    await prisma.ticketType.update({ where: { id: retired }, data: { status: 'ARCHIVED' } });
    await prisma.ticketType.update({ where: { id: standard }, data: { releaseAfterId: early } });
    // Sales, so a copy that carried them over would show.
    await prisma.inventoryPool.updateMany({
      where: { eventId },
      data: { sold: 3, held: 1 },
    });

    return { eventId, addOn, retired, early };
  }

  const duplicate = (id: string, body: object = { name: 'Riverside 2031', startsAt: NEW_START }) =>
    post(owner, `${eventPath(id)}/duplicate`).send(body);

  async function copied(id: string) {
    return eventSchema.parse((await duplicate(id).expect(201)).body);
  }

  const contents = (eventId: string) =>
    prisma.event.findUniqueOrThrow({
      where: { id: eventId },
      include: {
        occurrences: true,
        categories: true,
        pools: true,
        ticketTypes: {
          include: { pools: true, parents: true, optionGroups: true },
          orderBy: { position: 'asc' },
        },
        optionGroups: { include: { choices: { orderBy: { position: 'asc' } } } },
      },
    });

  it('makes a draft with a new web address, keeping what the organiser wrote', async () => {
    const { eventId } = await buildSource();

    await prisma.event.update({ where: { id: eventId }, data: { status: 'PUBLISHED' } });

    const copy = await copied(eventId);

    expect(copy).toMatchObject({
      name: 'Riverside 2031',
      status: 'DRAFT',
      summary: details.summary,
      description: details.description,
      eventType: 'FESTIVAL',
      minimumAge: 16,
      refundPolicy: 'CUSTOM',
      refundPolicyDetails: 'Ask us.',
      venueName: details.venueName,
    });
    expect(copy.id).not.toBe(eventId);
  });

  it('moves the end and every ticket date by the same amount', async () => {
    const { eventId } = await buildSource();
    const copy = await copied(eventId);
    const stored = await contents(copy.id);
    const early = stored.ticketTypes.find(({ name }) => name === 'Early Bird');

    expect(copy.startsAt).toBe(NEW_START);
    expect(Date.parse(copy.endsAt)).toBe(Date.parse(details.endsAt) + YEAR_SHIFT_MS);
    expect(early?.salesStartsAt?.getTime()).toBe(
      Date.parse('2030-01-01T10:00:00.000Z') + YEAR_SHIFT_MS,
    );
    expect(early?.salesEndsAt?.getTime()).toBe(
      Date.parse('2030-03-01T10:00:00.000Z') + YEAR_SHIFT_MS,
    );
    expect(early?.validFrom?.getTime()).toBe(
      Date.parse('2030-07-02T15:00:00.000Z') + YEAR_SHIFT_MS,
    );
    expect(early?.validUntil).toBeNull();
  });

  it('starts sales from nothing, keeping capacity', async () => {
    const { eventId } = await buildSource();
    const { pools } = await contents((await copied(eventId)).id);

    expect(pools.find(({ name }) => name === 'Site')).toMatchObject({
      capacity: 500,
      sold: 0,
      held: 0,
    });
    expect(pools.every(({ sold, held }) => sold === 0 && held === 0)).toBe(true);
  });

  it('points everything at the copy, never at the original', async () => {
    const { eventId } = await buildSource();
    const original = await contents(eventId);
    const copy = await contents((await copied(eventId)).id);
    const oldIds = new Set([
      ...original.pools.map(({ id }) => id),
      ...original.ticketTypes.map(({ id }) => id),
      ...original.optionGroups.map(({ id }) => id),
      ...original.categories.map(({ id }) => id),
    ]);
    const pointers = [
      ...copy.ticketTypes.flatMap((ticket) => [
        ticket.categoryId,
        ticket.releaseAfterId,
        ...ticket.pools.map(({ poolId }) => poolId),
        ...ticket.parents.map(({ parentId }) => parentId),
        ...ticket.optionGroups.map(({ groupId }) => groupId),
      ]),
      ...copy.optionGroups.flatMap(({ choices }) => choices.map(({ poolId }) => poolId)),
    ].filter((id) => id !== null);

    expect(pointers.length).toBeGreaterThan(0);
    expect(pointers.filter((id) => oldIds.has(id))).toEqual([]);
  });

  it('keeps releases, add-ons, options and shared stock joined up', async () => {
    const { eventId } = await buildSource();
    const copy = await contents((await copied(eventId)).id);
    const byName = (name: string) => copy.ticketTypes.find((ticket) => ticket.name === name);
    const site = copy.pools.find(({ name }) => name === 'Site');
    const group = copy.optionGroups[0];

    expect(byName('Standard')?.releaseAfterId).toBe(byName('Early Bird')?.id);
    expect(byName('Parking')?.parents.map(({ parentId }) => parentId)).toEqual([
      byName('Standard')?.id,
    ]);
    expect(byName('Early Bird')?.optionGroups.map(({ groupId }) => groupId)).toEqual([group?.id]);
    expect(byName('Standard')?.pools.map(({ poolId }) => poolId)).toEqual([site?.id]);
    // Early Bird draws on the shared pool and its own limit.
    expect(byName('Early Bird')?.pools).toHaveLength(2);
    expect(group?.choices.map(({ name, priceChangeMinor }) => [name, priceChangeMinor])).toEqual([
      ['Small', 0],
      ['Large', 200],
    ]);
    expect(group?.choices[0]?.poolId).not.toBeNull();
    expect(group?.choices[1]?.poolId).toBeNull();
  });

  it('leaves archived tickets and their stock behind', async () => {
    const { eventId } = await buildSource();
    const copy = await contents((await copied(eventId)).id);

    expect(copy.ticketTypes.map(({ name }) => name)).not.toContain('Retired');
    expect(copy.pools.map(({ name }) => name)).not.toContain('Retired');
    // The option it asked comes across, attached only to tickets that did.
    expect(copy.optionGroups).toHaveLength(1);
  });

  it('works from a cancelled or archived event', async () => {
    for (const status of ['CANCELLED', 'ARCHIVED'] as const) {
      const { eventId } = await buildSource();

      await prisma.event.update({ where: { id: eventId }, data: { status } });
      expect((await copied(eventId)).status).toBe('DRAFT');
    }
  });

  it('gives each copy its own image files', async () => {
    const { eventId, early } = await buildSource();
    const storage = app.get(ObjectStorage, { strict: false });
    const image = async (kind: 'EVENT_COVER' | 'TICKET_IMAGE') => {
      const { id } = await prisma.media.create({
        data: { eventId, organizationId, kind, status: 'READY', width: 10, height: 10 },
      });

      await storage.publish(imageKey(organizationId, id), Buffer.from(`file ${kind}`));

      return id;
    };
    const cover = await image('EVENT_COVER');
    const ticketImage = await image('TICKET_IMAGE');

    await prisma.event.update({ where: { id: eventId }, data: { coverImageId: cover } });
    await prisma.ticketType.update({ where: { id: early }, data: { imageId: ticketImage } });

    const copy = await copied(eventId);
    const stored = await contents(copy.id);
    const copiedTicketImage = stored.ticketTypes.find(({ name }) => name === 'Early Bird')?.imageId;

    expect(stored.coverImageId).not.toBeNull();
    expect(stored.coverImageId).not.toBe(cover);
    expect(copiedTicketImage).toBeTruthy();
    expect(copiedTicketImage).not.toBe(ticketImage);
    expect(copy.coverImageUrl).not.toBeNull();
    expect(copy.logoImageUrl).toBeNull();

    const file = await fetch(copy.coverImageUrl ?? '');

    expect(file.status).toBe(200);
    expect(await file.text()).toBe('file EVENT_COVER');
    expect(file.headers.get('content-type')).toBe('image/webp');
  });

  it('skips an image whose upload never finished', async () => {
    const { eventId, early } = await buildSource();
    const { id } = await prisma.media.create({
      data: { eventId, organizationId, kind: 'TICKET_IMAGE', status: 'PENDING' },
    });

    await prisma.ticketType.update({ where: { id: early }, data: { imageId: id } });

    const copy = await contents((await copied(eventId)).id);

    expect(copy.ticketTypes.find(({ name }) => name === 'Early Bird')?.imageId).toBeNull();
  });

  it('leaves nothing behind if the copy fails halfway', async () => {
    const { eventId } = await buildSource();
    const before = await prisma.event.count({ where: { organizationId } });
    const repository = app.get(EventCopyRepository, { strict: false });
    const failing = vi
      .spyOn(repository as unknown as { copyOptions: () => Promise<void> }, 'copyOptions')
      .mockRejectedValueOnce(new Error('disk full'));

    await duplicate(eventId).expect(500);
    failing.mockRestore();

    expect(await prisma.event.count({ where: { organizationId } })).toBe(before);
  });

  it('finds a free web address when the name is taken', async () => {
    const { eventId } = await buildSource();
    const body = { name: `Same Name ${crypto.randomUUID()}`, startsAt: NEW_START };
    const first = eventSchema.parse((await duplicate(eventId, body).expect(201)).body);
    const second = eventSchema.parse((await duplicate(eventId, body).expect(201)).body);

    expect(second.slug).not.toBe(first.slug);
  });

  it('refuses a start in the past, and needs a name', async () => {
    const { eventId } = await buildSource();
    const past = await duplicate(eventId, {
      name: 'Too late',
      startsAt: '2020-01-01T10:00:00.000Z',
    }).expect(422);

    expect(problemSchema.parse(past.body).code).toBe('EVENT_START_IN_PAST');
    await duplicate(eventId, { name: ' ', startsAt: NEW_START }).expect(422);
  });

  it('lets only editors copy, and treats another organization as missing', async () => {
    const { eventId } = await buildSource();
    const body = { name: 'Copy', startsAt: NEW_START };

    await post(finance, `${eventPath(eventId)}/duplicate`)
      .send(body)
      .expect(403);
    await post(otherOwner, `${eventPath(eventId)}/duplicate`)
      .send(body)
      .expect(404);
    await post(otherOwner, `${eventPath(eventId, otherOrganizationId)}/duplicate`)
      .send(body)
      .expect(404);
  });
});
