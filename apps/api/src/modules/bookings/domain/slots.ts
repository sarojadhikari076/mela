import type { SlotState } from '@mela/contracts';

/**
 * What a hall, a shift and a day are to a manager (doc 22, P1d): free, or taken by a booking, or
 * taken because a booking stands in a hall this one shares. Pure, so the calendar's answer is
 * tested without a database; the database's exclusion constraint (`hall_block`) is what refuses a
 * second booking, and this only has to agree with it.
 *
 * Time here is local minutes counted from 1 January 1970 in the venue's own clock. Nepal has no
 * daylight saving, so a local minute is always the same instant (decision 693), and a shift that
 * runs past midnight overlaps the next morning exactly as the constraint's ranges do.
 */

const MINUTES_IN_A_DAY = 1_440;
const MS_IN_A_DAY = 86_400_000;

export type HallShape = { id: string; partIds: readonly string[] };
export type ShiftTimes = { id: string; startMinute: number; endMinute: number };

/** A booking that stands in a hall: held, confirmed or completed. */
export type Occupant = {
  bookingId: string;
  status: 'HELD' | 'CONFIRMED' | 'COMPLETED';
  familyName: string;
  hallId: string;
  shiftId: string;
  date: string;
  heldUntil: Date | null;
};

export type SlotAnswer = {
  hallId: string;
  shiftId: string;
  state: SlotState;
  bookingId: string | null;
  familyName: string | null;
  heldUntil: Date | null;
};

/** The physical halls a booking of this hall blocks: its parts, or itself when it is single. */
export function physicalParts(hall: HallShape): readonly string[] {
  return hall.partIds.length > 0 ? hall.partIds : [hall.id];
}

function dayNumber(date: string): number {
  return Math.round(Date.parse(`${date}T00:00:00Z`) / MS_IN_A_DAY);
}

/** A shift on a day, as local minutes `[start, end)`. */
function slotMinutes(date: string, shift: ShiftTimes): [number, number] {
  const base = dayNumber(date) * MINUTES_IN_A_DAY;

  return [base + shift.startMinute, base + shift.endMinute];
}

const overlaps = ([a, b]: [number, number], [c, d]: [number, number]) => a < d && c < b;

/** What `stillStands` reads of a booking or an occupant. */
type HoldArgs = { status: string; heldUntil: Date | null };

/**
 * A hold whose time has passed no longer stands, even before the sweeper releases it: the hall is
 * free for anyone, and nothing on the booking, a quote, a change or money, revives it. The one
 * rule every step asks (decision 1056).
 */
export function stillStands(booking: HoldArgs, now: Date): boolean {
  return booking.status !== 'HELD' || (booking.heldUntil !== null && booking.heldUntil > now);
}

type Placed = Occupant & { parts: ReadonlySet<string>; minutes: [number, number] };

/**
 * Every hall and shift on each day, in the order given. A booking of exactly this hall and shift
 * on this day shows its own state; one elsewhere that shares a physical hall at an overlapping
 * time shows as BLOCKED, naming it. Occupants on unknown halls or shifts are ignored.
 */
export function slotStates(
  days: readonly string[],
  halls: readonly HallShape[],
  shifts: readonly ShiftTimes[],
  occupants: readonly Occupant[],
  now: Date,
): Map<string, SlotAnswer[]> {
  const hallById = new Map(halls.map((hall) => [hall.id, hall]));
  const shiftById = new Map(shifts.map((shift) => [shift.id, shift]));
  const placed: Placed[] = occupants.flatMap((occupant) => {
    const hall = hallById.get(occupant.hallId);
    const shift = shiftById.get(occupant.shiftId);

    return hall && shift && stillStands(occupant, now)
      ? [
          {
            ...occupant,
            parts: new Set(physicalParts(hall)),
            minutes: slotMinutes(occupant.date, shift),
          },
        ]
      : [];
  });

  return new Map(
    days.map((date) => [
      date,
      halls.flatMap((hall) => shifts.map((shift) => answer(date, hall, shift, placed))),
    ]),
  );
}

function answer(
  date: string,
  hall: HallShape,
  shift: ShiftTimes,
  placed: readonly Placed[],
): SlotAnswer {
  const free = { hallId: hall.id, shiftId: shift.id };
  const own = placed.find(
    (occupant) =>
      occupant.hallId === hall.id && occupant.shiftId === shift.id && occupant.date === date,
  );
  const minutes = slotMinutes(date, shift);
  const parts = physicalParts(hall);
  const other =
    own ??
    placed.find(
      (occupant) =>
        overlaps(occupant.minutes, minutes) && parts.some((part) => occupant.parts.has(part)),
    );

  if (!other) {
    return { ...free, state: 'FREE', bookingId: null, familyName: null, heldUntil: null };
  }

  return {
    ...free,
    state: own ? own.status : 'BLOCKED',
    bookingId: other.bookingId,
    familyName: other.familyName,
    heldUntil: other.status === 'HELD' ? other.heldUntil : null,
  };
}

/** Where a slot stands: its physical halls, sorted so every writer takes them in one order. */
export type SlotPlacement = {
  partIds: readonly string[];
  date: string;
  startMinute: number;
  endMinute: number;
};

/** A hall for a shift on a day, by id. */
export type SlotAt = { hallId: string; shiftId: string; date: string };

/** Null when the hall or shift isn't one in use at this venue. */
export function placementOf(
  slot: SlotAt,
  halls: readonly HallShape[],
  shifts: readonly ShiftTimes[],
): SlotPlacement | null {
  const hall = halls.find(({ id }) => id === slot.hallId);
  const shift = shifts.find(({ id }) => id === slot.shiftId);

  return hall && shift
    ? {
        partIds: physicalParts(hall).toSorted(),
        date: slot.date,
        startMinute: shift.startMinute,
        endMinute: shift.endMinute,
      }
    : null;
}

/** Whether two placements share a physical hall at an overlapping time. */
export function clashes(first: SlotPlacement, second: SlotPlacement): boolean {
  const shared = first.partIds.some((part) => second.partIds.includes(part));

  return (
    shared &&
    overlaps(
      slotMinutes(first.date, { id: '', ...first }),
      slotMinutes(second.date, { id: '', ...second }),
    )
  );
}

/** Nepal's offset from UTC, which never changes: it keeps no daylight saving (decision 693). */
const NEPAL_OFFSET_MINUTES = 345;
const MS_IN_A_MINUTE = 60_000;

/** The instant a slot starts, so a shift already under way today can't be held. */
export function startsAt({ date, startMinute }: SlotPlacement): Date {
  return new Date(
    Date.parse(`${date}T00:00:00Z`) + (startMinute - NEPAL_OFFSET_MINUTES) * MS_IN_A_MINUTE,
  );
}
