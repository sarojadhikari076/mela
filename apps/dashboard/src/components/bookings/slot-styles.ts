import type { BookingStatus, SlotState } from '@mela/contracts';

/**
 * How a slot looks, by its state: green free, amber held, the accent for booked, grey for a hall
 * taken because one it shares a room with is booked. Colour is never the only sign: every cell
 * says its state in words too.
 */
export const SLOT_STYLES: Record<SlotState, string> = {
  FREE: 'bg-success-soft text-success-soft-foreground',
  HELD: 'bg-warning-soft text-warning-soft-foreground',
  CONFIRMED: 'bg-accent-soft text-accent-soft-foreground',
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

/** A booking's state as a chip: an open enquiry plain, a hold amber, confirmed the accent. */
export const STATUS_COLORS: Record<
  BookingStatus,
  'default' | 'warning' | 'accent' | 'success' | 'danger'
> = {
  ENQUIRY: 'default',
  HELD: 'warning',
  CONFIRMED: 'accent',
  COMPLETED: 'success',
  CANCELLED: 'danger',
};

/** The states in which a booking stands in its hall. */
export const STANDING: readonly BookingStatus[] = ['HELD', 'CONFIRMED', 'COMPLETED'];
