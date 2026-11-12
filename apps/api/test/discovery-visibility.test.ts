import { publicCityListSchema, publicCitySchema, publicSitemapSchema } from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { PrismaService } from '#core/database/prisma.service.js';

import { PublicEventPrices } from '../src/modules/catalog/application/public-event-prices.js';

import { connectPayouts, createAccount, createOrganization } from './support/accounts.js';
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

/**
 * Doc 00's rule that a buyer sees only what may be listed, held against every list, search and
 * page discovery serves (decisions 307, 272 and 526). Each hidden event shares the visible one's
 * city, artist, venue, organiser and search word, so a leak in any of them shows up here.
 */
let app: INestApplication<App>;
let dropDatabase: () => Promise<void>;
let shown: string;
const hidden = new Map<string, string>();
const place = { city: '', artist: '', venue: '', organizer: '', hiddenOrganizer: '' };
const lonely = { artist: '', venue: '' };

const get = (path: string) => request(app.getHttpServer()).get(`/v1/public/${path}`);

beforeAll(async () => {
  dropDatabase = await useOwnDatabase('discovery_visibility');
  app = await createHttpApp();
  await assertOwnDatabase(app, 'discovery_visibility');

  const prisma = app.get(PrismaService);
  const owner = await createAccount(app);
  const organization = await createOrganization(app, owner);
  const other = await createOrganization(app, owner);

  await connectPayouts(app, organization.id);
  await connectPayouts(app, other.id);

  const city = await createCity(app);
  const artist = await createArtist(app, 'Sabin Mountain Band');
  const venue = await createVenue(app, 'Lakeside Hall', city.id);
  const privateArtist = await createArtist(app, 'Only Private');
  const privateVenue = await createVenue(app, 'Private Barn', city.id);
  const placed = { cityId: city.id, venueId: venue.id, artistIds: [artist.id] };
  const ours = discoveryFixtures(app, owner, organization.id);
  const theirs = discoveryFixtures(app, owner, other.id);

  Object.assign(place, {
    city: city.slug,
    artist: artist.slug,
    venue: venue.slug,
    organizer: organization.slug,
    hiddenOrganizer: other.slug,
  });
  Object.assign(lonely, { artist: privateArtist.slug, venue: privateVenue.slug });

  shown = (await ours.publish({ name: 'Lakeside Zephyr Shown' }, placed)).slug;

  const variants = {
    'not asked to be listed': { isListed: false },
    'not yet approved': { discovery: 'PENDING' },
    rejected: { discovery: 'REJECTED' },
  } as const;

  for (const [why, listing] of Object.entries(variants)) {
    hidden.set(
      why,
      (await ours.publish({ name: `Lakeside Zephyr ${why}` }, { ...placed, ...listing })).slug,
    );
  }

  const down = await ours.publish({ name: 'Lakeside Zephyr down' }, placed);

  await prisma.event.update({
    where: { id: down.id },
    data: { takenDownAt: new Date(), takedownReason: 'Test' },
  });
  hidden.set('taken down', down.slug);

  // Its own organisation, suspended, so the organiser page and every list must drop it.
  const suspended = await theirs.publish({ name: 'Lakeside Zephyr suspended' }, placed);

  await prisma.organization.update({
    where: { id: other.id },
    data: { suspendedAt: new Date(), suspendedReason: 'Test' },
  });
  hidden.set('from a suspended organiser', suspended.slug);

  // Published while still to come, as it must be, then over.
  const over = await ours.publish({ name: 'Lakeside Zephyr over' }, placed);

  await prisma.occurrence.updateMany({
    where: { eventId: over.id },
    data: {
      startsAt: new Date('2020-01-01T10:00:00Z'),
      endsAt: new Date('2020-01-01T12:00:00Z'),
    },
  });
  hidden.set('over', over.slug);

  // Only private events point at these, so their pages must not exist.
  await ours.publish(
    { name: 'Private Wedding' },
    { isListed: false, venueId: privateVenue.id, artistIds: [privateArtist.id] },
  );

  await app.get(PublicEventPrices).refreshDue();
});

afterAll(async () => {
  await app.close();
  await dropDatabase();
});

describe('what discovery may show', () => {
  // Functions, because the slugs exist only once `beforeAll` has made them.
  const lists: [string, () => Record<string, string>][] = [
    ['the listing', () => ({})],
    ['a search', () => ({ q: 'zephyr' })],
    ['a search with a typo', () => ({ q: 'zephir' })],
    ['a city', () => ({ city: place.city })],
    ['an artist', () => ({ artist: place.artist })],
    ['a venue', () => ({ venue: place.venue })],
    ['an organiser', () => ({ organizer: place.organizer })],
    ['the featured shelf', () => ({ featured: 'true' })],
  ];

  it.each(lists)('%s shows only the listed event', async (name, query) => {
    const slugs = slugsOf(await listPublic(app, query()));

    expect(slugs, name).toContain(shown);

    for (const [why, slug] of hidden) {
      expect(slugs, `${name}: ${why}`).not.toContain(slug);
    }
  });

  it('prices only what is listed', async () => {
    const listings = await app.get(PrismaService).eventListing.findMany({
      select: { event: { select: { slug: true } } },
    });

    expect(listings.map(({ event }) => event.slug)).toEqual([shown]);
  });

  it('counts only listed events still to come', async () => {
    const city = publicCitySchema.parse((await get(`cities/${place.city}`).expect(200)).body);
    const cities = publicCityListSchema.parse((await get('cities').expect(200)).body);

    expect(city.upcomingCount).toBe(1);
    expect(cities.items.find(({ slug }) => slug === place.city)?.upcomingCount).toBe(1);
    expect((await get(`artists/${place.artist}`).expect(200)).body).toMatchObject({
      upcomingCount: 1,
    });
    expect((await get(`venues/${place.venue}`).expect(200)).body).toMatchObject({
      upcomingCount: 1,
    });
    expect((await get(`organizers/${place.organizer}`).expect(200)).body).toMatchObject({
      upcomingCount: 1,
    });
  });

  it('has no page for an artist, venue or organiser that nothing listed points at', async () => {
    await get(`artists/${lonely.artist}`).expect(404);
    await get(`venues/${lonely.venue}`).expect(404);
    await get(`organizers/${place.hiddenOrganizer}`).expect(404);
    await get('cities/nowhere').expect(404);
  });

  it('puts in the sitemap only artists and venues with something listed to come', async () => {
    const { artists, venues } = publicSitemapSchema.parse((await get('sitemap').expect(200)).body);
    const slugs = (pages: { slug: string }[]) => pages.map(({ slug }) => slug);

    expect(slugs(artists)).toContain(place.artist);
    expect(slugs(artists)).not.toContain(lonely.artist);
    expect(slugs(venues)).toContain(place.venue);
    expect(slugs(venues)).not.toContain(lonely.venue);
  });

  it('answers a missing page the same way as a hidden one', async () => {
    const missing = await get('artists/no-such-artist').expect(404);
    const hiddenPage = await get(`artists/${lonely.artist}`).expect(404);

    expect(hiddenPage.body).toEqual({
      ...(missing.body as object),
      requestId: expect.any(String) as string,
    });
  });
});
