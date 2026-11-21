import { MAX_SYNC_SCANS, type SyncResult } from '@mela/contracts';

import type { QueuedScan } from './door-state.js';

/** A queued scan as a batch sends it: who made it is the session's, which the server knows. */
export type OutgoingScan = Omit<QueuedScan, 'byName'>;

export type SendQueuedArgs = {
  /** The queue as it is now, so scans made while a batch is out join the next one. */
  queued: () => readonly QueuedScan[];
  /** One batch to the server: its answer, or null when it couldn't be reached. */
  send: (scans: OutgoingScan[]) => Promise<SyncResult | null>;
  /** Folds an answer into the door's state as it is then (`applySync`). */
  apply: (result: SyncResult) => Promise<void>;
};

/**
 * Sends the door's queue a batch at a time (doc 07, doc 23): at most `MAX_SYNC_SCANS` a request,
 * each answered batch folded in before the next goes, until the queue is empty or the server stops
 * answering. A scan is sent once a run even while its answer is still being folded in; the next
 * run picks up what this one didn't send.
 */
export async function sendQueued({ queued, send, apply }: SendQueuedArgs): Promise<void> {
  const sent = new Set<string>();

  for (;;) {
    const batch = queued()
      .filter(({ clientId }) => !sent.has(clientId))
      .slice(0, MAX_SYNC_SCANS);

    if (batch.length === 0) {
      return;
    }

    const result = await send(batch.map(({ byName: _byName, ...scan }) => scan));

    if (!result) {
      return;
    }

    batch.forEach(({ clientId }) => sent.add(clientId));
    await apply(result);
  }
}
