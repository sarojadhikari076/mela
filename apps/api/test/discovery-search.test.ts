import { publicEventSchema, publicOrganizerSchema } from '@mela/contracts';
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

const day = (n: number) => `2030-07-${String(n).padStart(2, '0')}`;

// Search, filters, paging, prices and the featured shelf (decisions 522 to 528). One database and
// one catalogue for the whole file, made here, so each block below is only its checks.
let app: INestApplication<App>;
let dropDatabase: () => Promise<void>;
let organizerSlug: string;
const events: Record<string, { id: string; slug: string }> = {};
const refs = { city: '', abroad: '', artist: '', venue: '' };

beforeAll(async () => {
  dropDatabase = await useOwnDatabase('discovery_search');
  app = await createHttpApp();
  await assertOwnDatabase(app, 'discovery_search');

  const prisma = app.get(PrismaService);
  const owner = await createAccount(app);
  const organization = await createOrganization(app, owner);

  organizerSlug = organization.slug;
  await connectPayouts(app, organization.id);
  await prisma.organization.update({
    where: { id: organization.id },
    data: { about: 'Gigs by the lake.', profileLinks: ['https://example.com/riverside'] },
  });

  const pokhara = await createCity(app);
  const sydney = await createCity(app, 'AU');
  const artist = await createArtist(app, 'Sabin Rai');
  const venue = await createVenue(app, 'Lakeside Hall', pokhara.id);
  const { publish } = discoveryFixtures(app, owner, organization.id);
  const at = (start: number, end = start) => ({
    startsAt: `${day(start)}T15:00:00.000Z`,
    endsAt: `${day(end)}T22:00:00.000Z`,
  });

  Object.assign(refs, {
    city: pokhara.slug,
    abroad: sydney.slug,
    artist: artist.slug,
    venue: venue.slug,
  });

  events.gig = await publish(
    { name: 'Phewa Lake Sessions', eventType: 'GIG', ...at(2) },
    { cityId: pokhara.id, venueId: venue.id, artistIds: [artist.id] },
  );
  events.nepali = await publish(
    { name: 'धुन नाइट्स', eventType: 'GIG', ...at(3) },
    { cityId: pokhara.id },
  );
  events.festival = await publish(
    { name: 'Valley Festival', eventType: 'FESTIVAL', ...at(1, 5) },
    { cityId: pokhara.id, priceMinor: 0, alsoPaidMinor: 3000 },
  );
  events.abroad = await publish(
    { name: 'Dashain in Sydney', eventType: 'COMMUNITY', ...at(4) },
    { cityId: sydney.id, priceMinor: 5000 },
  );

  // A second, later date for the gig: it is still one card, at its first date.
  await prisma.occurrence.create({
    data: {
      eventId: events.gig.id,
      organizationId: organization.id,
      startsAt: new Date(`${day(9)}T15:00:00.000Z`),
      endsAt: new Date(`${day(9)}T22:00:00.000Z`),
    },
  });

  await app.get(PublicEventPrices).refreshDue();
});

afterAll(async () => {
  await app.close();
  await dropDatabase();
});

describe('discovery search', () => {
  it('lists one card per event, soonest first, with category, place and an all-in price', async () => {
    const { items, nextCursor } = await listPublic(app);

    expect(items.map(({ slug }) => slug)).toEqual(
      ['festival', 'gig', 'nepali', 'abroad'].map((key) => events[key]?.slug),
    );
    expect(nextCursor).toBeNull();
    expect(items[1]).toMatchObject({
      category: 'GIG',
      startsAt: `${day(2)}T15:00:00.000Z`,
      organiserSlug: organizerSlug,
      place: { slug: refs.city, nameNe: 'पोखरा' },
      // £20 plus 1.5% and 35p, as the event page says.
      fromPrice: { amountMinor: 2065, currency: 'GBP' },
      fromPaidPrice: null,
      featured: false,
      updatedAt: expect.any(String) as string,
    });
    // Free entry, and camping at £30 plus 1.5% and 35p: the card says both (decision 788).
    expect(items[0]).toMatchObject({
      fromPrice: { amountMinor: 0, currency: 'GBP' },
      fromPaidPrice: { amountMinor: 3080, currency: 'GBP' },
    });
  });

  it('agrees with the event page about the price', async () => {
    const page = await request(app.getHttpServer())
      .get(`/v1/public/events/${events.gig?.slug ?? ''}/availability`)
      .expect(200);
    const [card] = (await listPublic(app, { q: 'phewa' })).items;

    expect(card?.fromPrice).toEqual((page.body as { fromPrice: unknown }).fromPrice);
  });

  it('pages by cursor, with nothing twice and nothing missed', async () => {
    const first = await listPublic(app, { limit: '3' });
    const second = await listPublic(app, { limit: '3', cursor: first.nextCursor ?? '' });

    expect(first.items).toHaveLength(3);
    expect(second.items).toHaveLength(1);
    expect(second.nextCursor).toBeNull();
    expect([...slugsOf(first), ...slugsOf(second)]).toEqual(slugsOf(await listPublic(app)));
  });

  it.each([
    ['a half-typed word', { q: 'phew' }, ['gig']],
    ['Devanagari', { q: 'नाइट' }, ['nepali']],
    ['an artist, with a typo', { q: 'sabn rai' }, ['gig']],
    ['a venue', { q: 'lakeside hall' }, ['gig']],
    ['a category', { category: 'FESTIVAL' }, ['festival']],
    ['a city', { city: 'pokhara-placeholder' }, ['festival', 'gig', 'nepali']],
    ['an artist', { artist: 'artist-placeholder' }, ['gig']],
    ['a venue page', { venue: 'venue-placeholder' }, ['gig']],
    ['free', { price: 'FREE' }, ['festival']],
    ['a top price', { maxPrice: '2100', currency: 'GBP' }, ['festival', 'gig', 'nepali']],
    ['abroad', { abroad: 'true' }, ['abroad']],
    // Overlapping, not contained: the festival runs from the 1st to the 5th.
    [
      'a window',
      { from: `${day(4)}T00:00:00.000Z`, to: `${day(5)}T00:00:00.000Z` },
      ['festival', 'abroad'],
    ],
    ['a window for a later date', { from: `${day(8)}T00:00:00.000Z` }, ['gig']],
  ])('finds by %s', async (_, query, expected) => {
    const resolved = Object.fromEntries(
      Object.entries(query).map(([key, value]) => [
        key,
        value.endsWith('-placeholder') ? refs[key as 'city' | 'artist' | 'venue'] : value,
      ]),
    );

    expect(slugsOf(await listPublic(app, resolved))).toEqual(
      expected.map((key) => events[key]?.slug),
    );
  });
});

describe('discovery pages and the featured shelf', () => {
  it('refuses what it cannot read', async () => {
    const get = (query: Record<string, string>) =>
      request(app.getHttpServer()).get('/v1/public/events').query(query);

    expect((await get({ cursor: 'made-up' }).expect(422)).body).toMatchObject({
      code: 'INVALID_CURSOR',
    });
    await get({ maxPrice: '100' }).expect(422);
    await get({ sort: 'price' }).expect(422);
    await get({ from: `${day(5)}T00:00:00.000Z`, to: `${day(4)}T00:00:00.000Z` }).expect(422);
  });

  it('falls back to the soonest until staff feature something, then keeps their order', async () => {
    expect(slugsOf(await listPublic(app, { featured: 'true' }))[0]).toBe(events.festival?.slug);

    const prisma = app.get(PrismaService);

    await prisma.eventListing.update({
      where: { eventId: events.abroad?.id },
      data: { featuredRank: 1 },
    });
    await prisma.eventListing.update({
      where: { eventId: events.nepali?.id },
      data: { featuredRank: 2 },
    });

    const chosen = await listPublic(app, { featured: 'true' });

    expect(slugsOf(chosen)).toEqual([events.abroad?.slug, events.nepali?.slug]);
    // So the home page labels its poster Featured only when staff chose it.
    expect(chosen.items.every(({ featured }) => featured)).toBe(true);
  });

  it('gives the event page its city, venue, lineup and organiser', async () => {
    const response = await request(app.getHttpServer())
      .get(`/v1/public/events/${events.gig?.slug ?? ''}`)
      .expect(200);

    expect(publicEventSchema.parse(response.body)).toMatchObject({
      eventType: 'GIG',
      organiserSlug: organizerSlug,
      place: { slug: refs.city },
      venue: { slug: refs.venue, name: 'Lakeside Hall' },
      lineup: [{ slug: refs.artist, name: 'Sabin Rai' }],
    });
  });

  it("shows the organiser's public profile", async () => {
    const response = await request(app.getHttpServer())
      .get(`/v1/public/organizers/${organizerSlug}`)
      .expect(200);

    expect(publicOrganizerSchema.parse(response.body)).toMatchObject({
      about: 'Gigs by the lake.',
      links: ['https://example.com/riverside'],
      logoUrl: null,
      upcomingCount: 4,
    });
  });
});
