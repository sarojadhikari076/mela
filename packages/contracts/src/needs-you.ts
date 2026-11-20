import type { Slot } from './bookings.js';
import type { ForwardBook } from './forward-book.js';

/**
 * Why a family needs a call, most urgent first: a hold about to end, a slot they waited on come
 * free, an enquiry holding nothing, a wait on a slot still taken (decision 824).
 */
export const NEEDS_YOU_REASONS = ['lapsing', 'freed', 'enquiry', 'waiting'] as const;

export type NeedsYouReason = (typeof NEEDS_YOU_REASONS)[number];

export type NeedsYouRow = {
  bookingId: string;
  familyName: string;
  /** The family's number, E.164, to call from a phone; null if none was taken. */
  phone: string | null;
  reason: NeedsYouReason;
  /** The hold's end for a lapsing hold; null otherwise. */
  heldUntil: string | null;
  /** The slot it holds, asks for or waits on, or null for an enquiry with none. */
  slot: Slot | null;
};

type Lists = Pick<ForwardBook, 'lapsing' | 'enquiries' | 'waitlist'>;

/**
 * The forward book's three lists as one, a family once, by its most urgent reason: a manager
 * works down one list of calls rather than finding the same family in two (decision 824).
 */
export function needsYou({ lapsing, enquiries, waitlist }: Lists): NeedsYouRow[] {
  const rows = new Map<string, NeedsYouRow>();
  const add = (row: NeedsYouRow) => {
    if (!rows.has(row.bookingId)) {
      rows.set(row.bookingId, row);
    }
  };
  const waiting = (freed: boolean) =>
    waitlist.items
      .filter(({ freedAt }) => (freedAt !== null) === freed)
      .map(({ bookingId, familyName, phone, hallId, shiftId, date }) => ({
        bookingId,
        familyName,
        phone,
        reason: freed ? ('freed' as const) : ('waiting' as const),
        heldUntil: null,
        slot: { hallId, shiftId, date },
      }));

  for (const booking of lapsing.items) {
    add({
      bookingId: booking.id,
      familyName: booking.familyName,
      phone: booking.phone,
      reason: 'lapsing',
      heldUntil: booking.heldUntil,
      slot: booking.slot,
    });
  }

  waiting(true).forEach(add);

  for (const booking of enquiries.items) {
    add({
      bookingId: booking.id,
      familyName: booking.familyName,
      phone: booking.phone,
      reason: 'enquiry',
      heldUntil: null,
      slot: booking.slot,
    });
  }

  waiting(false).forEach(add);

  return [...rows.values()];
}
