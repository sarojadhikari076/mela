import type { BookingStatus } from '@mela/contracts';

/**
 * A booking's state machine (doc 22; decision 692), with no framework: each step names the states
 * it may start from. ENQUIRY → HELD → CONFIRMED → COMPLETED, or CANCELLED. A hold that lapses or is
 * released goes back to ENQUIRY, so the family stays in the book while the hall comes free.
 */
export type BookingStep =
  | 'hold'
  | 'release'
  | 'lapse'
  | 'confirm'
  | 'complete'
  | 'cancel'
  | 'waitlist'
  | 'quote'
  | 'change'
  | 'edit';

const FROM: Record<BookingStep, readonly BookingStatus[]> = {
  /** Holding again while HELD moves the hold to another slot. */
  hold: ['ENQUIRY', 'HELD'],
  release: ['HELD'],
  lapse: ['HELD'],
  /** When the terms' advance is covered (P1e, P1f). */
  confirm: ['HELD'],
  /** A quote is made for a held hall, and replaced until the family accepts one. */
  quote: ['HELD'],
  complete: ['CONFIRMED'],
  /** One with an agreed quote cancels by its terms, with money kept or refunded (P1g). */
  cancel: ['ENQUIRY', 'HELD', 'CONFIRMED'],
  /** A new date or plate count for a booking the family agreed, re-quoted for them (P1g). */
  change: ['HELD', 'CONFIRMED'],
  waitlist: ['ENQUIRY'],
  edit: ['ENQUIRY', 'HELD', 'CONFIRMED'],
};

export function mayTake(step: BookingStep, status: BookingStatus): boolean {
  return FROM[step].includes(status);
}

/** The states in which a booking stands in its hall, which is when its blocks are active. */
export const STANDING: readonly BookingStatus[] = ['HELD', 'CONFIRMED', 'COMPLETED'];
