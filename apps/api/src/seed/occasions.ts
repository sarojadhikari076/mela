import { PLAN_TEMPLATES } from '@mela/contracts';
import type { PrismaClient } from '@mela/db';
import { dateInNepal } from '@mela/i18n';

import { templatedCeremonies } from '../modules/occasions/domain/ceremony-dates.js';

import { DAY_MS } from './orders.js';

/** The Pokharel family's host, a number no palace booking knows; its code lands in Mailpit. */
export const FUNCTIONS_HOST_PHONE = '+9779841000004';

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
 * Writes no function once the family has one, but gives the bratabandha its plan and money.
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

/**
 * The Pokharels' bratabandha planned as a family would have it a few weeks out: its checklist with
 * the first two tasks done, the pandit and the caterer added by hand with what was agreed, and an
 * advance paid to the pandit. Added to a function that has none yet, so a database seeded before
 * K1.5 gets them too.
 */
async function seedPlanAndMoney(prisma: PrismaClient, occasionId: string, now: number) {
  if ((await prisma.planTask.count({ where: { occasionId } })) === 0) {
    await prisma.planTask.createMany({
      data: PLAN_TEMPLATES.BRATABANDHA.map(({ key, daysBefore }, position) => ({
        occasionId,
        key,
        daysBefore,
        position,
        doneAt: position < 2 ? new Date(now - (2 - position) * DAY_MS) : null,
      })),
    });
  }

  if ((await prisma.occasionVendor.count({ where: { occasionId } })) > 0) {
    return;
  }

  const pandit = await prisma.occasionVendor.create({
    data: {
      occasionId,
      category: 'PANDIT',
      name: 'हरि प्रसाद अधिकारी',
      phone: '+9779840000003',
      agreedMinor: BigInt(25_000 * 100),
      note: 'व्रतबन्धको बिहान ६ बजे',
    },
  });

  await prisma.vendorPayment.create({
    data: {
      occasionId,
      vendorId: pandit.id,
      amountMinor: BigInt(10_000 * 100),
      paidOn: new Date(`${dateInNepal(new Date(now - 3 * DAY_MS))}T00:00:00Z`),
      method: 'CASH',
      note: 'अग्रिम',
    },
  });
  await prisma.occasionVendor.create({
    data: {
      occasionId,
      category: 'CATERING',
      name: 'Valley Caterers',
      agreedMinor: BigInt(320_000 * 100),
    },
  });
  await prisma.budgetLine.create({
    data: { occasionId, category: 'CATERING', plannedMinor: BigInt(350_000 * 100) },
  });
}

export async function seedOccasions(prisma: PrismaClient): Promise<void> {
  const now = Date.now();
  const hosted = await prisma.occasionMember.findFirst({
    where: { phone: FUNCTIONS_HOST_PHONE, role: 'HOST', occasion: { kind: 'BRATABANDHA' } },
    select: { occasionId: true },
  });

  if (hosted) {
    await seedPlanAndMoney(prisma, hosted.occasionId, now);

    return;
  }

  for (const seeded of FUNCTIONS) {
    const day =
      seeded.daysAhead === null ? null : dateInNepal(new Date(now + seeded.daysAhead * DAY_MS));

    const created = await prisma.occasion.create({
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

    if (seeded.kind === 'BRATABANDHA') {
      await seedPlanAndMoney(prisma, created.id, now);
    }
  }
}
