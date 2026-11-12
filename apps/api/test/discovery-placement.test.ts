import {
  artistOptionListSchema,
  discoveryCityListSchema,
  eventSchema,
  organizationProfileSchema,
  publicOrganizerSchema,
  venueOptionListSchema,
} from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { PrismaService } from '#core/database/prisma.service.js';

import {
  connectPayouts,
  createAccount,
  createOrganization,
  DASHBOARD_ORIGIN,
  type Account,
} from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';
import { createCity } from './support/discovery.js';
import { eventPayload, type EventPayload } from './support/payloads.js';

/**
 * The event form's city, venue and lineup, and the organiser's profile (decisions 527 and 532).
 * Venues and artists are shared, so each test names its own, with a word no other file uses.
 */
let app: INestApplication<App>;
let owner: Account;
let organizationId: string;
let organizationSlug: string;
let cityId: string;

const orgPath = () => `/v1/organizations/${organizationId}`;
const call = (method: 'get' | 'post' | 'patch' | 'put', path: string, version?: number) => {
  const sent = request(app.getHttpServer())
    [method](`${orgPath()}${path}`)
    .set('Cookie', owner.cookie)
    .set('Origin', DASHBOARD_ORIGIN);

  return version === undefined ? sent : sent.set('If-Match', String(version));
};

async function create(change: Partial<EventPayload>) {
  const response = await call('post', '/events').send(eventPayload(change)).expect(201);

  return eventSchema.parse(response.body);
}

beforeAll(async () => {
  app = await createHttpApp();
  owner = await createAccount(app);
  ({ id: organizationId, slug: organizationSlug } = await createOrganization(app, owner));
  await connectPayouts(app, organizationId);
  cityId = (await createCity(app)).id;
});

afterAll(async () => {
  await app.close();
});

describe('placing an event', () => {
  it('finds or makes the venue and the artists, and keeps the billing order', async () => {
    const first = await create({
      cityId,
      venueId: null,
      venueName: 'Quokka Hall',
      venueAddress: '2 Lake Road',
      lineup: [
        { artistId: null, name: 'Quokka Brass' },
        { artistId: null, name: 'Quokka Singers' },
      ],
    });

    expect(first).toMatchObject({ cityId, venueId: expect.any(String) as string });
    expect(first.lineup.map(({ name }) => name)).toEqual(['Quokka Brass', 'Quokka Singers']);

    // The same hall in other capitals, and a chosen artist: both are the ones already there.
    const second = await create({
      cityId,
      venueId: null,
      venueName: 'QUOKKA HALL',
      lineup: [
        { artistId: first.lineup[1]?.artistId ?? null, name: 'Quokka Singers' },
        { artistId: null, name: 'quokka brass' },
      ],
    });

    expect(second.venueId).toBe(first.venueId);
    expect(second.lineup.map(({ artistId }) => artistId)).toEqual(
      [...first.lineup].reverse().map(({ artistId }) => artistId),
    );
  });

  it('keeps the place on an edit that says nothing of it, and clears it when asked', async () => {
    const event = await create({
      cityId,
      venueId: null,
      venueName: 'Wombat Barn',
      lineup: [{ artistId: null, name: 'Wombat Trio' }],
    });
    const edited = eventSchema.parse(
      (
        await call('patch', `/events/${event.id}`, event.version)
          .send(eventPayload({ name: 'Renamed' }))
          .expect(200)
      ).body,
    );

    expect(edited).toMatchObject({ cityId, venueId: event.venueId, lineup: event.lineup });

    const cleared = eventSchema.parse(
      (
        await call('patch', `/events/${event.id}`, edited.version)
          .send(eventPayload({ cityId: null, lineup: [] }))
          .expect(200)
      ).body,
    );

    expect(cleared).toMatchObject({ cityId: null, venueId: null, lineup: [] });
  });

  it('places the event where a chosen venue is', async () => {
    const venue = await app.get(PrismaService).venue.create({
      data: { slug: `numbat-${organizationId.slice(0, 8)}`, name: 'Numbat Rooms', cityId },
    });
    const event = await create({ venueId: venue.id, venueName: 'Numbat Rooms' });

    expect(event).toMatchObject({ venueId: venue.id, cityId });
  });

  it.each([
    ['a city', { cityId: '0194f3a2-7b1c-7d2e-8f3a-1b2c3d4e5f60' }],
    ['a venue', { venueId: '0194f3a2-7b1c-7d2e-8f3a-1b2c3d4e5f60' }],
    [
      'an artist',
      { lineup: [{ artistId: '0194f3a2-7b1c-7d2e-8f3a-1b2c3d4e5f60', name: 'Nobody' }] },
    ],
  ])("refuses %s that doesn't exist", async (_, change) => {
    const response = await call('post', '/events').send(eventPayload(change)).expect(422);

    expect(response.body).toMatchObject({ code: 'UNKNOWN_PLACE' });
  });
});

describe('what an organiser searches, and their profile', () => {
  it('searches the cities, venues and artists an organiser can pick', async () => {
    await create({
      cityId,
      venueId: null,
      venueName: 'Platypus Yard',
      lineup: [{ artistId: null, name: 'Platypus Choir' }],
    });

    const cities = discoveryCityListSchema.parse(
      (await call('get', '/discovery/cities').expect(200)).body,
    );
    const venues = venueOptionListSchema.parse(
      (await call('get', '/discovery/venues').query({ q: 'platyp', cityId }).expect(200)).body,
    );
    const artists = artistOptionListSchema.parse(
      (await call('get', '/discovery/artists').query({ q: 'platypus c' }).expect(200)).body,
    );

    expect(cities.items.map(({ id }) => id)).toContain(cityId);
    expect(venues.items).toEqual([expect.objectContaining({ name: 'Platypus Yard', cityId })]);
    expect(artists.items.map(({ name }) => name)).toEqual(['Platypus Choir']);
    await request(app.getHttpServer()).get(`${orgPath()}/discovery/cities`).expect(401);
  });

  it("keeps the organiser's public profile, refusing what isn't an https link", async () => {
    const profile = { about: 'Gigs by the lake.', links: ['https://example.com/quokka'] };

    await call('put', '/profile')
      .send({ ...profile, links: ['http://example.com'] })
      .expect(422);
    expect(
      organizationProfileSchema.parse(
        (await call('put', '/profile').send(profile).expect(200)).body,
      ),
    ).toEqual(profile);
    expect((await call('get', '/profile').expect(200)).body).toEqual(profile);

    // Shown on their public page once something of theirs is listed.
    const event = await create({ cityId });

    await app.get(PrismaService).event.update({
      where: { id: event.id },
      data: { status: 'PUBLISHED', isListed: true, discovery: 'APPROVED' },
    });

    const page = await request(app.getHttpServer())
      .get(`/v1/public/organizers/${organizationSlug}`)
      .expect(200);

    expect(publicOrganizerSchema.parse(page.body)).toMatchObject({
      about: profile.about,
      links: profile.links,
    });
  });
});
