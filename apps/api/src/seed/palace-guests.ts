import type { PrismaClient } from '@mela/db';

import { BOOKING_CHANGED_TOPIC } from '../modules/bookings/domain/booking-topics.js';

import { grantDelegates } from './palace-family.js';

/**
 * The family pack's guests (doc 22, P2b): the Shresthas' wedding has invited households, most
 * answered, a few not, one that can't come and one texted its link; the Karkis' reception a few;
 * the Bhattarais' bratabandha a few (P2c); every other booking none, so the family's page and
 * the venue's counts are seen full, partial and empty. Their son Anish may invite guests.
 * Invented households and numbers.
 *
 * The bookings were confirmed after their households answered, as a family's usually are, so each
 * records the confirmation's `booking.changed` for the worker, which issues their passes for the
 * gate exactly as it would on the night (decision 934).
 */
type SeedHousehold = {
  name: string;
  invited: number;
  phone?: string;
  /** How many said they are coming; absent for a household yet to answer. */
  coming?: number;
  texted?: boolean;
};

const HOUSEHOLDS: Readonly<Record<string, readonly SeedHousehold[]>> = {
  'Shrestha family': [
    { name: 'Rana family, Dhulikhel', invited: 5, coming: 5 },
    {
      name: 'Thapa family, Bhaktapur',
      invited: 4,
      coming: 3,
      phone: '+9779841100101',
      texted: true,
    },
    { name: 'Gurung family, Pokhara', invited: 6, coming: 6 },
    { name: 'Maharjan family, Kirtipur', invited: 3, coming: 0 },
    { name: 'Joshi family, Lalitpur', invited: 4, coming: 4 },
    { name: 'Karki family, Baneshwor', invited: 2, phone: '+9779851100106' },
    { name: 'Bajracharya family, Patan', invited: 5 },
    { name: 'Shakya family, Kathmandu', invited: 3, coming: 2 },
  ],
  'Karki family': [
    { name: 'Adhikari family, Chabahil', invited: 4, coming: 4 },
    { name: 'Poudel family, Koteshwor', invited: 3 },
  ],
  // P2c: the bratabandha's households answered while it was held; their passes for the gate come
  // with the confirmation the worker follows (`e2e/family-passes.spec.ts`, the door's own spec).
  'Bhattarai family': [
    { name: 'Pandey family, Baluwatar', invited: 5, coming: 5 },
    { name: 'Khadka family, Budhanilkantha', invited: 4, coming: 3 },
    { name: 'Basnet family, Kalanki', invited: 3, coming: 3 },
    { name: 'Dahal family, Sanepa', invited: 2 },
  ],
};

/** Who among the Shresthas' delegates may invite guests (`palace-family.ts` adds them). */
const INVITERS = ['Anish Shrestha'];

const MINUTE_MS = 60_000;
const DAY_MS = 86_400_000;

/** Safe to repeat: a booking that already has households is left as it is. */
export async function seedPalaceGuests(
  prisma: PrismaClient,
  organizationId: string,
): Promise<void> {
  const now = Date.now();

  for (const [familyName, households] of Object.entries(HOUSEHOLDS)) {
    const booking = await prisma.booking.findFirst({
      where: { organizationId, familyName, status: 'CONFIRMED' },
      select: { id: true },
    });

    if (!booking || (await prisma.household.count({ where: { bookingId: booking.id } })) > 0) {
      continue;
    }

    for (const [index, household] of households.entries()) {
      const createdAt = new Date(now - 4 * DAY_MS + index * MINUTE_MS);
      const answeredAt = new Date(createdAt.getTime() + DAY_MS);

      await prisma.household.create({
        data: {
          organizationId,
          bookingId: booking.id,
          name: household.name,
          invited: household.invited,
          phone: household.phone ?? null,
          rsvpCount: household.coming ?? null,
          rsvpAt: household.coming === undefined ? null : answeredAt,
          textedAt: household.texted ? createdAt : null,
          createdAt,
        },
      });
    }

    await prisma.outboxEvent.create({
      data: {
        topic: BOOKING_CHANGED_TOPIC,
        payload: { organizationId, bookingId: booking.id, change: 'confirmed' },
      },
    });
  }

  await grantDelegates(prisma, { organizationId, name: { in: INVITERS } }, 'GUESTS');
}
