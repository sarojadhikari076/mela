import { MAX_SYNC_SCANS, type SyncResult } from '@mela/contracts';
import { describe, expect, it, vi } from 'vitest';

import type { QueuedScan } from './door-state.js';
import { sendQueued, type OutgoingScan } from './sync.js';

const scan = (index: number): QueuedScan => ({
  clientId: `scan-${String(index)}`,
  ticketId: `ticket-${String(index)}`,
  gateId: null,
  method: 'QR',
  scannedAt: '2026-11-21T10:00:00.000Z',
  byName: 'Door Staff',
  people: 1,
});

const NO_RESULTS: SyncResult = { results: [] };

describe('sending the door’s queue', () => {
  it('sends it a batch at a time, without who scanned, folding each answer in', async () => {
    let queue = Array.from({ length: MAX_SYNC_SCANS + 3 }, (_, index) => scan(index));
    const batches: OutgoingScan[][] = [];
    const apply = vi.fn(() => {
      // The server's answer takes the batch it confirmed out of the queue, as `applySync` does.
      queue = queue.slice(batches.at(-1)?.length ?? 0);

      return Promise.resolve();
    });

    await sendQueued({
      queued: () => queue,
      send: (scans) => {
        batches.push(scans);

        return Promise.resolve(NO_RESULTS);
      },
      apply,
    });

    expect(batches.map((batch) => batch.length)).toEqual([MAX_SYNC_SCANS, 3]);
    expect(batches[0]?.[0]).not.toHaveProperty('byName');
    expect(apply).toHaveBeenCalledTimes(2);
  });

  it('stops when the server can’t be reached, leaving the rest for the next run', async () => {
    const send = vi.fn(() => Promise.resolve(null));
    const apply = vi.fn(() => Promise.resolve());

    await sendQueued({ queued: () => [scan(1), scan(2)], send, apply });

    expect(send).toHaveBeenCalledTimes(1);
    expect(apply).not.toHaveBeenCalled();
  });

  it('sends a scan once a run, even while its answer leaves it queued', async () => {
    const send = vi.fn((scans: OutgoingScan[]) => {
      expect(scans.map(({ clientId }) => clientId)).toEqual(['scan-1']);

      return Promise.resolve(NO_RESULTS);
    });

    await sendQueued({ queued: () => [scan(1)], send, apply: () => Promise.resolve() });

    expect(send).toHaveBeenCalledTimes(1);
  });
});
