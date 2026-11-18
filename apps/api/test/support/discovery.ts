import { randomUUID } from 'node:crypto';

import { eventSchema, publicEventListSchema } from '@mela/contracts';
import type { PublicEventList } from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';

import { PrismaService } from '#core/database/prisma.service.js';

import { DASHBOARD_ORIGIN, type Account } from './accounts.js';
import { eventPayload, ticketTypePayload, type EventPayload } from './payloads.js';

/** How a test event is placed in discovery. Everything defaults to listed and approved. */
export type Listing = {
  isListed?: boolean;
  discovery?: 'PENDING' | 'APPROVED' | 'REJECTED';
  cityId?: string | null;
  venueId?: string | null;
  artistIds?: string[];
  priceMinor?: number;
  /** A second, paid ticket beside the first, as a mixed free and paid event has. */
  alsoPaidMinor?: number;
};

/**
 * Builds published events the way an organiser would, through the API, then places them in
 * discovery directly: the event form's city, venue and lineup arrive in slice C3, and listing
 * decisions are the console's (decision 307), neither of which these tests are about.
 */
export function discoveryFixtures(
  app: INestApplication<App>,
  owner: Account,
  organizationId: string,
) {
  const prisma = app.get(PrismaService);
  const eventsPath = `/v1/organizations/${organizationId}/events`;
  const send = (path: string, version?: number) => {
    const call = request(app.getHttpServer())
      .post(path)
      .set('Cookie', owner.cookie)
      .set('Origin', DASHBOARD_ORIGIN);

    return version === undefined ? call : call.set('If-Match', String(version));
  };

  async function publish(details: Partial<EventPayload>, listing: Listing = {}) {
    const created = await send(eventsPath)
      .send(eventPayload({ refundPolicy: 'UP_TO_7_DAYS', ...details }))
      .expect(201);
    const event = eventSchema.parse(created.body);
    const category = await send(`${eventsPath}/${event.id}/ticket-categories`)
      .send({ name: 'General', description: '' })
      .expect(201);
    const categoryId = (category.body as { id: string }).id;

    await send(`${eventsPath}/${event.id}/ticket-types`)
      .send(
        ticketTypePayload(categoryId, {
          priceMinor: listing.priceMinor ?? 2000,
          kind: listing.priceMinor === 0 ? 'FREE' : 'PAID',
        }),
      )
      .expect(201);

    if (listing.alsoPaidMinor !== undefined) {
      await send(`${eventsPath}/${event.id}/ticket-types`)
        .send(ticketTypePayload(categoryId, { name: 'Camping', priceMinor: listing.alsoPaidMinor }))
        .expect(201);
    }

    const { version } = await prisma.event.findUniqueOrThrow({ where: { id: event.id } });

    await send(`${eventsPath}/${event.id}/publish`, version).expect(200);
    await prisma.event.update({
      where: { id: event.id },
      data: {
        isListed: listing.isListed ?? true,
        discovery: listing.discovery ?? 'APPROVED',
        cityId: listing.cityId ?? null,
        venueId: listing.venueId ?? null,
      },
    });
    await prisma.eventArtist.createMany({
      data: (listing.artistIds ?? []).map((artistId, position) => ({
        eventId: event.id,
        artistId,
        organizationId,
        position,
      })),
    });

    return event;
  }

  return { publish };
}

/** A city of the test's own, so counts and filters see only what the test made. */
export async function createCity(app: INestApplication<App>, countryCode = 'NP') {
  const slug = `city-${randomUUID().slice(0, 8)}`;

  return app.get(PrismaService).city.create({
    data: { slug, name: `Town ${slug}`, nameNe: 'पोखरा', countryCode, timezone: 'Asia/Kathmandu' },
  });
}

export async function createArtist(app: INestApplication<App>, name: string) {
  const slug = `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${randomUUID().slice(0, 6)}`;

  return app.get(PrismaService).artist.create({ data: { slug, name } });
}

export async function createVenue(app: INestApplication<App>, name: string, cityId: string) {
  const slug = `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${randomUUID().slice(0, 6)}`;

  return app
    .get(PrismaService)
    .venue.create({ data: { slug, name, cityId, address: '1 Lakeside' } });
}

/** `GET /v1/public/events` with the given filters, parsed. */
export async function listPublic(
  app: INestApplication<App>,
  query: Record<string, string> = {},
): Promise<PublicEventList> {
  const response = await request(app.getHttpServer())
    .get('/v1/public/events')
    .query(query)
    .expect(200);

  return publicEventListSchema.parse(response.body);
}

export const slugsOf = (list: PublicEventList) => list.items.map(({ slug }) => slug);
