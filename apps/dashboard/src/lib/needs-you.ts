import type { ForwardBook, Slot } from '@mela/contracts';

/**
 * Why a family needs a call, most urgent first: a hold about to end, a slot they waited on come
 * free, an enquiry holding nothing, a wait on a slot still taken (decision 824).
 */
export const NEEDS_YOU_REASONS = ['lapsing', 'freed', 'enquiry', 'waiting'] as const;

export type NeedsYouReason = (typeof NEEDS_YOU_REASONS)[number];

export type NeedsYouRow = {
  bookingId: string;
  familyName: string;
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
      .map(({ bookingId, familyName, hallId, shiftId, date }) => ({
        bookingId,
        familyName,
        reason: freed ? ('freed' as const) : ('waiting' as const),
        heldUntil: null,
        slot: { hallId, shiftId, date },
      }));

  for (const booking of lapsing.items) {
    add({
      bookingId: booking.id,
      familyName: booking.familyName,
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
      reason: 'enquiry',
      heldUntil: null,
      slot: booking.slot,
    });
  }

  waiting(false).forEach(add);

  return [...rows.values()];
}
