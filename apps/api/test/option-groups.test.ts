import { randomUUID } from 'node:crypto';

import type { INestApplication } from '@nestjs/common';
import {
  MAX_OPTION_GROUPS_PER_EVENT,
  optionGroupListSchema,
  optionGroupSchema,
  poolListSchema,
  problemSchema,
  ticketTypeListSchema,
  ticketTypeSchema,
  type OptionGroupView,
} from '@ticketpulse/contracts';
import { ClsService } from 'nestjs-cls';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { PrismaService } from '../src/core/database/prisma.service.js';
import { TenantContext } from '../src/core/tenancy/tenant-context.js';
import { HoldsService } from '../src/modules/inventory/index.js';

import {
  addMember,
  assignToEvent,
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
  startsAt: '2030-07-02T15:00:00.000Z',
  endsAt: '2030-07-04T22:00:00.000Z',
};

const choice = (name: string, change: object = {}) => ({
  id: null,
  name,
  priceChangeMinor: 0,
  currency: 'GBP',
  capacity: null,
  ...change,
});

const sizes = (change: object = {}) => ({
  name: 'T-shirt size',
  description: '',
  type: 'SINGLE_CHOICE',
  scope: 'PER_ITEM',
  isRequired: false,
  isSensitive: false,
  choices: [choice('Small', { capacity: 10 }), choice('Large', { priceChangeMinor: 200 })],
  ...change,
});

describe('option groups', () => {
  let app: INestApplication<App>;
  let owner: Account;
  let organizationId: string;
  let eventId: string;
  let categoryId: string;

  const db = () => app.get(PrismaService);

  const send = (
    method: 'post' | 'patch' | 'delete',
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

  const groupPath = (id: string) => `${eventPath()}/option-groups/${id}`;

  async function createGroup(change: object = {}, event = eventId) {
    const response = await send('post', owner, `${eventPath(event)}/option-groups`)
      .send(sizes(change))
      .expect(201);

    return optionGroupSchema.parse(response.body);
  }

  async function listGroups() {
    const response = await request(app.getHttpServer())
      .get(`${eventPath()}/option-groups`)
      .set('Cookie', owner.cookie)
      .expect(200);

    return optionGroupListSchema.parse(response.body).items;
  }

  /** What the editor sends back: the group as it stands, with any changes on top. */
  const asInput = (group: OptionGroupView, change: object = {}) => ({
    name: group.name,
    description: group.description,
    type: group.type,
    scope: group.scope,
    isRequired: group.isRequired,
    isSensitive: group.isSensitive,
    choices: group.choices.map(({ id, name, priceChange, stock }) => ({
      id,
      name,
      priceChangeMinor: priceChange.amountMinor,
      currency: priceChange.currency,
      capacity: stock?.capacity ?? null,
    })),
    ...change,
  });

  const ticket = (change: object = {}) => ({
    categoryId,
    name: 'Weekend Pass',
    description: '',
    itemType: 'ADMISSION',
    saleMode: 'STANDALONE',
    visibility: 'PUBLIC',
    kind: 'PAID',
    priceMinor: 2000,
    currency: 'GBP',
    ownCapacity: 100,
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

  async function newEvent(): Promise<string> {
    const response = await send('post', owner, `/v1/organizations/${organizationId}/events`)
      .send(eventDetails)
      .expect(201);

    return (response.body as { id: string }).id;
  }

  const poolOf = async (choiceId: string) => {
    const { poolId } = await db().optionChoice.findUniqueOrThrow({ where: { id: choiceId } });

    if (!poolId) {
      throw new Error('This choice has no stock');
    }

    return poolId;
  };

  const hold = (poolId: string, quantity = 1) =>
    app.get(ClsService).run(async () => {
      app.get(TenantContext).enter(organizationId);

      return await app
        .get(HoldsService)
        .place({ eventId, checkoutId: randomUUID(), items: [{ poolId, quantity }] });
    });

  beforeAll(async () => {
    app = await createHttpApp();
    owner = await createAccount(app);
    organizationId = (await createOrganization(app, owner)).id;
  });

  beforeEach(async () => {
    eventId = await newEvent();

    const response = await send('post', owner, `${eventPath()}/ticket-categories`)
      .send({ name: 'General admission', description: '' })
      .expect(201);

    categoryId = (response.body as { id: string }).id;
  });

  afterAll(async () => {
    await app.close();
  });

  describe('creating', () => {
    it('keeps choices in order, with a price change and stock', async () => {
      const group = await createGroup();

      expect(group.choices.map(({ name }) => name)).toEqual(['Small', 'Large']);
      expect(group.choices[0]?.stock).toEqual({ capacity: 10, sold: 0, held: 0, available: 10 });
      expect(group.choices[1]?.stock).toBeNull();
      expect(group.choices[1]?.priceChange).toEqual({ amountMinor: 200, currency: 'GBP' });
    });

    it('accepts a text question, which has no choices', async () => {
      const group = await createGroup({ type: 'TEXT', choices: [] });

      expect(group.choices).toEqual([]);
    });

    it('keeps a choice’s stock out of the shared capacity list', async () => {
      await createGroup();

      const response = await request(app.getHttpServer())
        .get(`${eventPath()}/pools`)
        .set('Cookie', owner.cookie)
        .expect(200);

      expect(poolListSchema.parse(response.body).items).toEqual([]);
    });

    it.each([
      ['a negative price', { choices: [choice('Small', { priceChangeMinor: -100 })] }],
      ['a price under 50p', { choices: [choice('Small', { priceChangeMinor: 49 })] }],
      ['choices on a text question', { type: 'TEXT' }],
      ['a choice group with no choices', { choices: [] }],
      ['two choices with one name', { choices: [choice('Small'), choice('small')] }],
      ['a price on a per-order group', { scope: 'PER_ORDER' }],
      [
        'stock on a per-order group',
        { scope: 'PER_ORDER', choices: [choice('Small', { capacity: 1 })] },
      ],
      [
        'a required group with no free choice',
        { isRequired: true, choices: [choice('Large', { priceChangeMinor: 200 })] },
      ],
    ])('refuses %s', async (_name, change) => {
      await send('post', owner, `${eventPath()}/option-groups`).send(sizes(change)).expect(422);
    });

    it('refuses more groups than an event can hold', async () => {
      for (let index = 0; index < MAX_OPTION_GROUPS_PER_EVENT; index += 1) {
        await createGroup({ type: 'TEXT', choices: [] });
      }

      const response = await send('post', owner, `${eventPath()}/option-groups`)
        .send(sizes())
        .expect(422);

      expect(problemSchema.parse(response.body).code).toBe('TOO_MANY_OPTION_GROUPS');
    });
  });

  describe('the database', () => {
    it('refuses a price change the API would refuse, if code ever gets it wrong', async () => {
      const group = await createGroup();

      await expect(
        db().optionChoice.create({
          data: {
            organizationId,
            eventId,
            groupId: group.id,
            name: 'Cheap',
            position: 9,
            priceChangeMinor: 10,
            currency: 'GBP',
          },
        }),
      ).rejects.toThrow(/option_choice_price_change/);
    });

    it('refuses a choice whose stock belongs to another event', async () => {
      const group = await createGroup();
      const otherEvent = await newEvent();
      const other = await createGroup({}, otherEvent);
      const poolId = await poolOf(other.choices[0]?.id ?? '');

      await expect(
        db().optionChoice.update({
          where: { id: group.choices[1]?.id ?? '' },
          data: { poolId },
        }),
      ).rejects.toThrow();
    });
  });

  describe('editing', () => {
    it('keeps a choice’s stock when it’s renamed or reordered', async () => {
      const group = await createGroup();
      const [small, large] = group.choices;
      const poolId = await poolOf(small?.id ?? '');
      const input = asInput(group);
      const [smallInput, largeInput] = input.choices;

      const response = await send('patch', owner, groupPath(group.id), group.version)
        .send({
          ...input,
          choices: [largeInput, { ...smallInput, name: 'Small fit', capacity: 25 }],
        })
        .expect(200);
      const updated = optionGroupSchema.parse(response.body);

      expect(updated.version).toBe(group.version + 1);
      expect(updated.choices.map(({ id }) => id)).toEqual([large?.id, small?.id]);
      expect(updated.choices[1]?.name).toBe('Small fit');
      expect(updated.choices[1]?.stock?.capacity).toBe(25);
      expect(await poolOf(small?.id ?? '')).toBe(poolId);
    });

    it('adds and removes stock and choices', async () => {
      const group = await createGroup();
      const input = asInput(group);
      const [small, large] = input.choices;

      const response = await send('patch', owner, groupPath(group.id), group.version)
        .send({
          ...input,
          choices: [{ ...small, capacity: null }, { ...large, capacity: 5 }, choice('Medium')],
        })
        .expect(200);

      expect(
        optionGroupSchema.parse(response.body).choices.map(({ name, stock }) => [name, stock]),
      ).toEqual([
        ['Small', null],
        ['Large', { capacity: 5, sold: 0, held: 0, available: 5 }],
        ['Medium', null],
      ]);
      const removed = await send('patch', owner, groupPath(group.id), group.version + 1)
        .send({ ...input, choices: [choice('Only')] })
        .expect(200);

      expect(optionGroupSchema.parse(removed.body).choices.map(({ name }) => name)).toEqual([
        'Only',
      ]);
    });

    it('refuses a stale edit', async () => {
      const group = await createGroup();

      await send('patch', owner, groupPath(group.id), group.version)
        .send(asInput(group))
        .expect(200);

      const response = await send('patch', owner, groupPath(group.id), group.version)
        .send(asInput(group))
        .expect(409);

      expect(problemSchema.parse(response.body).code).toBe('OPTION_GROUP_EDIT_CONFLICT');
    });

    it('needs the version being edited', async () => {
      const group = await createGroup();

      await send('patch', owner, groupPath(group.id)).send(asInput(group)).expect(428);
    });

    it('refuses a choice from another group, so stock can’t be taken from it', async () => {
      const group = await createGroup();
      const other = await createGroup();
      const input = asInput(group);
      const response = await send('patch', owner, groupPath(group.id), group.version)
        .send({ ...input, choices: [choice('Stolen', { id: other.choices[0]?.id })] })
        .expect(422);

      expect(problemSchema.parse(response.body).code).toBe('OPTION_CHOICE_NOT_IN_GROUP');
      expect((await listGroups()).find(({ id }) => id === other.id)?.choices).toHaveLength(2);
    });

    it('won’t take stock below what’s held', async () => {
      const group = await createGroup();
      const [small, large] = asInput(group).choices;

      await hold(await poolOf(small?.id ?? ''), 4);

      const response = await send('patch', owner, groupPath(group.id), group.version)
        .send(asInput(group, { choices: [{ ...small, capacity: 3 }, large] }))
        .expect(409);

      expect(problemSchema.parse(response.body).code).toBe('POOL_CAPACITY_TOO_LOW');
      expect((await listGroups())[0]?.choices[0]?.stock).toMatchObject({ capacity: 10, held: 4 });
    });

    it.each([
      ['removing its limit', { capacity: null }],
      ['removing the choice', null],
    ])('won’t allow %s while some are held', async (_name, change) => {
      const group = await createGroup();
      const [small, large] = asInput(group).choices;

      await hold(await poolOf(small?.id ?? ''));

      const choices = change ? [{ ...small, ...change }, large] : [large];

      await send('patch', owner, groupPath(group.id), group.version)
        .send(asInput(group, { choices }))
        .expect(409);
    });
  });

  describe('removing', () => {
    it('removes the group and detaches it from tickets', async () => {
      const group = await createGroup();
      const { id } = await createTicket({ optionGroupIds: [group.id] });

      await send('delete', owner, groupPath(group.id)).expect(204);

      expect(await listGroups()).toEqual([]);
      expect((await listTickets()).find((row) => row.id === id)?.optionGroupIds).toEqual([]);
    });

    it('refuses while a choice is held', async () => {
      const group = await createGroup();

      await hold(await poolOf(group.choices[0]?.id ?? ''));

      const response = await send('delete', owner, groupPath(group.id)).expect(409);

      expect(problemSchema.parse(response.body).code).toBe('POOL_CAPACITY_TOO_LOW');
      expect(await listGroups()).toHaveLength(1);
    });
  });

  describe('on tickets', () => {
    it('attaches a group to many tickets, on create and on edit', async () => {
      const group = await createGroup();
      const first = await createTicket({ optionGroupIds: [group.id] });
      const second = await createTicket({ name: 'Day Pass' });

      expect(first.optionGroupIds).toEqual([group.id]);
      expect(second.optionGroupIds).toEqual([]);

      const response = await send(
        'patch',
        owner,
        `${eventPath()}/ticket-types/${second.id}`,
        second.version,
      )
        .send(ticket({ name: 'Day Pass', optionGroupIds: [group.id] }))
        .expect(200);

      expect(ticketTypeSchema.parse(response.body).optionGroupIds).toEqual([group.id]);
      expect((await listGroups())[0]?.ticketTypeIds.toSorted()).toEqual(
        [first.id, second.id].toSorted(),
      );
    });

    it('copies them with a duplicated ticket', async () => {
      const group = await createGroup();
      const { id } = await createTicket({ optionGroupIds: [group.id] });
      const response = await send('post', owner, `${eventPath()}/ticket-types/${id}/duplicate`)
        .send()
        .expect(201);

      expect(ticketTypeSchema.parse(response.body).optionGroupIds).toEqual([group.id]);
    });

    it('refuses a group from another event', async () => {
      const group = await createGroup({}, await newEvent());
      const response = await send('post', owner, `${eventPath()}/ticket-types`)
        .send(ticket({ optionGroupIds: [group.id] }))
        .expect(422);

      expect(problemSchema.parse(response.body).code).toBe('OPTION_GROUP_NOT_IN_EVENT');
    });

    it('counts as sold out once a required option has run out', async () => {
      const group = await createGroup({
        isRequired: true,
        choices: [choice('Small', { capacity: 2 })],
      });
      const { id } = await createTicket({ optionGroupIds: [group.id] });
      const stock = async () => (await listTickets()).find((row) => row.id === id)?.stock;

      expect((await stock())?.available).toBe(2);

      await hold(await poolOf(group.choices[0]?.id ?? ''), 2);

      expect((await stock())?.available).toBe(0);
    });

    it('still sells when an optional choice has run out', async () => {
      const group = await createGroup({ choices: [choice('Wheelchair space', { capacity: 1 })] });
      const { id } = await createTicket({ optionGroupIds: [group.id] });

      await hold(await poolOf(group.choices[0]?.id ?? ''));

      expect((await listTickets()).find((row) => row.id === id)?.stock.available).toBe(100);
    });
  });

  describe('stock', () => {
    it('gives 1 of 100 parallel buyers the last wheelchair space', async () => {
      const group = await createGroup({ choices: [choice('Wheelchair space', { capacity: 1 })] });
      const poolId = await poolOf(group.choices[0]?.id ?? '');
      const outcomes = await Promise.allSettled(Array.from({ length: 100 }, () => hold(poolId)));

      expect(outcomes.filter(({ status }) => status === 'fulfilled')).toHaveLength(1);
      expect((await listGroups())[0]?.choices[0]?.stock).toEqual({
        capacity: 1,
        sold: 0,
        held: 1,
        available: 0,
      });
    });
  });

  describe('who can reach it', () => {
    it('lets door staff read but not change', async () => {
      const door = await createAccount(app);

      await addMember(app, organizationId, door, 'door_staff');
      await assignToEvent(app, organizationId, eventId, door);

      const group = await createGroup();

      await request(app.getHttpServer())
        .get(`${eventPath()}/option-groups`)
        .set('Cookie', door.cookie)
        .expect(200);
      await send('post', door, `${eventPath()}/option-groups`).send(sizes()).expect(403);
      await send('patch', door, groupPath(group.id), group.version)
        .send(asInput(group))
        .expect(403);
      await send('delete', door, groupPath(group.id)).expect(403);
    });

    it('treats another organisation’s group as missing', async () => {
      const rival = await createAccount(app);
      const rivalOrganization = (await createOrganization(app, rival)).id;
      const group = await createGroup();
      const rivalEvent = await send('post', rival, `/v1/organizations/${rivalOrganization}/events`)
        .send(eventDetails)
        .expect(201);
      const rivalEventId = (rivalEvent.body as { id: string }).id;
      const rivalPath = `${eventPath(rivalEventId, rivalOrganization)}/option-groups/${group.id}`;

      await send('patch', rival, rivalPath, group.version).send(asInput(group)).expect(404);
      await send('delete', rival, rivalPath).expect(404);
      expect(await listGroups()).toHaveLength(1);
    });

    it('treats a badly formed id as missing', async () => {
      await send('delete', owner, groupPath('not-a-uuid')).expect(404);
    });
  });
});
