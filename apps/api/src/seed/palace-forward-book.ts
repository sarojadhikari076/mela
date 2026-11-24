import type { PrismaClient } from '@mela/db';
import { addDays, bikramSambatOfDate, dateInNepal } from '@mela/i18n';

import type { SeedMoney } from './palace-money-data.js';
import { seedMoney } from './palace-payments.js';
import { quoteBookings, type SeedQuote } from './palace-quotes.js';
import { USERS } from './shared.js';

/**
 * The forward book's seed (doc 22, P1h; decision 679). Utsav's P1d bookings start ten days on, so
 * this adds the coming week: a confirmed function in two days with its balance still owed, a hold
 * that lapses tomorrow evening, and a sale on this month's next free saait day, paid in full, so
 * its home is seen full. Both sales were agreed through a quote, as every booking is (911). Sagun Banquet
 * is a second venue with halls and shifts and nothing booked, so a home is seen empty. Days count
 * from the day of seeding in Nepal. Invented families and venue.
 */

const VENUE_TIME_ZONE = 'Asia/Kathmandu';

type Hall = { id: string; name: string; parts: { partId: string }[] };
type Shift = { id: string; name: string; startMinute: number; endMinute: number };
type Placed = { hall: Hall; shift: Shift; date: string };

type WeekBooking = {
  familyName: string;
  familyPhone: string;
  occasion: 'WEDDING' | 'RECEPTION' | 'BRATABANDHA';
  guests: number;
  status: 'HELD' | 'CONFIRMED';
};

const atDay = (date: string) => new Date(`${date}T00:00:00Z`);
const inNepal = (date: string, hour: number) =>
  new Date(`${date}T${String(hour).padStart(2, '0')}:00:00+05:45`);

const partsOf = ({ id, parts }: Hall) =>
  parts.length > 0 ? parts.map(({ partId }) => partId) : [id];

/** Whether no booking stands in these halls at that time: the seed never trips the constraint. */
async function isFree(prisma: PrismaClient, { hall, shift, date }: Placed): Promise<boolean> {
  const [row] = await prisma.$queryRaw<{ taken: boolean }[]>`
    SELECT EXISTS (
      SELECT 1 FROM hall_block
      WHERE released_at IS NULL AND hall_id = ANY(${partsOf(hall)}::uuid[])
        AND during && tstzrange(
          (${date}::date + make_interval(mins => ${shift.startMinute}::int)) AT TIME ZONE ${VENUE_TIME_ZONE},
          (${date}::date + make_interval(mins => ${shift.endMinute}::int)) AT TIME ZONE ${VENUE_TIME_ZONE},
          '[)')
    ) AS taken`;

  return row?.taken === false;
}

/** A standing booking and the blocks it keeps, as the bookings module writes them. */
async function book(
  prisma: PrismaClient,
  organizationId: string,
  booking: WeekBooking,
  placed: Placed,
  heldUntil: Date | null,
): Promise<void> {
  if (!(await isFree(prisma, placed))) {
    return;
  }

  const { hall, shift, date } = placed;

  await prisma.$transaction(async (transaction) => {
    const { id } = await transaction.booking.create({
      data: {
        organizationId,
        // Sagun Banquet prices in rupees, as its quotes and money below do.
        currency: QUIET.currency,
        ...booking,
        source: 'CALL',
        hallId: hall.id,
        shiftId: shift.id,
        date: atDay(date),
        heldUntil,
        confirmedAt: booking.status === 'CONFIRMED' ? new Date() : null,
      },
      select: { id: true },
    });

    await transaction.$executeRaw`
      INSERT INTO hall_block (id, organization_id, booking_id, hall_id, during)
      SELECT gen_random_uuid(), ${organizationId}::uuid, ${id}::uuid, part,
             tstzrange(
               (${date}::date + make_interval(mins => ${shift.startMinute}::int)) AT TIME ZONE ${VENUE_TIME_ZONE},
               (${date}::date + make_interval(mins => ${shift.endMinute}::int)) AT TIME ZONE ${VENUE_TIME_ZONE},
               '[)')
      FROM unnest(${partsOf(hall)}::uuid[]) AS part`;
  });
}

/** This BS month's saait days from tomorrow on, in order. */
async function comingSaaitDays(prisma: PrismaClient, today: string): Promise<string[]> {
  const month = bikramSambatOfDate(today);
  const rows = month
    ? await prisma.saaitDate.findMany({
        where: { bsYear: month.year, bsMonth: month.month, date: { gt: atDay(today) } },
        distinct: ['date'],
        orderBy: { date: 'asc' },
        select: { date: true },
      })
    : [];

  return rows.map(({ date }) => date.toISOString().slice(0, 10));
}

/** What the week's two sales were quoted, from the seeded card's names. */
const WEEK_QUOTES: readonly SeedQuote[] = [
  {
    familyName: 'Basnet family',
    packageName: 'Standard',
    plates: 280,
    addOns: ['Stage decoration'],
    accepted: true,
  },
  {
    familyName: 'Khadka family',
    packageName: 'Premium',
    plates: 500,
    addOns: ['Stage decoration', 'DJ and sound'],
    accepted: true,
  },
];

/** Basnet paid the advance and owes the balance, now due; Khadka has paid it all. */
const WEEK_MONEY: readonly SeedMoney[] = [
  {
    familyName: 'Basnet family',
    total: 0,
    payers: [{ name: 'Prakash Basnet', shareBp: 10_000 }],
    agreedDaysAgo: 21,
    payments: [
      {
        amount: { advanceBp: 10_000 },
        method: 'CASH',
        payer: 'Prakash Basnet',
        daysAgo: 21,
        billNumber: '1018',
      },
    ],
  },
  {
    familyName: 'Khadka family',
    total: 0,
    payers: [
      { name: 'Dipak Khadka', shareBp: 5_000 },
      { name: 'Anita Khadka', shareBp: 5_000 },
    ],
    agreedDaysAgo: 35,
    payments: [
      {
        amount: 'ADVANCE_LEFT',
        method: 'BANK',
        payer: 'Dipak Khadka',
        by: 'admin',
        daysAgo: 35,
        reference: 'GIBL-40917',
        billNumber: '1009',
      },
      {
        amount: 'REST',
        method: 'CHEQUE',
        payer: 'Anita Khadka',
        daysAgo: 3,
        reference: 'Cheque 118204',
        billNumber: '1044',
      },
    ],
  },
];

/** Safe to repeat: each family is booked once, and only where its hall is free. */
export async function seedPalaceWeek(prisma: PrismaClient, organizationId: string): Promise<void> {
  if (
    (await prisma.booking.count({ where: { organizationId, familyName: 'Basnet family' } })) > 0
  ) {
    return;
  }

  const [halls, shifts] = await Promise.all([
    prisma.hall.findMany({
      where: { organizationId },
      select: { id: true, name: true, parts: { select: { partId: true } } },
    }),
    prisma.shift.findMany({
      where: { organizationId },
      select: { id: true, name: true, startMinute: true, endMinute: true },
    }),
  ]);
  const hall = (name: string) => halls.find((each) => each.name === name);
  const shift = (name: string) => shifts.find((each) => each.name === name);
  const [shubha, mangal, grand, morning, evening] = [
    hall('Shubha Hall'),
    hall('Mangal Hall'),
    hall('Grand Hall'),
    shift('Morning'),
    shift('Evening'),
  ];

  if (!shubha || !mangal || !grand || !morning || !evening) {
    return;
  }

  const today = dateInNepal(new Date());
  const [saait] = await comingSaaitDays(prisma, today);

  await book(
    prisma,
    organizationId,
    {
      familyName: 'Basnet family',
      familyPhone: '+9779841234570',
      occasion: 'RECEPTION',
      guests: 280,
      status: 'CONFIRMED',
    },
    { hall: shubha, shift: evening, date: addDays(today, 2) },
    null,
  );
  // Held for a function in four days, until 18:00 tomorrow: a call to make today.
  await book(
    prisma,
    organizationId,
    {
      familyName: 'Lama family',
      familyPhone: '+9779851234571',
      occasion: 'WEDDING',
      guests: 350,
      status: 'HELD',
    },
    { hall: mangal, shift: evening, date: addDays(today, 4) },
    inNepal(addDays(today, 1), 18),
  );

  if (saait) {
    await book(
      prisma,
      organizationId,
      {
        familyName: 'Khadka family',
        familyPhone: '+9779861234572',
        occasion: 'WEDDING',
        guests: 500,
        status: 'CONFIRMED',
      },
      { hall: grand, shift: morning, date: saait },
      null,
    );
  }

  // A family whose hall wasn't free has no booking, and these pass it by.
  await quoteBookings(prisma, organizationId, WEEK_QUOTES);
  await seedMoney(prisma, organizationId, WEEK_MONEY);
}

const QUIET = {
  name: 'Sagun Banquet',
  slug: 'sagun-banquet',
  brandColor: 'TEAL',
  currency: 'NPR',
  country: 'NP',
  timeZone: 'Asia/Kathmandu',
  offers: 'VENUE',
} as const;

/** A second venue with a hall and two shifts and nothing booked. `admin@` runs it. */
export async function seedQuietVenue(prisma: PrismaClient): Promise<void> {
  const admin = await prisma.user.findUnique({ where: { email: USERS[0].email } });

  if (!admin || (await prisma.organization.findUnique({ where: { slug: QUIET.slug } }))) {
    return;
  }

  await prisma.$transaction(async (transaction) => {
    const { id: organizationId } = await transaction.organization.create({
      data: { ...QUIET, members: { create: { userId: admin.id, role: 'owner' } } },
      select: { id: true },
    });

    await transaction.hall.create({
      data: { organizationId, name: 'Sagun Hall', seatedCapacity: 250, floatingCapacity: 350 },
    });
    await transaction.shift.createMany({
      data: [
        { organizationId, name: 'Morning', startMinute: 600, endMinute: 900 },
        { organizationId, name: 'Evening', startMinute: 1020, endMinute: 1320 },
      ],
    });
  });
}
