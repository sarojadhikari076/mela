import { DEFAULT_CURRENCY } from '@mela/contracts';
import type { PrismaClient } from '@mela/db';

import { EVENTS } from './event-data.js';
import { DAY_MS } from './orders.js';
import { TIMEZONE } from './shared.js';
import { seedUser } from './users.js';

/** Mela's own staff, who use the platform console. The owner runs it as admin. */
const PLATFORM_STAFF = [
  { email: 'admin@mela.com', role: 'ADMIN' },
  { name: 'Sam Support', email: 'support@mela.com', role: 'SUPPORT' },
] as const;

/** Two more organisers, so the console has a review queue and a suspension to look at. */
const OTHER_ORGANISERS = [
  {
    owner: { name: 'Hana Harbour', email: 'hana@harbour-sound.example' },
    organization: { name: 'Harbour Sound Co.', slug: 'harbour-sound', brandColor: 'BLUE' },
    event: {
      name: 'Harbour Lights Weekender',
      slug: 'harbour-lights-weekender',
      venueName: 'The Quay',
      venueAddress: '1 Harbour Road',
      city: 'Bristol',
      startsAt: '2027-08-06T15:00:00.000Z',
      endsAt: '2027-08-08T22:00:00.000Z',
    },
    suspension: null,
  },
  {
    owner: { name: 'Rex Night', email: 'rex@midnight-collective.example' },
    organization: {
      name: 'Midnight Collective',
      slug: 'midnight-collective',
      brandColor: 'VIOLET',
    },
    event: {
      name: 'Warehouse Midnight Rave',
      slug: 'warehouse-midnight-rave',
      venueName: 'Unit 4',
      venueAddress: '12 Dock Lane',
      city: 'Leeds',
      startsAt: '2027-05-14T21:00:00.000Z',
      endsAt: '2027-05-15T05:00:00.000Z',
    },
    suspension: 'Chargebacks above 3% in October. Waiting on ID for the account owner.',
  },
] as const;

/**
 * Staff, other organisers, listing decisions and a few platform log entries. Safe to repeat: each
 * is added only if it's missing, and a decision made in the console is left alone.
 */
export async function seedPlatform(prisma: PrismaClient, password: string) {
  for (const staff of PLATFORM_STAFF) {
    const id =
      'name' in staff
        ? await seedUser(prisma, staff, password)
        : (await prisma.user.findUniqueOrThrow({ where: { email: staff.email } })).id;

    // Only set when missing, so a role changed in the console survives the next seed.
    await prisma.user.updateMany({
      where: { id, platformRole: null },
      data: { platformRole: staff.role },
    });
  }

  const admin = await prisma.user.findUniqueOrThrow({
    where: { email: PLATFORM_STAFF[0].email },
  });

  // Seeded events ask to be listed and are approved, unless staff have decided otherwise. Both
  // sides are needed (doc 14, decision 307), and the home page would be empty without this.
  for (const { slug, status = 'DRAFT' } of EVENTS) {
    const event = await prisma.event.findUniqueOrThrow({ where: { slug } });
    const decided = await prisma.platformAuditEntry.findFirst({ where: { targetId: event.id } });

    if (status === 'PUBLISHED' && !decided) {
      await prisma.event.update({
        where: { id: event.id },
        data: { isListed: true, discovery: 'APPROVED' },
      });
    }
  }

  for (const { owner, organization, event, suspension } of OTHER_ORGANISERS) {
    const ownerId = await seedUser(prisma, owner, password);
    const existing = await prisma.organization.findUnique({ where: { slug: organization.slug } });

    if (existing) {
      continue;
    }

    const created = await prisma.organization.create({
      data: {
        ...organization,
        currency: DEFAULT_CURRENCY,
        country: 'GB',
        timeZone: 'Europe/London',
        members: { create: { userId: ownerId, role: 'owner' } },
        ...(suspension && {
          suspendedAt: new Date(Date.now() - 2 * DAY_MS),
          suspendedReason: suspension,
        }),
      },
    });

    await prisma.event.create({
      data: {
        organizationId: created.id,
        name: event.name,
        slug: event.slug,
        currency: DEFAULT_CURRENCY,
        description: `${event.name}, at ${event.venueName}.`,
        summary: `${event.name}, at ${event.venueName}.`,
        venueName: event.venueName,
        venueAddress: event.venueAddress,
        city: event.city,
        timezone: TIMEZONE,
        status: 'PUBLISHED',
        refundPolicy: 'NO_REFUNDS',
        // Asking to be listed, and not yet decided: which is what puts them in the review queue.
        isListed: true,
        occurrences: {
          create: { startsAt: new Date(event.startsAt), endsAt: new Date(event.endsAt) },
        },
      },
    });

    if (suspension) {
      const by = {
        actorId: admin.id,
        actorName: admin.name,
        actorEmail: admin.email,
        targetType: 'ORGANIZATION',
        targetId: created.id,
        targetLabel: created.name,
      };

      await prisma.platformAuditEntry.create({
        data: { ...by, action: 'ORGANIZATION_SUSPENDED', reason: suspension },
      });
      await prisma.platformAuditEntry.create({
        data: { ...by, action: 'ORGANIZATION_NOTE_ADDED' },
      });
      await prisma.platformNote.create({
        data: {
          organizationId: created.id,
          authorId: admin.id,
          authorName: admin.name,
          body: 'Rex called. Sending a passport scan this week. Reinstate once Stripe clears it.',
        },
      });
    }
  }
}
