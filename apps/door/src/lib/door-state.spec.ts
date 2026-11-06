import type { Manifest } from '@ticketpulse/contracts';
import { describe, expect, it } from 'vitest';

import {
  applyManifest,
  applySync,
  arrivals,
  canScanOffline,
  judgeOffline,
  OFFLINE_GRACE_MS,
  rememberAdmission,
  searchTickets,
  type DoorState,
} from './door-state';

const NOW = '2030-07-02T18:00:00.000Z';
const ticket = (id: string, change: object = {}) => ({
  id,
  ticketTypeId: 'weekend',
  ticketName: 'Weekend Pass',
  holderName: 'Ada Byron',
  buyerName: 'Ada Byron',
  manualCode: `CODE${id}`,
  orderCode: 'TP-ABC123',
  choices: [],
  status: 'VALID',
  ...change,
});

function manifest(change: Partial<Manifest> = {}): Manifest {
  return {
    event: {
      id: 'event',
      name: 'Riverside',
      status: 'PUBLISHED',
      startsAt: '2030-07-02T15:00:00.000Z',
      endsAt: '2030-07-04T22:00:00.000Z',
      timezone: 'Europe/London',
      venueName: 'Park',
      city: 'Bristol',
      gates: [],
    },
    cursor: NOW,
    isFull: true,
    validUntil: '2030-07-05T22:00:00.000Z',
    keys: [{ keyId: 'k1', publicKey: 'key' }],
    gates: [
      { id: 'main', name: 'Main gate', ticketTypeIds: [], isArchived: false },
      { id: 'vip', name: 'VIP', ticketTypeIds: ['vip'], isArchived: false },
    ],
    entryWindows: [],
    tickets: [ticket('1'), ticket('2'), ticket('3', { status: 'VOID' })],
    admissions: [],
    ...change,
  };
}

const scanOf = (ticketId: string | null, gateId: string | null = 'main') => ({
  clientId: `client-${ticketId ?? 'none'}`,
  ticketId,
  gateId,
  method: 'QR' as const,
  scannedAt: NOW,
  byName: 'Dee Door',
});

const fresh = (): DoorState => applyManifest(null, manifest(), NOW);

describe('offline door rules', () => {
  it('lets a valid ticket in once, and remembers who and where', () => {
    const state = fresh();
    const first = judgeOffline(state, scanOf('1'));

    expect(first.result.outcome).toBe('ADMITTED');
    expect(first.queued).not.toBeNull();

    const after = rememberAdmission(state, first.queued ?? (scanOf('1') as never), true);
    const again = judgeOffline(after, { ...scanOf('1'), clientId: 'other' });

    expect(again.result).toMatchObject({
      outcome: 'ALREADY_ADMITTED',
      firstAdmission: { byName: 'Dee Door', gateName: 'Main gate' },
    });
    expect(again.queued).toBeNull();
    expect(after.queue).toHaveLength(1);
  });

  it('turns away a ticket it does not know, a void one, and one at the wrong gate', () => {
    const state = fresh();

    expect(judgeOffline(state, scanOf(null)).result.outcome).toBe('NOT_VALID');
    expect(judgeOffline(state, scanOf('nope')).result.outcome).toBe('NOT_VALID');
    expect(judgeOffline(state, scanOf('3')).result.outcome).toBe('VOID');
    expect(judgeOffline(state, scanOf('1', 'vip')).result).toMatchObject({
      outcome: 'WRONG_GATE',
      allowedGateNames: ['Main gate'],
    });
  });

  it('knows who the server already let in, until someone undoes it', () => {
    const admitted = applyManifest(
      null,
      manifest({
        admissions: [
          { scanId: 's1', ticketId: '1', at: NOW, byName: 'Sam', gateId: 'vip', isLive: true },
        ],
      }),
      NOW,
    );

    expect(judgeOffline(admitted, scanOf('1')).result).toMatchObject({
      outcome: 'ALREADY_ADMITTED',
      firstAdmission: { byName: 'Sam', gateName: 'VIP' },
    });

    const undone = applyManifest(
      admitted,
      manifest({
        isFull: false,
        tickets: [],
        admissions: [
          { scanId: 's1', ticketId: '1', at: NOW, byName: 'Sam', gateId: 'vip', isLive: false },
        ],
      }),
      NOW,
    );

    expect(judgeOffline(undone, scanOf('1')).result.outcome).toBe('ADMITTED');
  });

  it('merges a delta by id, and a full manifest replaces everything', () => {
    const state = fresh();
    const delta = applyManifest(
      state,
      manifest({ isFull: false, tickets: [ticket('1', { status: 'VOID' }), ticket('4')] }),
      NOW,
    );

    expect(delta.manifest.tickets).toHaveLength(4);
    expect(judgeOffline(delta, scanOf('1')).result.outcome).toBe('VOID');

    const replaced = applyManifest(delta, manifest({ tickets: [ticket('9')] }), NOW);

    expect(replaced.manifest.tickets.map(({ id }) => id)).toEqual(['9']);
  });

  it('keeps an unsent scan, and lets the server answer it', () => {
    const state = fresh();
    const { queued } = judgeOffline(state, scanOf('1'));
    const waiting = rememberAdmission(state, queued ?? (scanOf('1') as never), true);
    const synced = applySync(
      waiting,
      {
        results: [
          {
            clientId: 'client-1',
            outcome: 'ALREADY_ADMITTED',
            isConflict: true,
            firstAdmission: { at: NOW, byName: 'Sam', gateName: 'VIP' },
          },
        ],
      },
      NOW,
    );

    expect(synced.queue).toEqual([]);
    expect(synced.conflicts).toEqual([
      expect.objectContaining({ holderName: 'Ada Byron', outcome: 'ALREADY_ADMITTED' }),
    ]);
  });

  it('keeps a queued scan as admitted through a refresh, until it is sent', () => {
    const state = fresh();
    const { queued } = judgeOffline(state, scanOf('2'));
    const waiting = rememberAdmission(state, queued ?? (scanOf('2') as never), true);
    const refreshed = applyManifest(
      waiting,
      manifest({ isFull: false, tickets: [], admissions: [] }),
      NOW,
    );

    expect(judgeOffline(refreshed, { ...scanOf('2'), clientId: 'again' }).result.outcome).toBe(
      'ALREADY_ADMITTED',
    );
    expect(arrivals(refreshed)).toEqual({ admitted: 1, total: 2 });
  });

  /**
   * A day pass is the only kind of ticket this matters for, and a phone with no signal has to
   * refuse one on the wrong day exactly as the server would, or the two answers disagree.
   */
  it('refuses a day pass outside its window, and lets it in inside', () => {
    const windows = [
      {
        ticketTypeId: 'saturday',
        from: '2030-07-03T09:00:00.000Z',
        until: '2030-07-03T23:00:00.000Z',
      },
    ];
    const state = applyManifest(
      null,
      manifest({ entryWindows: windows, tickets: [ticket('1', { ticketTypeId: 'saturday' })] }),
      NOW,
    );

    // NOW is the day before it opens.
    expect(judgeOffline(state, scanOf('1')).result).toMatchObject({
      outcome: 'OUTSIDE_WINDOW',
      entryWindow: { from: '2030-07-03T09:00:00.000Z', until: '2030-07-03T23:00:00.000Z' },
    });
    expect(judgeOffline(state, scanOf('1')).queued).toBeNull();

    const inside = { ...scanOf('1'), scannedAt: '2030-07-03T10:00:00.000Z' };

    expect(judgeOffline(state, inside).result.outcome).toBe('ADMITTED');

    const after = { ...scanOf('1'), scannedAt: '2030-07-04T10:00:00.000Z' };

    expect(judgeOffline(state, after).result.outcome).toBe('OUTSIDE_WINDOW');
  });

  /** Nearly every ticket has no window at all, and none of them may be turned away by this. */
  it('leaves a ticket with no window alone', () => {
    expect(judgeOffline(fresh(), scanOf('1')).result.outcome).toBe('ADMITTED');
  });

  /** A delta carries every window, so a phone cannot be left judging by an old one. */
  it('takes the windows from a delta as well as a full manifest', () => {
    const windows = [{ ticketTypeId: 'weekend', from: '2030-07-03T09:00:00.000Z', until: null }];
    const delta = applyManifest(
      fresh(),
      manifest({ isFull: false, tickets: [], admissions: [], entryWindows: windows }),
      NOW,
    );

    expect(judgeOffline(delta, scanOf('1')).result.outcome).toBe('OUTSIDE_WINDOW');
  });

  it('stops scanning offline after too long without the server, or after the event', () => {
    const state = fresh();

    expect(canScanOffline(state, new Date(NOW))).toBe(true);
    expect(canScanOffline(state, new Date(Date.parse(NOW) + OFFLINE_GRACE_MS + 1))).toBe(false);
    expect(
      canScanOffline(
        { ...state, lastContactAt: '2030-07-05T21:00:00.000Z' },
        new Date('2030-07-06T00:00:00.000Z'),
      ),
    ).toBe(false);
  });

  it('finds people by name, door code or order code', () => {
    const state = fresh();

    expect(searchTickets(state, 'ada byron')).toHaveLength(3);
    expect(searchTickets(state, 'code2').map(({ id }) => id)).toEqual(['2']);
    expect(searchTickets(state, 'tp-abc')).toHaveLength(3);
    expect(searchTickets(state, '  ')).toEqual([]);
  });
});
