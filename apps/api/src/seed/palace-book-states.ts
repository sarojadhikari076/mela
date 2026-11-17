import { bookingTermsSchema } from '@mela/contracts';
import type { PrismaClient } from '@mela/db';
import { addDays, dateInNepal } from '@mela/i18n';

import { cancellationSettlement } from '../modules/bookings/domain/booking-changes.js';

import { writeBookings, type SeedBooking } from './palace-bookings.js';
import type { SeedMoney } from './palace-money-data.js';
import { seedMoney } from './palace-payments.js';
import { quoteBookings, type SeedQuote } from './palace-quotes.js';

/**
 * Utsav's book in every state (doc 22, P1i; decision 730), on top of what P1d to P1h seeded, whose
 * hold lapsing tomorrow (the forward book's Lama family) it reuses: an accepted quote waiting for
 * its advance on a saait evening, a family waiting on that sold saait slot, a saait wedding in the
 * Grand Hall paid in full, and a cancellation settled by the terms. The saait days are this year's
 * own, found when the seed runs, and none already has a booking standing on it, so no two of the
 * seed's bookings ever meet in a hall whatever day it runs. Runs after the forward book's seed.
 * Safe to repeat: written once, as a whole.
 */

const MARKER = 'Dahal family';

const DAY_MS = 86_400_000;

const daysFrom = (today: string, date: Date) =>
  Math.round((date.getTime() - Date.parse(`${today}T00:00:00Z`)) / DAY_MS);

/** The days a booking already stands on at the venue, counted from today. */
async function takenDays(prisma: PrismaClient, organizationId: string, today: string) {
  const standing = await prisma.booking.findMany({
    where: {
      organizationId,
      status: { in: ['HELD', 'CONFIRMED', 'COMPLETED'] },
      date: { not: null },
    },
    select: { date: true },
  });

  return new Set(standing.flatMap(({ date }) => (date ? [daysFrom(today, date)] : [])));
}

/**
 * The next two marriage saait days with no booking standing on them, as days from today, or plain
 * free days if the year has too few: Utsav's shifts all end before midnight, so a free day is a
 * free hall.
 */
async function saaitDays(
  prisma: PrismaClient,
  organizationId: string,
  today: string,
): Promise<[number, number]> {
  const [dates, taken] = await Promise.all([
    prisma.saaitDate.findMany({
      where: {
        kind: 'MARRIAGE',
        date: {
          gte: new Date(`${addDays(today, 5)}T00:00:00Z`),
          lte: new Date(`${addDays(today, 90)}T00:00:00Z`),
        },
      },
      orderBy: { date: 'asc' },
    }),
    takenDays(prisma, organizationId, today),
  ]);
  const plain = Array.from({ length: 60 }, (_, index) => 26 + index);
  const [first = 0, second = 0] = [
    ...dates.map(({ date }) => daysFrom(today, date)),
    ...plain,
  ].filter((day, index, all) => !taken.has(day) && all.indexOf(day) === index);

  return [first, second];
}

function bookingsOn(dahalDay: number, kcDay: number): SeedBooking[] {
  return [
    {
      familyName: MARKER,
      phone: '+9779851000016',
      occasion: 'WEDDING',
      source: 'WALK_IN',
      guests: 350,
      notes: 'Quote accepted on the phone; the advance comes with the groom’s father this week.',
      status: 'HELD',
      slot: { hall: 'Shubha Hall', shift: 'Evening', day: dahalDay },
      heldForDays: 3,
    },
    {
      familyName: 'Pandey family',
      phone: '+9779801000013',
      occasion: 'WEDDING',
      source: 'CALL',
      guests: 300,
      notes: 'Wants this saait evening and no other. Call the moment it frees.',
      status: 'ENQUIRY',
      waitsOn: { hall: 'Shubha Hall', shift: 'Evening', day: dahalDay },
    },
    {
      familyName: 'KC family',
      phone: '+9779818000014',
      occasion: 'WEDDING',
      source: 'WALK_IN',
      guests: 700,
      status: 'CONFIRMED',
      slot: { hall: 'Grand Hall', shift: 'Evening', day: kcDay },
    },
    {
      familyName: 'Sharma family',
      phone: '+9779808000015',
      occasion: 'PASNI',
      source: 'CALL',
      guests: 120,
      status: 'CANCELLED',
      cancelReason: 'The family moved the pasni to their village',
      slot: { hall: 'Mangal Hall', shift: 'Morning', day: 45 },
    },
  ];
}

const QUOTES: readonly SeedQuote[] = [
  {
    familyName: MARKER,
    packageName: 'Standard',
    plates: 350,
    addOns: ['Stage decoration'],
    accepted: true,
  },
  {
    familyName: 'KC family',
    packageName: 'Premium',
    plates: 700,
    addOns: ['Stage decoration', 'DJ and sound', 'Mehendi corner'],
    accepted: true,
  },
  { familyName: 'Sharma family', packageName: 'Basic', plates: 120, addOns: [], accepted: true },
];

const MONEY: readonly SeedMoney[] = [
  {
    familyName: 'KC family',
    total: 0,
    payers: [
      { name: 'Bishnu KC', shareBp: 7_000 },
      { name: 'Sarita KC', shareBp: 3_000 },
    ],
    agreedDaysAgo: 20,
    payments: [
      {
        amount: { advanceBp: 7_000 },
        method: 'CASH',
        payer: 'Bishnu KC',
        daysAgo: 20,
        billNumber: '1021',
      },
      {
        amount: 'ADVANCE_LEFT',
        method: 'WALLET',
        payer: 'Sarita KC',
        daysAgo: 19,
        reference: 'KHALTI-5520918',
      },
      {
        amount: 'REST',
        method: 'CHEQUE',
        payer: 'Bishnu KC',
        by: 'admin',
        daysAgo: 1,
        reference: 'Cheque 004417',
        billNumber: '1049',
      },
    ],
  },
  {
    familyName: 'Sharma family',
    total: 0,
    payers: [{ name: 'Gita Sharma', shareBp: 10_000 }],
    agreedDaysAgo: 12,
    payments: [
      {
        amount: 'ADVANCE_LEFT',
        method: 'QR',
        payer: 'Gita Sharma',
        daysAgo: 12,
        reference: 'FP-2611-301144',
        billNumber: '1030',
      },
    ],
  },
];

export async function seedPalaceBookStates(
  prisma: PrismaClient,
  organizationId: string,
): Promise<void> {
  if (await prisma.booking.findFirst({ where: { organizationId, familyName: MARKER } })) {
    return;
  }

  const today = dateInNepal(new Date());
  const [dahalDay, kcDay] = await saaitDays(prisma, organizationId, today);

  await writeBookings(prisma, organizationId, bookingsOn(dahalDay, kcDay));
  await quoteBookings(prisma, organizationId, QUOTES);
  await seedMoney(prisma, organizationId, MONEY);
  await settleCancellation(prisma, organizationId, today);
}

/** The Sharma pasni's cancellation, settled by the terms its family agreed (decision 707). */
async function settleCancellation(
  prisma: PrismaClient,
  organizationId: string,
  today: string,
): Promise<void> {
  const booking = await prisma.booking.findFirst({
    where: { organizationId, familyName: 'Sharma family' },
  });
  const terms = await prisma.bookingTerms.findUnique({ where: { organizationId } });

  if (!booking?.date || booking.totalMinor === null || !terms) {
    return;
  }

  const { _sum } = await prisma.bookingPayment.aggregate({
    where: { bookingId: booking.id, status: 'CONFIRMED' },
    _sum: { amountMinor: true },
  });
  const settled = cancellationSettlement({
    tiers: bookingTermsSchema.parse(terms).cancellation,
    totalMinor: booking.totalMinor,
    paidMinor: _sum.amountMinor ?? 0,
    daysLeft: daysFrom(today, booking.date),
  });

  await prisma.booking.update({
    where: { id: booking.id },
    data: {
      cancelKeepBp: settled.keepBp,
      cancelKeptMinor: settled.keptMinor,
      cancelRefundMinor: settled.refundMinor,
      cancelUnpaidMinor: settled.unpaidMinor,
    },
  });
}
