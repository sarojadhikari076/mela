import { platformDiscoverySchema, publicArtistSchema } from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { PrismaService } from '#core/database/prisma.service.js';

import { PublicEventPrices } from '../src/modules/catalog/application/public-event-prices.js';

import {
  connectPayouts,
  createAccount,
  createOrganization,
  DASHBOARD_ORIGIN,
  type Account,
} from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';
import { assertOwnDatabase, useOwnDatabase } from './support/database.js';
import {
  createArtist,
  createCity,
  createVenue,
  discoveryFixtures,
  listPublic,
  slugsOf,
} from './support/discovery.js';

/** The console's Discovery page (decision 533): only admins change it, and the log says so. */
let app: INestApplication<App>;
let dropDatabase: () => Promise<void>;
let admin: Account;
let support: Account;
let publish: ReturnType<typeof discoveryFixtures>['publish'];
let cityId: string;

const as = (who: Account, method: 'get' | 'post' | 'put', path: string) =>
  request(app.getHttpServer())
    [method](`/v1/platform/discovery${path}`)
    .set('Cookie', who.cookie)
    .set('Origin', DASHBOARD_ORIGIN);

const logged = (action: string) =>
  app.get(PrismaService).platformAuditEntry.findMany({ where: { action } });

beforeAll(async () => {
  dropDatabase = await useOwnDatabase('platform_discovery');
  app = await createHttpApp();
  await assertOwnDatabase(app, 'platform_discovery');

  const prisma = app.get(PrismaService);

  admin = await createAccount(app);
  support = await createAccount(app);
  await prisma.user.update({ where: { id: admin.id }, data: { platformRole: 'ADMIN' } });
  await prisma.user.update({ where: { id: support.id }, data: { platformRole: 'SUPPORT' } });

  const owner = await createAccount(app);
  const { id: organizationId } = await createOrganization(app, owner);

  await connectPayouts(app, organizationId);
  ({ publish } = discoveryFixtures(app, owner, organizationId));
  cityId = (await createCity(app)).id;
});

afterAll(async () => {
  await app.close();
  await dropDatabase();
});

describe('curating discovery', () => {
  it('features listed events in the order given, and refuses an unlisted one', async () => {
    const first = await publish({ name: 'Shelf One' }, { cityId });
    const second = await publish({ name: 'Shelf Two' }, { cityId });
    const hidden = await publish({ name: 'Shelf Hidden' }, { isListed: false });

    await as(support, 'put', '/featured')
      .send({ eventIds: [second.id] })
      .expect(403);
    await as(admin, 'put', '/featured')
      .send({ eventIds: [hidden.id] })
      .expect(404);
    await as(admin, 'put', '/featured')
      .send({ eventIds: [second.id, first.id] })
      .expect(204);
    await app.get(PublicEventPrices).refreshDue();

    expect(slugsOf(await listPublic(app, { featured: 'true' }))).toEqual([second.slug, first.slug]);

    const page = platformDiscoverySchema.parse((await as(support, 'get', '').expect(200)).body);

    expect(page.featured.map(({ id }) => id)).toEqual([second.id, first.id]);
    expect(page.listed.map(({ id }) => id)).not.toContain(hidden.id);
    expect(await logged('DISCOVERY_FEATURED_CHANGED')).toEqual([
      expect.objectContaining({ targetLabel: 'Shelf Two, Shelf One' }),
    ]);
  });

  it('merges a duplicate artist: its dates move, and its old address answers as the other', async () => {
    const typo = await createArtist(app, 'Sabin Rai and the Pharaoh');
    const right = await createArtist(app, 'Sabin Rai & The Pharaoh');

    await publish({ name: 'Merge Gig' }, { cityId, artistIds: [typo.id] });
    await as(admin, 'post', `/artists/${typo.id}/merge`).send({ intoId: right.id }).expect(204);

    const page = await request(app.getHttpServer())
      .get(`/v1/public/artists/${typo.slug}`)
      .expect(200);

    expect(publicArtistSchema.parse(page.body)).toMatchObject({
      slug: right.slug,
      upcomingCount: 1,
    });
    await as(admin, 'post', `/artists/${typo.id}/merge`).send({ intoId: right.id }).expect(404);
    expect(await logged('ARTIST_MERGED')).toHaveLength(1);
  });

  it('merges a duplicate venue, moving its events with it', async () => {
    const typo = await createVenue(app, 'Lakesid Hall', cityId);
    const right = await createVenue(app, 'Lakeside Hall', cityId);
    const event = await publish({ name: 'Venue Gig' }, { cityId, venueId: typo.id });

    await as(admin, 'post', `/venues/${typo.id}/merge`).send({ intoId: right.id }).expect(204);

    const moved = await app.get(PrismaService).event.findUniqueOrThrow({ where: { id: event.id } });

    expect(moved.venueId).toBe(right.id);
    expect(await logged('VENUE_MERGED')).toEqual([
      expect.objectContaining({ details: expect.objectContaining({ events: '1' }) as unknown }),
    ]);
  });

  it('adds and renames cities, keeping each address once', async () => {
    const city = {
      slug: 'perth',
      name: 'Perth',
      nameNe: 'पर्थ',
      countryCode: 'AU',
      timezone: 'Australia/Perth',
    };

    await as(admin, 'post', '/cities').send(city).expect(204);
    await as(admin, 'post', '/cities').send(city).expect(409);

    const { id } = await app
      .get(PrismaService)
      .city.findUniqueOrThrow({ where: { slug: 'perth' } });

    await as(admin, 'put', `/cities/${id}`)
      .send({ ...city, name: 'Perth WA' })
      .expect(204);
    expect((await listPublic(app)).items).toBeDefined();
    expect(await logged('CITY_ADDED')).toHaveLength(1);
    expect(await logged('CITY_CHANGED')).toHaveLength(1);
  });
});
