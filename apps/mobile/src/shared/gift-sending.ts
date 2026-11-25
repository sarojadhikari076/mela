import { attempt, giftsControllerApply } from '@mela/api-client';
import { acknowledge, waitingOps, type TableBook } from '@mela/buyer-core';
import { giftOpsResultSchema } from '@mela/contracts';

import { api } from './session';

const UNAUTHORISED = 401;

/** How sending stands: everything sent, waiting for signal, or stopped until someone acts. */
export type Sending =
  | { state: 'idle' }
  | { state: 'offline' }
  /** The session was refused: signed out, so only signing in again sends what waits. */
  | { state: 'needsProof' }
  | { state: 'refused'; code: string | null };

type SendArgs = {
  /** The book as it is now; read again after each send, as the writer may add to it meanwhile. */
  current: () => TableBook | null;
  /** Keeps Mela's answer on the phone before anything else is sent. */
  save: (book: TableBook) => Promise<void>;
};

/**
 * Sends what a gift table has waiting (decision 952), a send at a time, oldest first, each
 * answer kept on the phone before the next: until it's all sent, or until Mela says why not. No
 * answer keeps everything for the next try; a refused session waits for the account to sign in
 * again; anything else waits for someone to act. Sent on the account's session (decision 1127). Every write is keyed, so a send retried after
 * a lost answer writes nothing twice (decision 953).
 */
export async function sendWaitingGifts({ current, save }: SendArgs): Promise<Sending> {
  for (let book = current(); book !== null && waitingOps(book).length > 0; book = current()) {
    const body = { ops: waitingOps(book) };
    const { bookingId } = book;
    const result = await attempt(() =>
      giftsControllerApply({
        client: api,
        path: { bookingId },
        body,
      }),
    );

    if (!result.ok) {
      if (result.status === null) {
        return { state: 'offline' };
      }

      return result.status === UNAUTHORISED
        ? { state: 'needsProof' }
        : { state: 'refused', code: result.code };
    }

    const answered = current();

    if (answered !== null) {
      await save(acknowledge(answered, giftOpsResultSchema.parse(result.data), new Date()));
    }
  }

  return { state: 'idle' };
}
