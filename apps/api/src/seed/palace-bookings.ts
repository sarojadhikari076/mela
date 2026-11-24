import type { Prisma, PrismaClient } from '@mela/db';
import { addDays, dateInNepal } from '@mela/i18n';

/**
 * Utsav Party Palace's book (doc 22, P1d): a booking in every state, a family waiting on a taken
 * evening, a hold that lapsed, a visit and a tasting, so the calendar and the bookings list are seen
 * full. Its days count from the day it is seeded, in Nepal, so the holds stand and the functions
 * are still to come whenever that is: a fixed date would lapse and complete them as the weeks pass.
 * Holds last until 18:00 the day before their function. Invented families.
 */

type SeedSlot = { hall: string; shift: string; day: number };

export type SeedBooking = {
  familyName: string;
  phone: string | null;
  occasion: 'WEDDING' | 'RECEPTION' | 'BRATABANDHA' | 'PASNI' | 'BIRTHDAY';
  source: 'CALL' | 'CHAT' | 'WALK_IN';
  guests: number | null;
  notes?: string;
  status: 'ENQUIRY' | 'HELD' | 'CONFIRMED' | 'COMPLETED' | 'CANCELLED';
  /** `day` counts from the day of seeding: 10 is ten days on, -8 eight days ago. */
  slot?: SeedSlot;
  lapsedDaysAgo?: number;
  /** A hold lapsing this many days from seeding, at 18:00; by default the day before its day. */
  heldForDays?: number;
  cancelReason?: string;
  waitsOn?: SeedSlot;
  appointment?: { kind: 'VISIT' | 'TASTING'; day: number; hour: number; note: string };
};

const BOOKINGS: readonly SeedBooking[] = [
  {
    familyName: 'Shrestha family',
    phone: '+9779841000001',
    occasion: 'WEDDING',
    source: 'WALK_IN',
    guests: 650,
    status: 'CONFIRMED',
    slot: { hall: 'Grand Hall', shift: 'Evening', day: 10 },
    notes:
      'Vegetarian counter for 120 guests. Mandap on the garden side. The groom’s party arrives at 18:30 with a band.',
  },
  {
    familyName: 'Karki family',
    phone: '+9779851000002',
    occasion: 'RECEPTION',
    source: 'CALL',
    guests: 280,
    status: 'CONFIRMED',
    slot: { hall: 'Shubha Hall', shift: 'Evening', day: 17 },
  },
  {
    familyName: 'Bhattarai family',
    phone: '+9779801000003',
    occasion: 'BRATABANDHA',
    source: 'CALL',
    guests: 180,
    status: 'CONFIRMED',
    slot: { hall: 'Mangal Hall', shift: 'Morning', day: 17 },
  },
  {
    familyName: 'Gurung family',
    phone: '+9779861000004',
    occasion: 'WEDDING',
    source: 'CHAT',
    guests: 300,
    notes: 'Wants the stage on the garden side. Deciding between Basic and Standard.',
    status: 'HELD',
    slot: { hall: 'Shubha Hall', shift: 'Whole day', day: 23 },
    appointment: {
      kind: 'TASTING',
      day: 11,
      hour: 13,
      note: 'Standard menu, 6 people',
    },
  },
  {
    familyName: 'Maharjan family',
    phone: '+9779841000005',
    occasion: 'PASNI',
    source: 'CALL',
    guests: 120,
    status: 'HELD',
    slot: { hall: 'Mangal Hall', shift: 'Morning', day: 14 },
  },
  {
    familyName: 'Thapa family',
    phone: '+9779818000006',
    occasion: 'WEDDING',
    source: 'CALL',
    guests: 500,
    notes: 'Only the saait evening will do. Call if it frees.',
    status: 'ENQUIRY',
    waitsOn: { hall: 'Grand Hall', shift: 'Evening', day: 10 },
  },
  {
    familyName: 'Adhikari family',
    phone: '+9779808000007',
    occasion: 'BIRTHDAY',
    source: 'CHAT',
    guests: 120,
    status: 'ENQUIRY',
    appointment: {
      kind: 'VISIT',
      day: 4,
      hour: 11,
      note: 'Coming with the grandparents',
    },
  },
  {
    familyName: 'Rai family',
    phone: null,
    occasion: 'RECEPTION',
    source: 'CALL',
    guests: 250,
    status: 'ENQUIRY',
    slot: { hall: 'Mangal Hall', shift: 'Evening', day: 12 },
    lapsedDaysAgo: 3,
  },
  {
    familyName: 'Tamang family',
    phone: '+9779821000009',
    occasion: 'WEDDING',
    source: 'CALL',
    guests: 400,
    status: 'CANCELLED',
    cancelReason: 'Moved the wedding to Magh',
  },
  {
    familyName: 'Poudel family',
    phone: '+9779841000010',
    occasion: 'WEDDING',
    source: 'WALK_IN',
    guests: 320,
    status: 'COMPLETED',
    slot: { hall: 'Shubha Hall', shift: 'Evening', day: -8 },
  },
];

/** The hours of a hall's shift on a day, as the database's `hall_block` holds them. */
const VENUE_TIME_ZONE = 'Asia/Kathmandu';

type Db = Prisma.TransactionClient;

type Venue = {
  organizationId: string;
  /** The day of seeding in Nepal, `YYYY-MM-DD`, which every booking's day counts from. */
  today: string;
  halls: { id: string; name: string; parts: { partId: string }[] }[];
  shifts: { id: string; name: string; startMinute: number; endMinute: number }[];
};

const atDay = (date: string) => new Date(`${date}T00:00:00Z`);
const DAY_IN_MS = 86_400_000;

/** Longer than Prisma's five seconds, for a loaded machine running several suites at once. */
const SEED_TRANSACTION = { timeout: 60_000, maxWait: 30_000 };

/** A time on a day in Kathmandu, which is 5 hours 45 minutes ahead of UTC all year. */
const inNepal = (date: string, hour: number) =>
  new Date(`${date}T${String(hour).padStart(2, '0')}:00:00+05:45`);

/** A slot by names, as ids, or null when the venue has no such hall or shift. */
function slotIn(venue: Venue, slot: SeedBooking['slot']) {
  const hall = slot && venue.halls.find(({ name }) => name === slot.hall);
  const shift = slot && venue.shifts.find(({ name }) => name === slot.shift);

  return slot && hall && shift ? { hall, shift, date: addDays(venue.today, slot.day) } : null;
}

/** When each step happened, as the booking's state has them. */
function datesOf(booking: SeedBooking, date: string | null) {
  const now = new Date();
  const { status, lapsedDaysAgo } = booking;

  return {
    heldUntil:
      status === 'HELD' && date
        ? inNepal(
            booking.heldForDays === undefined
              ? addDays(date, -1)
              : addDays(dateInNepal(now), booking.heldForDays),
            18,
          )
        : null,
    lapsedAt:
      lapsedDaysAgo === undefined ? null : new Date(now.getTime() - lapsedDaysAgo * DAY_IN_MS),
    confirmedAt: status === 'CONFIRMED' || status === 'COMPLETED' ? now : null,
    completedAt: status === 'COMPLETED' ? now : null,
    cancelledAt: status === 'CANCELLED' ? now : null,
  };
}

/** The booking's row. */
function rowOf(venue: Venue, booking: SeedBooking) {
  const slot = slotIn(venue, booking.slot);

  return {
    organizationId: venue.organizationId,
    status: booking.status,
    source: booking.source,
    occasion: booking.occasion,
    familyName: booking.familyName,
    familyPhone: booking.phone,
    guests: booking.guests,
    notes: booking.notes ?? '',
    hallId: slot?.hall.id ?? null,
    shiftId: slot?.shift.id ?? null,
    date: slot ? atDay(slot.date) : null,
    ...datesOf(booking, slot?.date ?? null),
    cancelReason: booking.cancelReason ?? null,
  };
}

/** The physical halls a standing booking blocks, written as the bookings module writes them. */
async function block(prisma: Db, venue: Venue, bookingId: string, booking: SeedBooking) {
  const slot = slotIn(venue, booking.slot);

  if (!slot || !['HELD', 'CONFIRMED', 'COMPLETED'].includes(booking.status)) {
    return;
  }

  const parts =
    slot.hall.parts.length > 0 ? slot.hall.parts.map(({ partId }) => partId) : [slot.hall.id];

  await prisma.$executeRaw`
    INSERT INTO hall_block (id, organization_id, booking_id, hall_id, during)
    SELECT gen_random_uuid(), ${venue.organizationId}::uuid, ${bookingId}::uuid, part,
           tstzrange(
             (${slot.date}::date + make_interval(mins => ${slot.shift.startMinute}::int)) AT TIME ZONE ${VENUE_TIME_ZONE},
             (${slot.date}::date + make_interval(mins => ${slot.shift.endMinute}::int)) AT TIME ZONE ${VENUE_TIME_ZONE},
             '[)')
    FROM unnest(${parts}::uuid[]) AS part`;
}

/** The slot a family waits on, and a visit or tasting. */
async function addNotes(prisma: Db, venue: Venue, bookingId: string, booking: SeedBooking) {
  const waitsOn = slotIn(venue, booking.waitsOn);
  const { organizationId } = venue;

  if (waitsOn) {
    await prisma.waitlistEntry.create({
      data: {
        organizationId,
        bookingId,
        hallId: waitsOn.hall.id,
        shiftId: waitsOn.shift.id,
        date: atDay(waitsOn.date),
      },
    });
  }

  if (booking.appointment) {
    const { kind, day, hour, note } = booking.appointment;

    await prisma.bookingAppointment.create({
      data: { organizationId, bookingId, kind, note, at: inNepal(addDays(venue.today, day), hour) },
    });
  }
}

/**
 * Safe to repeat: a palace that already has bookings is left as it is. One transaction, so a seed
 * that fails part way leaves none, and the next run writes them all.
 */
export async function seedPalaceBookings(
  prisma: PrismaClient,
  organizationId: string,
): Promise<void> {
  if ((await prisma.booking.count({ where: { organizationId } })) > 0) {
    return;
  }

  await writeBookings(prisma, organizationId, BOOKINGS);
}

/**
 * Writes these bookings as the bookings module would, with their blocks, waits and appointments,
 * days counted from today in Nepal. In one transaction. Callers decide whether to write them.
 */
export async function writeBookings(
  prisma: PrismaClient,
  organizationId: string,
  bookings: readonly SeedBooking[],
): Promise<void> {
  const [halls, shifts, { currency }] = await Promise.all([
    prisma.hall.findMany({
      where: { organizationId },
      select: { id: true, name: true, parts: { select: { partId: true } } },
    }),
    prisma.shift.findMany({
      where: { organizationId },
      select: { id: true, name: true, startMinute: true, endMinute: true },
    }),
    prisma.organization.findUniqueOrThrow({
      where: { id: organizationId },
      select: { currency: true },
    }),
  ]);
  const venue: Venue = { organizationId, today: dateInNepal(new Date()), halls, shifts };

  await prisma.$transaction(async (transaction) => {
    for (const booking of bookings) {
      const { id } = await transaction.booking.create({
        data: { ...rowOf(venue, booking), currency },
        select: { id: true },
      });

      await block(transaction, venue, id, booking);
      await addNotes(transaction, venue, id, booking);
    }
  }, SEED_TRANSACTION);
}
