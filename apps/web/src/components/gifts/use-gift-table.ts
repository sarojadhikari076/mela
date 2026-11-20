'use client';

import { attempt, giftsControllerApply } from '@mela/api-client';
import { giftOpsResultSchema } from '@mela/contracts';
import { useBrowserValue } from '@mela/ui';
import { useRetryWhile } from '@mela/ui/reconnect';
import { useCallback, useEffect, useRef, useState } from 'react';

import { browserApi } from '../../lib/browser-api';
import {
  acknowledge,
  changeWaiting,
  dropWaiting,
  strikeSent,
  tableName,
  waitingCount,
  waitingOps,
  writeEntry,
  type GiftFields,
  type TableBook,
} from '../../lib/gift-table';
import { familyHeaders, forgetFamilySession, readFamilyToken } from '../family/family-session';

import { giftVault, wipeGiftTable } from './gift-vault';
import { openTable, type TableOpening } from './open-table';

const UNAUTHORISED = 401;

/** How sending stands: everything sent, waiting for signal, or stopped until someone acts. */
export type Sending =
  | { state: 'idle' }
  | { state: 'offline' }
  | { state: 'needsProof' }
  | { state: 'refused'; code: string | null };

/** Not yet read on the server and the first render; then the kept proof, or null. */
const NOT_READ = undefined;

/** Why sending stopped: no signal keeps trying; anything Mela said waits for someone to act. */
function stoppedBy(status: number | null, code: string | null): Sending {
  if (status === null) {
    return { state: 'offline' };
  }

  return status === UNAUTHORISED ? { state: 'needsProof' } : { state: 'refused', code };
}

/** The phone's book of this function's gifts, kept in state, a ref and the sealed vault at once. */
function useTableBook(bookingId: string) {
  const [book, setBook] = useState<TableBook | null>(null);
  const bookRef = useRef<TableBook | null>(null);
  const save = useCallback(
    async (next: TableBook | null) => {
      bookRef.current = next;
      setBook(next);

      if (next) {
        await giftVault.seal(tableName(bookingId), next);
      }
    },
    [bookingId],
  );

  return { book, bookRef, save };
}

/**
 * The gift table on this phone (P2d, decisions 952 and 953). Its book lives in the phone's sealed
 * vault: written there first, then sent to Mela, at once with signal and in the door's retry
 * schedule without, so a gift typed in a hall with no signal is never lost. It opens with no
 * signal for twelve hours from Mela's last answer, and only for the number that wrote it.
 */
export function useGiftTable(bookingId: string) {
  const stored = useBrowserValue<string | null | undefined>(readFamilyToken, NOT_READ);
  const [chosen, setChosen] = useState<string | null | undefined>(undefined);
  const token = chosen === undefined ? stored : chosen;
  const [opening, setOpening] = useState<TableOpening>({ state: 'loading' });
  const [sending, setSending] = useState<Sending>({ state: 'idle' });
  const { book, bookRef, save } = useTableBook(bookingId);
  const isFlushing = useRef(false);

  useEffect(() => {
    if (token === undefined) {
      return;
    }

    const run = { isCurrent: true };

    void (async () => {
      // Signed out, the vault isn't opened at all, so signing out leaves no database behind.
      const kept = token
        ? await giftVault.unseal<TableBook>(tableName(bookingId)).catch(() => null)
        : null;
      const opened = await openTable(bookingId, token, kept);

      if (!run.isCurrent) {
        return;
      }

      await save(opened.book);

      if (opened.shouldForget) {
        forgetFamilySession();
        setChosen(null);
      }

      setSending(opened.isOnline ? { state: 'idle' } : { state: 'offline' });
      setOpening(opened.opening);
    })();

    return () => {
      run.isCurrent = false;
    };
  }, [bookingId, token, save]);

  /** Sends what waits, a send at a time, until it's all sent or Mela says why not. */
  const flush = useCallback(async (): Promise<boolean> => {
    if (isFlushing.current || !token) {
      return true;
    }

    isFlushing.current = true;

    try {
      for (let ops = bookRef.current ? waitingOps(bookRef.current) : []; ops.length > 0;) {
        const body = { ops };
        const result = await attempt(() =>
          giftsControllerApply({
            client: browserApi,
            path: { bookingId },
            headers: familyHeaders(token),
            body,
          }),
        );

        if (!result.ok) {
          setSending(stoppedBy(result.status, result.code));

          return result.status !== null;
        }

        const current = bookRef.current;

        await save(
          current && acknowledge(current, giftOpsResultSchema.parse(result.data), new Date()),
        );
        ops = bookRef.current ? waitingOps(bookRef.current) : [];
      }

      setSending({ state: 'idle' });

      return true;
    } finally {
      isFlushing.current = false;
    }
  }, [bookingId, token, save, bookRef]);

  const waiting = book ? waitingCount(book) : 0;
  const mayKeepSending = sending.state === 'idle' || sending.state === 'offline';

  useRetryWhile(opening.state === 'ready' && waiting > 0 && mayKeepSending, flush);

  /** A change is kept on the phone first, then sent at once if there is signal. */
  const keep = async (change: (current: TableBook) => TableBook) => {
    if (bookRef.current) {
      await save(change(bookRef.current));
      void flush();
    }
  };

  return {
    token: token ?? null,
    opening,
    book,
    sending,
    waiting,
    proved: (proof: string) => {
      setOpening({ state: 'loading' });
      setSending({ state: 'idle' });
      setChosen(proof);
    },
    write: (fields: GiftFields) =>
      keep((current) => writeEntry(current, fields, crypto.randomUUID(), new Date())),
    change: (key: string, fields: GiftFields) =>
      keep((current) => changeWaiting(current, key, fields)),
    drop: (key: string) => keep((current) => dropWaiting(current, key)),
    strike: (key: string) => keep((current) => strikeSent(current, key)),
    /** Sign out on this phone: the proof goes, and every gift written here with it. */
    signOut: async () => {
      await save(null);
      await wipeGiftTable();
      forgetFamilySession();
      setChosen(null);
      setOpening({ state: 'gate' });
    },
  };
}
