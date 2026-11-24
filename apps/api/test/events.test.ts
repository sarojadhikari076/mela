import { eventListSchema, eventSchema, problemSchema } from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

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
import { eventPayload } from './support/payloads.js';

const details = eventPayload({
  startsAt: '2027-07-02T15:00:00.000Z',
  endsAt: '2027-07-04T22:00:00.000Z',
});

describe('events', () => {
  let app: INestApplication<App>;
  let owner: Account;
  let organizationId: string;
  let otherOwner: Account;
  let otherOrganizationId: string;

  beforeAll(async () => {
    app = await createHttpApp();
    owner = await createAccount(app);
    organizationId = (await createOrganization(app, owner)).id;
    otherOwner = await createAccount(app);
    otherOrganizationId = (await createOrganization(app, otherOwner)).id;
  });

  afterAll(async () => {
    await app.close();
  });

  const eventsPath = (orgId = organizationId) => `/v1/organizations/${orgId}/events`;

  const create = (account: Account, body: object = details, orgId = organizationId) =>
    request(app.getHttpServer())
      .post(eventsPath(orgId))
      .set('Cookie', account.cookie)
      .set('Origin', DASHBOARD_ORIGIN)
      .send(body);

  const update = (account: Account, id: string, version: string | null, body: object = details) => {
    const call = request(app.getHttpServer())
      .patch(`${eventsPath()}/${id}`)
      .set('Cookie', account.cookie)
      .set('Origin', DASHBOARD_ORIGIN);

    return (version === null ? call : call.set('If-Match', version)).send(body);
  };

  const get = (account: Account, path: string) =>
    request(app.getHttpServer()).get(path).set('Cookie', account.cookie);

  async function createEvent(body: object = details) {
    return eventSchema.parse((await create(owner, body).expect(201)).body);
  }

  it('creates a draft with a web address from its name', async () => {
    const event = await createEvent({ ...details, name: 'Moonlight Café Nights' });

    expect(event).toMatchObject({
      status: 'DRAFT',
      slug: 'moonlight-cafe-nights',
      version: 1,
      startsAt: details.startsAt,
      endsAt: details.endsAt,
    });
  });

  it('gives a second event with the same name a different web address', async () => {
    const first = await createEvent({ ...details, name: 'Same Name' });
    const second = await createEvent({ ...details, name: 'Same Name' });

    expect(second.slug).not.toBe(first.slug);
    expect(second.slug).toMatch(/^same-name-[a-z0-9]+$/);
  });

  it.each([
    ['an end before the start', { endsAt: '2027-07-01T15:00:00.000Z' }, 'endsAt'],
    ['an end equal to the start', { endsAt: details.startsAt }, 'endsAt'],
    ['an unknown timezone', { timezone: 'Mars/Olympus' }, 'timezone'],
    ['a blank name', { name: '   ' }, 'name'],
  ])('rejects %s', async (_case, change, field) => {
    const response = await create(owner, { ...details, ...change }).expect(422);

    expect(problemSchema.parse(response.body)).toMatchObject({
      code: 'VALIDATION_FAILED',
      meta: { fields: [expect.objectContaining({ path: field })] },
    });
  });

  it('rejects unknown fields, so a client cannot set the status', async () => {
    await create(owner, { ...details, status: 'PUBLISHED' }).expect(422);
  });

  it('refuses an end before the start at the database', async () => {
    const { id } = await createEvent();

    await expect(
      app.get(PrismaService).occurrence.updateMany({
        where: { eventId: id },
        data: { endsAt: new Date('2020-01-01T00:00:00.000Z') },
      }),
    ).rejects.toThrow();
  });

  it("refuses an occurrence that points at another organization's event", async () => {
    const { id } = await createEvent();

    await expect(
      app.get(PrismaService).occurrence.create({
        data: {
          eventId: id,
          organizationId: otherOrganizationId,
          startsAt: new Date(details.startsAt),
          endsAt: new Date(details.endsAt),
        },
      }),
    ).rejects.toThrow();
  });

  it('lets finance and door staff read events but not change them', async () => {
    const { id, version } = await createEvent();

    for (const role of ['finance', 'door_staff'] as const) {
      const member = await createAccount(app);

      await addMember(app, organizationId, member, role);

      // Door staff see only the events they work (doc 03).
      if (role === 'door_staff') {
        await get(member, `${eventsPath()}/${id}`).expect(404);
        await assignToEvent(app, organizationId, id, member);
      }

      await get(member, `${eventsPath()}/${id}`).expect(200);
      await create(member).expect(403);
      await update(member, id, String(version)).expect(403);
    }
  });

  it('lets an event manager create events', async () => {
    const manager = await createAccount(app);

    await addMember(app, organizationId, manager, 'event_manager');
    await create(manager).expect(201);
  });

  describe('the list', () => {
    let organizationId: string;
    const list = async (query: string, account = otherOwner) =>
      eventListSchema.parse(
        (await get(account, `${eventsPath(organizationId)}?${query}`).expect(200)).body,
      );
    const names = async (query: string) => (await list(query)).items.map(({ name }) => name);

    beforeAll(async () => {
      ({ id: organizationId } = await createOrganization(app, otherOwner));

      for (const [name, city, startsAt, endsAt] of [
        ['Bravo Night', 'Bath', '2030-03-01T19:00:00.000Z', '2030-03-01T22:00:00.000Z'],
        ['Alpha Fest', 'Bristol', '2030-01-01T19:00:00.000Z', '2030-01-01T22:00:00.000Z'],
        ['Charlie Live', 'Bristol', '2030-02-01T19:00:00.000Z', '2030-02-01T22:00:00.000Z'],
      ] as const) {
        await create(
          otherOwner,
          { ...details, name, city, startsAt, endsAt },
          organizationId,
        ).expect(201);
      }
    });

    it('puts the soonest first, and pages without repeats', async () => {
      const first = await list('pageSize=2');
      const second = await list('pageSize=2&page=2');

      expect([...first.items, ...second.items].map(({ name }) => name)).toEqual([
        'Alpha Fest',
        'Charlie Live',
        'Bravo Night',
      ]);
      expect(first).toMatchObject({ page: 1, pageSize: 2, total: 3 });
    });

    it('searches the name and the place, and every word must match', async () => {
      await expect(names('q=bristol')).resolves.toEqual(['Alpha Fest', 'Charlie Live']);
      await expect(names('q=bristol%20char')).resolves.toEqual(['Charlie Live']);
      await expect(names('q=nowhere')).resolves.toEqual([]);
    });

    it('sorts by a chosen column', async () => {
      await expect(names('sort=name&dir=desc')).resolves.toEqual([
        'Charlie Live',
        'Bravo Night',
        'Alpha Fest',
      ]);
    });

    it('filters by status, and hides archived events until asked', async () => {
      const [event] = (await list('q=bravo')).items;

      await app.get(PrismaService).event.update({
        where: { id: event?.id ?? '' },
        data: { status: 'ARCHIVED' },
      });

      await expect(names('')).resolves.toEqual(['Alpha Fest', 'Charlie Live']);
      await expect(names('status=ARCHIVED')).resolves.toEqual(['Bravo Night']);
    });

    it('counts each status under the search and the event scope, whatever status is chosen', async () => {
      const [alpha] = (await list('q=alpha')).items;
      const manager = await createAccount(app);
      const counts = async (query: string, account?: Account) =>
        (await list(query, account)).counts;
      // All is what the list shows with no status chosen, so it leaves the archived event out.
      const everything = { ALL: 2, DRAFT: 1, PUBLISHED: 1, CANCELLED: 0, ARCHIVED: 1 };
      const none = { ALL: 0, DRAFT: 0, PUBLISHED: 0, CANCELLED: 0, ARCHIVED: 0 };

      await app.get(PrismaService).event.update({
        where: { id: alpha?.id ?? '' },
        data: { status: 'PUBLISHED' },
      });
      // The same person's other organisation has a Bristol event too, which no count here includes.
      await create(otherOwner, { ...details, city: 'Bristol' }, otherOrganizationId).expect(201);
      await addMember(app, organizationId, manager, 'event_manager');
      await assignToEvent(app, organizationId, alpha?.id ?? '', manager);

      await expect(counts('')).resolves.toEqual(everything);
      await expect(counts('status=ARCHIVED')).resolves.toEqual(everything);
      await expect(counts('q=bristol')).resolves.toEqual({ ...everything, ARCHIVED: 0 });
      await expect(counts('q=bath&status=DRAFT')).resolves.toEqual({ ...none, ARCHIVED: 1 });
      // An event manager's tabs count only the events they work.
      await expect(counts('', manager)).resolves.toEqual({ ...none, ALL: 1, PUBLISHED: 1 });
    });

    it('refuses a column it does not sort by', async () => {
      await get(otherOwner, `${eventsPath(organizationId)}?sort=secret`).expect(422);
    });
  });

  it('updates an event and its dates, and moves the version on', async () => {
    const { id, slug } = await createEvent();
    const response = await update(owner, id, '1', {
      ...details,
      name: 'Renamed',
      timezone: 'Europe/Paris',
      startsAt: '2027-08-01T10:00:00.000Z',
      endsAt: '2027-08-01T12:00:00.000Z',
    }).expect(200);

    expect(eventSchema.parse(response.body)).toMatchObject({
      name: 'Renamed',
      // A shared link keeps working after a rename.
      slug,
      timezone: 'Europe/Paris',
      startsAt: '2027-08-01T10:00:00.000Z',
      version: 2,
    });
  });

  it('refuses an edit made from a stale version', async () => {
    const { id } = await createEvent();

    await update(owner, id, '1').expect(200);

    const response = await update(owner, id, '1').expect(409);

    expect(problemSchema.parse(response.body).code).toBe('EVENT_EDIT_CONFLICT');
  });

  it('lets only one of two parallel edits win', async () => {
    const { id } = await createEvent();
    const responses = await Promise.all([update(owner, id, '1'), update(owner, id, '1')]);

    expect(responses.map(({ status }) => status).sort((first, second) => first - second)).toEqual([
      200, 409,
    ]);
  });

  it('requires If-Match on an edit', async () => {
    const { id } = await createEvent();
    const response = await update(owner, id, null).expect(428);

    expect(problemSchema.parse(response.body).code).toBe('VERSION_REQUIRED');
  });

  it('treats a malformed event id or address as missing', async () => {
    await get(owner, `${eventsPath()}/not-a-real-event`).expect(404);
    await get(owner, `${eventsPath()}/Not%20An%20Address`).expect(404);
  });

  it('finds an event by its web address, as the dashboard links to it', async () => {
    const event = await createEvent({ ...details, name: 'Found By Address' });

    const found = eventSchema.parse(
      (await get(owner, `${eventsPath()}/${event.slug}`).expect(200)).body,
    );

    expect(found.id).toBe(event.id);
  });

  it.each(['orders', 'sales', 'guests', 'promo-codes', 'pools', 'refund-run', 'staff'])(
    'answers a web address under %s as a missing event, not a server error',
    async (path) => {
      const event = await createEvent({ ...details, name: `Address Under ${path}` });
      const { body } = (await get(owner, `${eventsPath()}/${event.slug}/${path}`).expect(404)) as {
        body: { code: string };
      };

      expect(body.code).toBe('EVENT_NOT_FOUND');
    },
  );

  it('never gives an event the address of a dashboard page', async () => {
    const event = await createEvent({ ...details, name: 'New' });

    expect(event.slug).toMatch(/^new-[a-z0-9]+$/);
  });

  it('keeps door staff to their own events by address too', async () => {
    const event = await createEvent({ ...details, name: 'Door Staff Address' });
    const member = await createAccount(app);

    await addMember(app, organizationId, member, 'door_staff');
    await get(member, `${eventsPath()}/${event.slug}`).expect(404);
    await assignToEvent(app, organizationId, event.id, member);
    await get(member, `${eventsPath()}/${event.slug}`).expect(200);
  });

  describe('across tenants', () => {
    it("treats another organization's event as missing, even through the attacker's own organization", async () => {
      const { id } = await createEvent();
      const path = `${eventsPath(otherOrganizationId)}/${id}`;

      const read = await get(otherOwner, path).expect(404);

      expect(problemSchema.parse(read.body).code).toBe('EVENT_NOT_FOUND');

      const { slug } = eventSchema.parse((await get(owner, `${eventsPath()}/${id}`)).body);

      await get(otherOwner, `${eventsPath(otherOrganizationId)}/${slug}`).expect(404);

      await request(app.getHttpServer())
        .patch(path)
        .set('Cookie', otherOwner.cookie)
        .set('Origin', DASHBOARD_ORIGIN)
        .set('If-Match', '1')
        .send(details)
        .expect(404);

      const unchanged = eventSchema.parse(
        (await get(owner, `${eventsPath()}/${id}`).expect(200)).body,
      );

      expect(unchanged.version).toBe(1);
    });

    it("never lists another organization's events", async () => {
      const { id } = await createEvent();
      const response = await get(otherOwner, eventsPath(otherOrganizationId)).expect(200);

      expect(eventListSchema.parse(response.body).items.map((event) => event.id)).not.toContain(id);
    });
  });
});
