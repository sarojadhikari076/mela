import { DEFAULT_CURRENCY } from '@mela/contracts';
import type { PrismaClient } from '@mela/db';

import { seedAddedTickets, seedCatalog, seedOptions } from './catalog.js';
import type { SeedEvent } from './event-data.js';
import { TIMEZONE } from './shared.js';

/**
 * Whether this event's board has been laid out already. An event seeded with no catalogue at all,
 * such as the empty Community Picnic, has nothing to lay out, so it counts as done.
 */
async function isLaidOut(
  prisma: PrismaClient,
  eventId: string,
  firstCategory: string | undefined,
): Promise<boolean> {
  if (firstCategory === undefined) {
    return true;
  }

  return (
    (await prisma.ticketCategory.findFirst({ where: { eventId, name: firstCategory } })) !== null
  );
}

/**
 * An event that already has its first category keeps the catalogue it has: only options and newly
 * added tickets are filled in. That is deliberate, so a second `pnpm db:seed` never overwrites
 * what an organiser changed on screen — and it is also why a seeded ticket that someone paused or
 * re-opened by hand stays that way for good.
 */
export async function seedEvent(prisma: PrismaClient, organizationId: string, seed: SeedEvent) {
  const { name, slug, description, venueName, venueAddress, city, status = 'DRAFT' } = seed;
  const existing = await prisma.event.findUnique({ where: { slug } });
  const [firstCategory] = seed.categories;
  const options = seed.options ?? [];
  const { eventType, summary, minimumAge, refundPolicy } = seed;
  const lifecycleFields = { eventType, summary, minimumAge, refundPolicy };

  if (existing && (await isLaidOut(prisma, existing.id, firstCategory))) {
    await prisma.$transaction(async (transaction) => {
      // Fills in events seeded before these fields, and leaves anything the owner chose alone.
      if (existing.refundPolicy === null) {
        await transaction.event.update({ where: { id: existing.id }, data: lifecycleFields });
      }

      await seedOptions(transaction, { eventId: existing.id, organizationId }, options);
      await seedAddedTickets(transaction, { eventId: existing.id, organizationId }, seed);
    });

    return;
  }

  await prisma.$transaction(async (transaction) => {
    const event =
      existing ??
      (await transaction.event.create({
        data: {
          organizationId,
          name,
          slug,
          currency: seed.currency ?? DEFAULT_CURRENCY,
          description,
          venueName,
          venueAddress,
          city,
          status,
          ...lifecycleFields,
          timezone: seed.timezone ?? TIMEZONE,
          occurrences: {
            create: { startsAt: new Date(seed.startsAt), endsAt: new Date(seed.endsAt) },
          },
        },
      }));

    await transaction.event.update({ where: { id: event.id }, data: { status } });
    await seedCatalog(transaction, { eventId: event.id, organizationId }, seed);
    await seedOptions(transaction, { eventId: event.id, organizationId }, options);
  });
}
