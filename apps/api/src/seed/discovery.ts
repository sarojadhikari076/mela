import type { S3Client } from '@aws-sdk/client-s3';
import type { PrismaClient } from '@mela/db';

import {
  ARTISTS,
  DHUN_LIVE_EVENTS,
  PLACED,
  SAPTARANGI_EVENTS,
  VENUES,
  type DiscoverySeed,
} from './discovery-data.js';
import { seedEvent } from './events.js';
import { seedArtwork } from './images.js';
import { DAY_MS } from './orders.js';

const HOUR_MS = 60 * 60 * 1000;

/** An event dated from today, at 6pm UTC for four hours, so "This week" always has something. */
function dated(seed: DiscoverySeed, now: Date): DiscoverySeed {
  if (seed.soonDays === undefined) {
    return seed;
  }

  const start = new Date(now.getTime() + seed.soonDays * DAY_MS);

  start.setUTCHours(12, 15, 0, 0);

  return {
    ...seed,
    startsAt: start.toISOString(),
    endsAt: new Date(start.getTime() + 4 * HOUR_MS).toISOString(),
  };
}

async function seedPlaces(prisma: PrismaClient) {
  for (const artist of ARTISTS) {
    await prisma.artist.upsert({ where: { slug: artist.slug }, update: {}, create: artist });
  }

  for (const { city, ...venue } of VENUES) {
    const { id: cityId } = await prisma.city.findUniqueOrThrow({ where: { slug: city } });

    await prisma.venue.upsert({
      where: { slug: venue.slug },
      update: {},
      create: { ...venue, cityId },
    });
  }
}

/** Where a seeded event goes, who plays it, and whether it is listed. */
type PlaceArgs = { venue: string; lineup: readonly string[]; list?: boolean };

/**
 * Gives an event its venue, city and lineup, unless it has them already, and lists it when asked
 * to, unless staff have decided otherwise in the console.
 */
async function place(
  prisma: PrismaClient,
  slug: string,
  { venue, lineup, list = true }: PlaceArgs,
) {
  const event = await prisma.event.findUniqueOrThrow({ where: { slug } });
  const found = await prisma.venue.findUniqueOrThrow({ where: { slug: venue } });
  const decided = await prisma.platformAuditEntry.findFirst({ where: { targetId: event.id } });

  await prisma.event.update({
    where: { id: event.id },
    data: {
      venueId: event.venueId ?? found.id,
      cityId: event.cityId ?? found.cityId,
      ...(list && !decided && { isListed: true, discovery: 'APPROVED' }),
    },
  });

  if ((await prisma.eventArtist.count({ where: { eventId: event.id } })) > 0) {
    return event;
  }

  const artists = await prisma.artist.findMany({ where: { slug: { in: [...lineup] } } });

  await prisma.eventArtist.createMany({
    data: lineup.map((artistSlug, position) => ({
      eventId: event.id,
      organizationId: event.organizationId,
      artistId: artists.find(({ slug: found }) => found === artistSlug)?.id ?? '',
      position,
    })),
  });

  return event;
}

async function seedListed(
  prisma: PrismaClient,
  storage: S3Client,
  organizerSlug: string,
  seeds: DiscoverySeed[],
) {
  const organization = await prisma.organization.findUnique({ where: { slug: organizerSlug } });

  if (!organization) {
    return;
  }

  for (const seed of seeds.map((each) => dated(each, new Date()))) {
    const isNew = (await prisma.event.findUnique({ where: { slug: seed.slug } })) === null;

    await seedEvent(prisma, organization.id, seed);
    await seedArtwork(prisma, storage, organization.id, seed);

    const event = await place(prisma, seed.slug, seed);

    // Featured once, when first seeded, so a shelf staff have rearranged stays theirs.
    if (isNew && seed.featuredRank !== undefined) {
      await prisma.eventListing.upsert({
        where: { eventId: event.id },
        update: { featuredRank: seed.featuredRank, featuredAt: new Date() },
        create: { eventId: event.id, featuredRank: seed.featuredRank, featuredAt: new Date() },
      });
    }
  }
}

/**
 * Discovery's shared artists and venues, the events that use them, and a featured shelf. Runs
 * after Dhun Live and Saptarangi exist. Safe to repeat. Prices are filled in by the worker within a
 * minute (decision 523), as they would be for any organiser.
 */
export async function seedDiscovery(prisma: PrismaClient, storage: S3Client) {
  await seedPlaces(prisma);
  await seedListed(prisma, storage, 'dhun-live', DHUN_LIVE_EVENTS);
  await seedListed(prisma, storage, 'saptarangi-events', SAPTARANGI_EVENTS);

  for (const { slug, ...placed } of PLACED) {
    if (await prisma.event.findUnique({ where: { slug } })) {
      await place(prisma, slug, placed);
    }
  }
}
