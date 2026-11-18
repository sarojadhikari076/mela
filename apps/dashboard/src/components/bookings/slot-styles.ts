import type { BookingStatus, SlotState } from '@mela/contracts';

/**
 * How a slot looks, in the status tones (decision 740): free is quiet, held amber, booked green.
 * Every cell also says its state in words.
 */
export const SLOT_STYLES: Record<SlotState, string> = {
  FREE: 'text-muted',
  HELD: 'bg-warning-soft text-warning-soft-foreground',
  CONFIRMED: 'bg-success-soft text-success-soft-foreground',
  COMPLETED: 'bg-default text-muted',
  BLOCKED: 'bg-default/50 text-muted',
};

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
