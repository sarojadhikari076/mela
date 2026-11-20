import { attempt, familyControllerView } from '@mela/api-client';
import { familyBookingSchema, type FamilyBooking } from '@mela/contracts';

import { browserApi } from '../../lib/browser-api';
import {
  isWithinOfflineWindow,
  proofNumber,
  waitingCount,
  type TableBook,
} from '../../lib/gift-table';
import { familyHeaders } from '../family/family-session';

const UNAUTHORISED = 401;
const NOT_FOUND = 404;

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

export type Opened = {
  opening: TableOpening;
  book: TableBook | null;
  isOnline: boolean;
  /** The proof was refused: the phone forgets it, but never the gifts written with it. */
  shouldForget?: boolean;
};

type Shut = Exclude<TableOpening['state'], 'otherWriter' | 'ready'>;

const shut = (state: Shut): Opened => ({ opening: { state }, book: null, isOnline: true });

/** The table from Mela's answer: writable by this number on an agreed function, or why not. */
function fromBooking(booking: FamilyBooking, writer: string, mine: TableBook | null): Opened {
  const { permissions } = booking.access;

  if (!permissions.includes('GIFT_TABLE') && !permissions.includes('GIFTS')) {
    return shut('notAllowed');
  }

  if (booking.status !== 'CONFIRMED' && booking.status !== 'COMPLETED') {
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
      reachedAt: new Date().toISOString(),
      entries: mine?.entries ?? [],
    },
  };
}

/** No answer from Mela: the phone's own book, while it is within the offline window. */
function withoutSignal(mine: TableBook | null): Opened {
  return mine && isWithinOfflineWindow(mine, new Date())
    ? { opening: { state: 'ready' }, book: mine, isOnline: false }
    : { opening: { state: 'unreachable' }, book: null, isOnline: false };
}

/**
 * Opens the gift table (decision 952): from Mela with signal, which says afresh whether this
 * number may write here; from the phone's own book without, for the number that wrote it.
 */
export async function openTable(
  bookingId: string,
  token: string | null,
  kept: TableBook | null,
): Promise<Opened> {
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

  const mine = kept?.writer === writer ? kept : null;
  const result = await attempt(() =>
    familyControllerView({
      client: browserApi,
      path: { bookingId },
      headers: familyHeaders(token),
    }),
  );

  if (result.ok) {
    return fromBooking(familyBookingSchema.parse(result.data), writer, mine);
  }

  if (result.status === null) {
    return withoutSignal(mine);
  }

  if (result.status === UNAUTHORISED) {
    return { ...shut('gate'), shouldForget: true };
  }

  return shut(result.status === NOT_FOUND ? 'missing' : 'unreachable');
}
