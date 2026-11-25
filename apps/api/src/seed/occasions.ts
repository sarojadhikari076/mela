import type { PrismaClient } from '@mela/db';
import { dateInNepal } from '@mela/i18n';

import { templatedCeremonies } from '../modules/occasions/domain/ceremony-dates.js';

import { DAY_MS } from './orders.js';

/** The Pokharel family's host, a number no palace booking knows; its code lands in Mailpit. */
const FUNCTIONS_HOST_PHONE = '+9779841000004';

/** Budhanilkantha Municipality, Kathmandu; Lalitpur Metropolitan City. */
const BUDHANILKANTHA = 316;

const LAKH_MINOR = 100_000 * 100;

type SeededFunction = {
  kind: 'BRATABANDHA' | 'WEDDING' | 'PUJA';
  title: string;
  daysAhead: number | null;
  setting: 'HOME' | 'VENUE' | 'UNDECIDED';
  localLevelId: number | null;
  ward: number | null;
  guestEstimate: number | null;
  budgetLakh: number | null;
  cancelled?: boolean;
};

/**
 * One family planning its functions with no venue booked (K1.1, doc 24), so the owner sees each
 * state: a home bratabandha with its day and place, a wedding with no day yet, and a puja it
 * cancelled. Days count from the seed's own day, so the bratabandha is always still to come.
 * Writes nothing once the family has a function.
 */
const FUNCTIONS: SeededFunction[] = [
  {
    kind: 'BRATABANDHA',
    title: 'आरवको व्रतबन्ध',
    daysAhead: 24,
    setting: 'HOME',
    localLevelId: BUDHANILKANTHA,
    ward: 4,
    guestEstimate: 250,
    budgetLakh: 8,
  },
  {
    kind: 'WEDDING',
    title: 'Sita and Ram’s wedding',
    daysAhead: null,
    setting: 'UNDECIDED',
    localLevelId: null,
    ward: null,
    guestEstimate: 600,
    budgetLakh: 35,
  },
  {
    kind: 'PUJA',
    title: 'Satyanarayan puja',
    daysAhead: 9,
    setting: 'HOME',
    localLevelId: BUDHANILKANTHA,
    ward: 4,
    guestEstimate: 40,
    budgetLakh: null,
    cancelled: true,
  },
];

export async function seedOccasions(prisma: PrismaClient): Promise<void> {
  if (await prisma.occasionMember.findFirst({ where: { phone: FUNCTIONS_HOST_PHONE } })) {
    return;
  }

  const now = Date.now();

  for (const seeded of FUNCTIONS) {
    const day =
      seeded.daysAhead === null ? null : dateInNepal(new Date(now + seeded.daysAhead * DAY_MS));

    await prisma.occasion.create({
      data: {
        kind: seeded.kind,
        title: seeded.title,
        date: day === null ? null : new Date(`${day}T00:00:00Z`),
        setting: seeded.setting,
        localLevelId: seeded.localLevelId,
        ward: seeded.ward,
        guestEstimate: seeded.guestEstimate,
        budgetMinor: seeded.budgetLakh === null ? null : BigInt(seeded.budgetLakh * LAKH_MINOR),
        ...(seeded.cancelled ? { status: 'CANCELLED', cancelledAt: new Date(now) } : {}),
        members: { create: { role: 'HOST', phone: FUNCTIONS_HOST_PHONE } },
        ceremonies: {
          create: templatedCeremonies(seeded.kind, day).map(({ kind, date, position }) => ({
            kind,
            date: date === null ? null : new Date(`${date}T00:00:00Z`),
            position,
          })),
        },
      },
    });
  }
}
