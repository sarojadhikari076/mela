import { attempt, familyControllerView } from '@mela/api-client';
import {
  applyTableChange,
  beforeOpening,
  openedTable,
  waitingCount,
  type GiftFields,
  type OpenedTable,
  type TableBook,
  type TableChange,
  type TableOpening,
} from '@mela/buyer-core';
import { familyBookingSchema } from '@mela/contracts';
import { useIsOnline } from '@mela/native/device';
import { randomUUID } from 'expo-crypto';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { familyHeaders } from '../../shared/family/family-api';
import { forgetFamilyProof, type FamilyProof } from '../../shared/family/kept-proofs';
import { sendWaitingGifts, type Sending } from '../../shared/gift-sending';
import { holdTableOnScreen, loadTable, saveTable } from '../../shared/gift-store';
import { api } from '../../shared/session';

/** As the door sends its scans (decision 1007): every fifteen seconds while anything waits. */
const RETRY_MS = 15_000;

/** Opens the table by `@mela/buyer-core`'s rules, which the storefront runs too (decision 952). */
async function openTable(bookingId: string, token: string | null): Promise<OpenedTable> {
  const ask = beforeOpening(token, await loadTable(bookingId).catch(() => null));

  if ('opening' in ask) {
    return ask;
  }

  const result = await attempt(() =>
    familyControllerView({ client: api, path: { bookingId }, headers: familyHeaders(ask.token) }),
  );

  return openedTable(
    result.ok ? { booking: familyBookingSchema.parse(result.data) } : { status: result.status },
    ask,
    new Date(),
  );
}

/** The book in state, in a ref the sends read, and in the phone's database, the database first. */
function useTableBook(bookingId: string) {
  const bookRef = useRef<TableBook | null>(null);
  const [book, setBook] = useState<TableBook | null>(null);
  const show = useCallback((next: TableBook | null) => {
    bookRef.current = next;
    setBook(next);
  }, []);
  const save = useCallback(
    async (next: TableBook) => {
      await saveTable(bookingId, next);
      show(next);
    },
    [bookingId, show],
  );

  return { book, bookRef, save, show };
}

/** Sends while anything waits and sending isn't stopped: now, every 15 s, and on coming back. */
function useKeepSending(isWaiting: boolean, flush: () => Promise<void>) {
  const isOnline = useIsOnline();

  useEffect(() => {
    if (!isWaiting) {
      return;
    }

    void flush();

    const timer = setInterval(() => void flush(), RETRY_MS);
    const returning = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void flush();
      }
    });

    return () => {
      clearInterval(timer);
      returning.remove();
    };
  }, [isWaiting, isOnline, flush]);
}

/**
 * The gift table on this phone (doc 22's P2d, decision 952's rules in Mela's encrypted database):
 * each gift kept on the phone first, then sent to Mela at once with signal and again whenever it
 * returns, so a gift typed in a hall with no signal is never lost. It opens with no signal for
 * twelve hours from Mela's last answer, and only for the number that wrote it.
 */
export function useGiftTable(bookingId: string, proof: FamilyProof | null) {
  const token = proof?.token ?? null;
  const phone = proof?.phone ?? null;
  const [opening, setOpening] = useState<TableOpening>({ state: 'loading' });
  const [sending, setSending] = useState<Sending>({ state: 'idle' });
  const { book, bookRef, save, show } = useTableBook(bookingId);
  const isFlushing = useRef(false);

  // While it's on screen, this table's own loop sends it, and the background leaves it alone.
  useEffect(() => holdTableOnScreen(bookingId), [bookingId]);

  useEffect(() => {
    const run = { isCurrent: true };

    void openTable(bookingId, token).then(async (opened) => {
      if (!run.isCurrent) {
        return;
      }

      if (opened.book) {
        await save(opened.book);
      } else {
        show(null);
      }

      if (opened.shouldForget && phone !== null) {
        forgetFamilyProof(phone);
      }

      setSending(opened.isOnline ? { state: 'idle' } : { state: 'offline' });
      setOpening(opened.opening);
    });

    return () => {
      run.isCurrent = false;
    };
  }, [bookingId, token, phone, save, show]);

  const flush = useCallback(async () => {
    if (isFlushing.current || token === null) {
      return;
    }

    isFlushing.current = true;

    try {
      setSending(await sendWaitingGifts({ current: () => bookRef.current, token, save }));
    } finally {
      isFlushing.current = false;
    }
  }, [token, save, bookRef]);

  const waiting = book ? waitingCount(book) : 0;
  const mayKeepSending = sending.state === 'idle' || sending.state === 'offline';

  useKeepSending(opening.state === 'ready' && waiting > 0 && mayKeepSending, flush);

  /** A change is kept on the phone first, then sent at once if there's signal. */
  const keep = async (change: TableChange) => {
    const current = bookRef.current;

    if (current !== null) {
      await save(applyTableChange(current, change));
      void flush();
    }
  };

  return {
    opening,
    book,
    sending,
    waiting,
    write: (fields: GiftFields) =>
      keep({ kind: 'write', fields, key: randomUUID(), at: new Date() }),
    change: (key: string, fields: GiftFields) => keep({ kind: 'change', key, fields }),
    drop: (key: string) => keep({ kind: 'drop', key }),
    strike: (key: string) => keep({ kind: 'strike', key }),
    /** Signing out of the table here: its book goes from the phone, and a code proof with it. */
    signOut: async () => {
      await saveTable(bookingId, null);
      show(null);

      if (phone !== null) {
        forgetFamilyProof(phone);
      }

      setOpening({ state: 'gate' });
    },
  };
}
