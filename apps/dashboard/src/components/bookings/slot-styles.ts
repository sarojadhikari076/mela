import type { BookingStatus, SlotState } from '@mela/contracts';

/** The word a cell says, a key of `bookings.calendar`. */
export const SLOT_WORDS = {
  FREE: 'free',
  HELD: 'held',
  CONFIRMED: 'booked',
  COMPLETED: 'done',
  BLOCKED: 'taken',
} as const satisfies Record<SlotState, string>;

/** The states in which a booking stands in its hall. */
export const STANDING: readonly BookingStatus[] = ['HELD', 'CONFIRMED', 'COMPLETED'];
