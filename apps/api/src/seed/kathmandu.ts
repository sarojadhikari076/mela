import type { PrismaClient } from '@mela/db';

import type { SeedEvent } from './event-data.js';
import { seedEvent } from './events.js';
import { seedOrders } from './orders.js';
import { seedUser } from './users.js';

/**
 * A Kathmandu promoter selling in rupees (decision 435), so every screen can be seen in Rs, grouped
 * in lakh and crore, with a catalogue to edit and orders to read. The name, venue and people are
 * invented. Its event is on sale and sends tickets by SMS as well as email (`sms.ts`), and its
 * free student ticket lets the SMS checkout be tried without a wallet.
 */
const ORGANISER = {
  owner: { name: 'Pemba Lama', email: 'pemba@dhunlive.example' },
  organization: {
    name: 'Dhun Live',
    slug: 'dhun-live',
    brandColor: 'INDIGO',
    currency: 'NPR',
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
      // Free, so the SMS checkout can be tried end to end without a wallet (decision 448).
      name: 'Student entry',
      category: 'Entry',
      description: 'Free with a student card at the door.',
      kind: 'FREE',
      priceMinor: 0,
      pools: ['Hall'],
      maxPerOrder: 1,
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

/** Safe to repeat: nothing is written once the organisation exists. */
export async function seedKathmandu(prisma: PrismaClient, password: string) {
  const existing = await prisma.organization.findUnique({
    where: { slug: ORGANISER.organization.slug },
  });

  if (existing) {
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
}
