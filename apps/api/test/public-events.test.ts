import type { INestApplication } from '@nestjs/common';
import {
  eventSchema,
  optionGroupSchema,
  publicAvailabilitySchema,
  publicEventSchema,
} from '@ticketpulse/contracts';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { PrismaService } from '../src/core/database/prisma.service.js';
import { Clock } from '../src/core/time/clock.js';

import {
  createAccount,
  connectPayouts,
  createOrganization,
  DASHBOARD_ORIGIN,
  type Account,
} from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';

const details = {
  name: 'Public Festival',
  description: 'By the river.',
  venueName: 'Riverside Park',
  venueAddress: '1 River Road',
  city: 'Bristol',
  timezone: 'Europe/London',
  refundPolicy: 'UP_TO_7_DAYS',
  startsAt: '2030-07-02T15:00:00.000Z',
  endsAt: '2030-07-04T22:00:00.000Z',
};

const ticket = {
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
};

describe('public event pages', () => {
  let app: INestApplication<App>;
  let owner: Account;
  let organizationId: string;

  const eventPath = (id: string) => `/v1/organizations/${organizationId}/events/${id}`;

  const send = (method: 'post' | 'patch', path: string, version?: number) => {
    const call = request(app.getHttpServer())
      [method](path)
      .set('Cookie', owner.cookie)
      .set('Origin', DASHBOARD_ORIGIN);

    return version === undefined ? call : call.set('If-Match', String(version));
  };

  const anonymous = (path: string) => request(app.getHttpServer()).get(`/v1/public/events/${path}`);

  const availability = async (slug: string) => {
    const response = await anonymous(`${slug}/availability`).expect(200);

    return publicAvailabilitySchema.parse(response.body);
  };

  async function draft() {
    const response = await send('post', `/v1/organizations/${organizationId}/events`)
      .send({ ...details, feeMode: 'PASS_ON' })
      .expect(201);
    const event = eventSchema.parse(response.body);
    const category = await send('post', `${eventPath(event.id)}/ticket-categories`)
      .send({ name: 'General', description: '' })
      .expect(201);

    return { ...event, categoryId: (category.body as { id: string }).id };
  }

  const addTicket = async (eventId: string, categoryId: string, fields: object) => {
    const response = await send('post', `${eventPath(eventId)}/ticket-types`)
      .send({ ...ticket, categoryId, ...fields })
      .expect(201);

    return response.body as { id: string; version: number };
  };

  const currentVersion = async (id: string) => {
    const response = await request(app.getHttpServer())
      .get(eventPath(id))
      .set('Cookie', owner.cookie)
      .expect(200);

    return eventSchema.parse(response.body).version;
  };

  async function published(fields: object = { name: 'Standard' }) {
    const event = await draft();

    await addTicket(event.id, event.categoryId, fields);
    await send('post', `${eventPath(event.id)}/publish`, await currentVersion(event.id)).expect(
      200,
    );

    return event;
  }

  beforeAll(async () => {
    app = await createHttpApp();
    owner = await createAccount(app);
    ({ id: organizationId } = await createOrganization(app, owner));
    await connectPayouts(app, organizationId);
  });

  afterAll(async () => {
    await app.close();
  });

  it('shows a published event to anyone, with the organiser and no internals', async () => {
    const { slug } = await published();
    const response = await anonymous(slug).expect(200);

    expect(publicEventSchema.parse(response.body)).toMatchObject({
      name: details.name,
      organiserName: 'Riverside Festival',
      startsAt: details.startsAt,
    });
    expect(Object.keys(response.body as object)).not.toEqual(expect.arrayContaining(['version']));
    expect(JSON.stringify(response.body)).not.toMatch(/feeMode|status|publishAt|organizationId/);
  });

  it('answers drafts, archived events and unknown slugs the same way', async () => {
    const hidden = await draft();

    const drafted = await anonymous(hidden.slug).expect(404);
    const unknown = await anonymous('no-such-event').expect(404);

    expect(drafted.body).toMatchObject({ code: 'EVENT_NOT_FOUND' });
    expect(Object.keys(drafted.body as object)).toEqual(Object.keys(unknown.body as object));
    await anonymous(`${hidden.slug}/availability`).expect(404);

    await send('post', `${eventPath(hidden.id)}/archive`, hidden.version).expect(200);
    await anonymous(hidden.slug).expect(404);
  });

  it('prices tickets all-in, and never says how many are left', async () => {
    const { slug } = await published({ name: 'Standard' });
    const response = await anonymous(`${slug}/availability`).expect(200);
    const parsed = publicAvailabilitySchema.parse(response.body);

    expect(parsed).toMatchObject({
      saleStatus: 'OPEN',
      fromPrice: { amountMinor: 2065, currency: 'GBP' },
      categories: [{ name: 'General', tickets: [{ name: 'Standard', state: 'ON_SALE' }] }],
    });
    expect(JSON.stringify(response.body)).not.toMatch(
      /capacity|sold"|held|available|organiserReceives|version/,
    );
    expect(response.headers['cache-control']).toBe('public, max-age=3');
  });

  it('honours an absorbed fee', async () => {
    const event = await draft();

    await send('patch', eventPath(event.id), event.version)
      .send({ ...details, feeMode: 'ABSORB' })
      .expect(200);
    await addTicket(event.id, event.categoryId, { name: 'Standard' });
    await send('post', `${eventPath(event.id)}/publish`, await currentVersion(event.id)).expect(
      200,
    );

    expect((await availability(event.slug)).fromPrice?.amountMinor).toBe(2000);
  });

  it('lists only what buyers can browse', async () => {
    const event = await draft();
    const parent = await addTicket(event.id, event.categoryId, { name: 'Standard' });

    await addTicket(event.id, event.categoryId, {
      name: 'Parking',
      saleMode: 'ADD_ON',
      parentIds: [parent.id],
    });
    await addTicket(event.id, event.categoryId, { name: 'Secret', visibility: 'UNLISTED' });
    await addTicket(event.id, event.categoryId, { name: 'Crew', visibility: 'STAFF_ONLY' });

    await send('post', `${eventPath(event.id)}/publish`, await currentVersion(event.id)).expect(
      200,
    );

    const names = (await availability(event.slug)).categories.flatMap(({ tickets }) =>
      tickets.map(({ name }) => name),
    );

    expect(names).toEqual(['Standard']);
  });

  it('takes the from price from what is on sale, not from sold-out tickets', async () => {
    const event = await draft();

    await addTicket(event.id, event.categoryId, {
      name: 'Cheap',
      priceMinor: 1000,
      ownCapacity: 1,
    });
    await addTicket(event.id, event.categoryId, { name: 'Dear', priceMinor: 3000 });
    await send('post', `${eventPath(event.id)}/publish`, await currentVersion(event.id)).expect(
      200,
    );

    expect((await availability(event.slug)).fromPrice?.amountMinor).toBe(1050);

    await app
      .get(PrismaService)
      .inventoryPool.updateMany({ where: { eventId: event.id, capacity: 1 }, data: { sold: 1 } });

    const parsed = await availability(event.slug);

    expect(parsed.fromPrice?.amountMinor).toBe(3080);
    expect(parsed.categories[0]?.tickets.map(({ state }) => state)).toContain('SOLD_OUT');
  });

  it('raises the price once a required free choice sells out', async () => {
    const event = await draft();
    const option = await send('post', `${eventPath(event.id)}/option-groups`)
      .send({
        name: 'Size',
        description: '',
        type: 'SINGLE_CHOICE',
        scope: 'PER_ITEM',
        isRequired: true,
        isSensitive: false,
        choices: [
          { id: null, name: 'Standard', priceChangeMinor: 0, currency: 'GBP', capacity: 1 },
          { id: null, name: 'Large', priceChangeMinor: 500, currency: 'GBP', capacity: null },
        ],
      })
      .expect(201);
    const { id: groupId, choices } = optionGroupSchema.parse(option.body);

    await addTicket(event.id, event.categoryId, { name: 'Standard', optionGroupIds: [groupId] });
    await send('post', `${eventPath(event.id)}/publish`, await currentVersion(event.id)).expect(
      200,
    );

    expect((await availability(event.slug)).fromPrice?.amountMinor).toBe(2065);

    const [free] = choices;

    const stocked = await app
      .get(PrismaService)
      .optionChoice.findUniqueOrThrow({ where: { id: free?.id } });

    await app
      .get(PrismaService)
      .inventoryPool.update({ where: { id: stocked.poolId ?? '' }, data: { sold: 1 } });

    // 2500 + 1.5% (38) + 35p
    expect((await availability(event.slug)).fromPrice?.amountMinor).toBe(2573);
  });

  it('says when an event is cancelled, and sells nothing', async () => {
    const event = await published();
    const version = await currentVersion(event.id);

    await send('post', `${eventPath(event.id)}/cancel`, version).expect(200);

    await anonymous(event.slug).expect(200);
    expect(await availability(event.slug)).toEqual({
      saleStatus: 'CANCELLED',
      fromPrice: null,
      addOns: [],
      categories: [],
    });
  });

  it('says when an event has ended', async () => {
    const { slug } = await published();
    const clock = vi.spyOn(app.get(Clock), 'now').mockReturnValue(new Date('2031-01-01'));
    const parsed = await availability(slug);

    clock.mockRestore();

    expect(parsed.saleStatus).toBe('ENDED');
    expect(parsed.fromPrice).toBeNull();
    expect(parsed.categories[0]?.tickets[0]?.state).toBe('ENDED');
  });

  it('does not take the other routes with it', async () => {
    const { id } = await published();

    await request(app.getHttpServer()).get(eventPath(id)).expect(401);
  });
});
