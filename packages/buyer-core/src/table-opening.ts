import type { BookingStatus, DelegatePermission, FamilyBooking } from '@mela/contracts';

import { isWithinOfflineWindow, waitingCount, type TableBook } from './gift-table.js';

/**
 * Whether the gift table opens on a phone (P2d, decision 952), the storefront's and Mela's alike:
 * from Mela's answer with signal, which says afresh whether this writer may write; from the phone's
 * own book without, for the writer who wrote it, within the offline window. A writer is whoever
 * the phone writes as: on the storefront the number a family proof is for, in Mela the signed-in
 * account (decision 1127).
 */

/** What a family's page offers about gifts: the table to write at, the ledger to read. */
export type GiftsAccess = { writes: boolean; readsLedger: boolean; isOpen: boolean };

/** Gifts are written only at an agreed function, one confirmed or done. */
export const isGiftTableOpen = (status: BookingStatus) =>
  status === 'CONFIRMED' || status === 'COMPLETED';

/** The table for whoever the host trusts with it, the ledger for `GIFTS` (decision 951). */
export function giftsAccess(
  permissions: readonly DelegatePermission[],
  status: BookingStatus,
): GiftsAccess {
  const readsLedger = permissions.includes('GIFTS');

  return {
    readsLedger,
    writes: readsLedger || permissions.includes('GIFT_TABLE'),
    isOpen: isGiftTableOpen(status),
  };
}

/** What the table can do: open a book, or why not. */
export type TableOpening =
  | { state: 'loading' }
  | { state: 'gate' }
  | { state: 'missing' }
  | { state: 'notAllowed' }
  | { state: 'closed' }
  | { state: 'unreachable' }
  /** Another writer's gifts are waiting on this phone, and only that writer may send them. */
  | { state: 'otherWriter'; waiting: number }
  | { state: 'ready' };

export type OpenedTable = {
  opening: TableOpening;
  book: TableBook | null;
  isOnline: boolean;
  /** The proof was refused: the phone forgets it, but never the gifts written with it. */
  shouldForget?: boolean;
};

/** Who Mela is asked about: the writer, and that writer's book on this phone. */
export type TableAsk = { writer: string; mine: TableBook | null };

/** Mela's read of the family's page, or the status it refused with: null when nothing answered. */
export type TableAnswer = { booking: FamilyBooking } | { status: number | null };

const UNAUTHORISED = 401;
const NOT_FOUND = 404;

type Shut = Exclude<TableOpening['state'], 'otherWriter' | 'ready'>;

/** A table that doesn't open, and why. */
export const shutTable = (state: Shut): OpenedTable => ({
  opening: { state },
  book: null,
  isOnline: true,
});

/**
 * Before asking Mela: nobody to write as opens the gate, and another writer's unsent gifts keep
 * this one out, since only the writer who wrote them may send them. Otherwise, who to ask about.
 */
export function beforeOpening(
  writer: string | null,
  kept: TableBook | null,
): OpenedTable | TableAsk {
  if (!writer) {
    return shutTable('gate');
  }

  if (kept && kept.writer !== writer && waitingCount(kept) > 0) {
    return {
      opening: { state: 'otherWriter', waiting: waitingCount(kept) },
      book: null,
      isOnline: true,
    };
  }

  return { writer, mine: kept?.writer === writer ? kept : null };
}

/** The table from Mela's answer: writable by this writer on an agreed function, or why not. */
function fromBooking(booking: FamilyBooking, { writer, mine }: TableAsk, now: Date): OpenedTable {
  const access = giftsAccess(booking.access.permissions, booking.status);

  if (!access.writes) {
    return shutTable('notAllowed');
  }

  if (!access.isOpen) {
    return shutTable('closed');
  }

  return {
    opening: { state: 'ready' },
    isOnline: true,
    book: {
      bookingId: booking.id,
      writer,
      function: {
        familyName: booking.familyName,
        venueName: booking.venueName,
        date: booking.date,
        occasion: booking.occasion,
      },
      reachedAt: now.toISOString(),
      entries: mine?.entries ?? [],
    },
  };
}

/** The table as Mela's answer leaves it, or as the phone's own book has it with no answer. */
export function openedTable(answer: TableAnswer, ask: TableAsk, now: Date): OpenedTable {
  if ('booking' in answer) {
    return fromBooking(answer.booking, ask, now);
  }

  if (answer.status === null) {
    return ask.mine && isWithinOfflineWindow(ask.mine, now)
      ? { opening: { state: 'ready' }, book: ask.mine, isOnline: false }
      : { opening: { state: 'unreachable' }, book: null, isOnline: false };
  }

  if (answer.status === UNAUTHORISED) {
    return { ...shutTable('gate'), shouldForget: true };
  }

  return shutTable(answer.status === NOT_FOUND ? 'missing' : 'unreachable');
}
