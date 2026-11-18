import type { PrismaClient } from '@mela/db';

import type { SeedEvent } from './event-data.js';
import { seedEvent } from './events.js';
import { seedOrders } from './orders.js';
import { USERS } from './shared.js';
import { seedUser } from './users.js';

/**
 * A Kathmandu promoter selling in rupees (decision 435), so every screen can be seen in Rs, grouped
 * in lakh and crore, with a catalogue to edit and orders to read. The name, venue and people are
 * invented. Its event is on sale and sends tickets by SMS as well as email (`sms.ts`), and its
 * free student ticket lets the SMS checkout be tried without a wallet.
 */
const ADMIN_EMAIL = USERS[0].email;

const ORGANISER = {
  owner: { name: 'Pemba Lama', email: 'pemba@dhunlive.example' },
  organization: {
    name: 'Dhun Live',
    slug: 'dhun-live',
    brandColor: 'INDIGO',
    currency: 'NPR',
    country: 'NP',
    timeZone: 'Asia/Kathmandu',
  },
} as const;

const KATHMANDU_EVENT: SeedEvent = {
  currency: 'NPR',
  timezone: 'Asia/Kathmandu',
  name: 'Dhun Nights: Kathmandu',
  slug: 'dhun-nights-kathmandu-2027',
  description:
    'An evening of Nepali rock and folk fusion: three bands, a late set, and food from the valley.',
  summary: 'Nepali rock and folk fusion, three bands and a late set.',
  venueName: 'Jhamsikhel Music Hall',
  venueAddress: 'Jhamsikhel Road',
  city: 'Lalitpur',
  status: 'PUBLISHED',
  eventType: 'GIG',
  refundPolicy: 'UP_TO_7_DAYS',
  // 6pm to 11pm in Kathmandu, which is UTC+5:45.
  startsAt: '2027-03-20T12:15:00.000Z',
  endsAt: '2027-03-20T17:15:00.000Z',
  categories: ['Entry', 'Tables'],
  pools: [{ name: 'Hall', capacity: 600, sold: 240 }],
  tickets: [
    {
      name: 'General entry',
      category: 'Entry',
      kind: 'PAID',
      priceMinor: 150_000,
      pools: ['Hall'],
    },
    {
      name: 'Front of stage',
      category: 'Entry',
      kind: 'PAID',
      priceMinor: 300_000,
      pools: ['Hall'],
    },
    {
      // Free, so a free order can be seen getting email only, with no SMS on offer (decision 453).
      name: 'Student entry',
      category: 'Entry',
      description: 'Free with a student card at the door.',
      kind: 'FREE',
      priceMinor: 0,
      ownCapacity: 50,
      maxPerOrder: 1,
      // So a database seeded before it gets it too, without a reset.
      addedLater: true,
    },
    {
      name: 'Table for four',
      category: 'Tables',
      kind: 'PAID',
      priceMinor: 2_000_000,
      ownCapacity: 20,
      ownSold: 4,
      maxPerOrder: 2,
    },
  ],
};

/**
 * The same promoter's Dashain gig in Pokhara, already over, so what it took is past its hold and
 * Dhun Live has money to pay out (decision 466): a paid payout and one waiting (`payouts.ts`).
 */
const POKHARA_EVENT: SeedEvent = {
  currency: 'NPR',
  timezone: 'Asia/Kathmandu',
  name: 'Dhun Nights: Pokhara',
  slug: 'dhun-nights-pokhara-dashain-2026',
  description:
    'A Dashain evening by Phewa Lake: two bands, a folk set at sunset, and sel roti from Lakeside.',
  summary: 'A Dashain evening of Nepali rock and folk by Phewa Lake.',
  venueName: 'Lakeside Open Lawn',
  venueAddress: 'Lakeside Road, Baidam',
  city: 'Pokhara',
  status: 'PUBLISHED',
  eventType: 'GIG',
  refundPolicy: 'UP_TO_7_DAYS',
  // Saturday 17 October 2026, 6pm to 11pm in Pokhara.
  startsAt: '2026-10-17T12:15:00.000Z',
  endsAt: '2026-10-17T17:15:00.000Z',
  categories: ['Entry'],
  pools: [{ name: 'Lawn', capacity: 400, sold: 160 }],
  tickets: [
    {
      name: 'General entry',
      category: 'Entry',
      kind: 'PAID',
      priceMinor: 120_000,
      pools: ['Lawn'],
    },
    {
      name: 'Lakeside deck',
      category: 'Entry',
      kind: 'PAID',
      priceMinor: 250_000,
      pools: ['Lawn'],
    },
  ],
};

/** Its tickets sold before it began, as a real sale's would have. */
const POKHARA_SALE = { vatRateBp: 0, paymentAccountId: null, paidBefore: POKHARA_EVENT.startsAt };

/**
 * `admin@`, the account the owner tests as, is an admin of Dhun Live too, so the rupee event, its
 * SMS setting and its orders are a switch of organisation away rather than another sign-in.
 */
async function seedAdminMember(prisma: PrismaClient, organizationId: string) {
  const admin = await prisma.user.findUnique({ where: { email: ADMIN_EMAIL } });

  if (!admin) {
    return;
  }

  await prisma.member.upsert({
    where: { organizationId_userId: { organizationId, userId: admin.id } },
    update: {},
    create: { organizationId, userId: admin.id, role: 'admin' },
  });
}

/**
 * Safe to repeat. Once the organisation exists, only what the seed has gained since is added: a
 * ticket the event didn't have (`seedEvent` fills those in), and `admin@`'s membership.
 */
export async function seedKathmandu(prisma: PrismaClient, password: string) {
  const existing = await prisma.organization.findUnique({
    where: { slug: ORGANISER.organization.slug },
  });

  if (existing) {
    await seedEvent(prisma, existing.id, KATHMANDU_EVENT);
    await seedEvent(prisma, existing.id, POKHARA_EVENT);
    await seedOrders(prisma, existing.id, POKHARA_EVENT, POKHARA_SALE);
    await seedAdminMember(prisma, existing.id);

    return;
  }

  const ownerId = await seedUser(prisma, ORGANISER.owner, password);
  const organization = await prisma.organization.create({
    data: {
      ...ORGANISER.organization,
      members: { create: { userId: ownerId, role: 'owner' } },
    },
  });

  await seedEvent(prisma, organization.id, KATHMANDU_EVENT);
  // No VAT until Nepal's is built (doc 12, Phase N), and no account: Mela collects in Nepal (427).
  await seedOrders(prisma, organization.id, KATHMANDU_EVENT, {
    vatRateBp: 0,
    paymentAccountId: null,
  });
  await seedEvent(prisma, organization.id, POKHARA_EVENT);
  await seedOrders(prisma, organization.id, POKHARA_EVENT, POKHARA_SALE);
  await seedAdminMember(prisma, organization.id);
}
