import type { BookingStatus, DelegatePermission, FamilyBooking } from '@mela/contracts';

import { isWithinOfflineWindow, proofNumber, waitingCount, type TableBook } from './gift-table.js';

/**
 * Whether the gift table opens on a phone (P2d, decision 952), the storefront's and Mela's alike:
 * from Mela's answer with signal, which says afresh whether this number may write; from the phone's
 * own book without, for the number that wrote it, within the offline window.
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
  /** Another number's gifts are waiting on this phone, and only that number may send them. */
  | { state: 'otherWriter'; waiting: number }
  | { state: 'ready' };

export type OpenedTable = {
  opening: TableOpening;
  book: TableBook | null;
  isOnline: boolean;
  /** The proof was refused: the phone forgets it, but never the gifts written with it. */
  shouldForget?: boolean;
};

/** What Mela is asked with: the proof, its number, and that number's book on this phone. */
export type TableAsk = { token: string; writer: string; mine: TableBook | null };

/** Mela's read of the family's page, or the status it refused with: null when nothing answered. */
export type TableAnswer = { booking: FamilyBooking } | { status: number | null };

const UNAUTHORISED = 401;
const NOT_FOUND = 404;

type Shut = Exclude<TableOpening['state'], 'otherWriter' | 'ready'>;

const shut = (state: Shut): OpenedTable => ({ opening: { state }, book: null, isOnline: true });

/**
 * Before asking Mela: no proof opens the gate, and another number's unsent gifts keep this one
 * out, since only the number that wrote them may send them. Otherwise, who to ask about.
 */
export function beforeOpening(
  token: string | null,
  kept: TableBook | null,
): OpenedTable | TableAsk {
  if (!token) {
    return shut('gate');
  }

  const writer = proofNumber(token);

  if (kept && kept.writer !== writer && waitingCount(kept) > 0) {
    return {
      opening: { state: 'otherWriter', waiting: waitingCount(kept) },
      book: null,
      isOnline: true,
    };
  }

  return { token, writer, mine: kept?.writer === writer ? kept : null };
}

/** The table from Mela's answer: writable by this number on an agreed function, or why not. */
function fromBooking(booking: FamilyBooking, { writer, mine }: TableAsk, now: Date): OpenedTable {
  const access = giftsAccess(booking.access.permissions, booking.status);

  if (!access.writes) {
    return shut('notAllowed');
  }

  if (!access.isOpen) {
    return shut('closed');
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
    return { ...shut('gate'), shouldForget: true };
  }

  return shut(answer.status === NOT_FOUND ? 'missing' : 'unreachable');
}
