import { randomUUID } from 'node:crypto';

import type { ScanResult } from '@mela/contracts';
import { describe, expect, it, vi } from 'vitest';

import type { DoorState } from './door-state.js';
import { DoorSession, type ApiReply, type DoorPorts } from './session.js';
import { manifest as roughManifest, NOW, ticket as roughTicket } from './test/door-fixtures.js';

const id = (n: number) => `019a0000-0000-7000-8000-${String(n).padStart(12, '0')}`;
const EVENT = id(100);
const WEEKEND = id(200);
const [ADA, BEN, PASS] = [id(1), id(2), id(9)];

/** A ticket as the API sends it, its ids real UUIDs. */
const ticket = (ticketId: string, change: object = {}) =>
  roughTicket(ticketId, { ticketTypeId: WEEKEND, ...change });

/** The fixture's list as the API sends it, so it passes the API's own schema. */
const manifest = (change: Parameters<typeof roughManifest>[0] = {}) => {
  const rough = roughManifest();

  return roughManifest({
    event: { ...rough.event, id: EVENT },
    gates: [{ id: id(300), name: 'Main gate', ticketTypeIds: [], isArchived: false }],
    tickets: [ticket(ADA), ticket(BEN)],
    ...change,
  });
};

const OK = { status: 200, ok: true };
const reached = (data: unknown): ApiReply => ({ data, response: OK });
const refused = (status: number, title?: string): ApiReply => ({
  error: title === undefined ? undefined : { title },
  response: { status, ok: false },
});
const UNREACHABLE: ApiReply = {};

const admitted = (ticketId: string): ScanResult => ({
  outcome: 'ADMITTED',
  ticket: {
    id: ticketId,
    holderName: 'Ada Byron',
    ticketName: 'Weekend Pass',
    manualCode: 'CODE1',
    choices: [],
    admits: 1,
  },
  firstAdmission: null,
  otherEventName: null,
  allowedGateNames: [],
  entryWindow: null,
  admission: { scanId: randomUUID(), people: 1 },
});

const STATS = {
  admitted: 1,
  total: 3,
  arrived: 1,
  conflicts: 0,
  byGate: [],
  byTicketType: [],
  recent: [],
};

/** A door over an API that answers as each test says, and a store in memory. */
function door(change: Partial<DoorPorts> = {}) {
  let kept: DoorState | null = null;
  const ports: DoorPorts = {
    scan: vi.fn(() => Promise.resolve(UNREACHABLE)),
    sync: vi.fn(() => Promise.resolve(reached({ results: [] }))),
    manifestPage: vi.fn(() => Promise.resolve({ data: manifest(), response: OK })),
    stats: vi.fn(() => Promise.resolve(reached(STATS))),
    undo: vi.fn(() => Promise.resolve({ response: OK })),
    addPeople: vi.fn(() => Promise.resolve(reached({ people: 2, admits: 4 }))),
    load: () => Promise.resolve(kept),
    save: vi.fn((state: DoorState | null) => {
      kept = state;

      return Promise.resolve();
    }),
    deviceId: 'phone-1',
    actorName: 'Dee Door',
    newId: randomUUID,
    now: () => new Date(NOW),
    ...change,
  };

  return { session: new DoorSession(ports), ports, kept: () => kept };
}

describe('a door session (decision 1004)', () => {
  it('opens with the server’s list, kept on the phone, and its figures', async () => {
    const { session, kept } = door();

    await session.open();

    expect(session.read()).toMatchObject({ status: 'ready', isOnline: true, lastSyncAt: NOW });
    expect(session.read().serverStats).toMatchObject({ admitted: 1, total: 3 });
    expect(kept()?.manifest.tickets).toHaveLength(2);
  });

  it('asks the server first, and remembers who it let in', async () => {
    const { session, ports } = door({ scan: vi.fn(() => Promise.resolve(reached(admitted(ADA)))) });

    await session.open();

    const answer = await session.scan({ ticketId: ADA }, 'main');

    expect(answer).toMatchObject({ kind: 'result', isOffline: false });
    expect(ports.scan).toHaveBeenCalledWith(
      expect.objectContaining({ ticketId: ADA, deviceId: 'phone-1', gateId: 'main' }),
      expect.any(AbortSignal),
    );
    expect(session.read().state?.recent[ADA]).toBeDefined();
  });

  it('decides on its own with no signal, then sends what it let in when signal returns', async () => {
    const { session, ports } = door();

    await session.open();

    const answer = await session.scan({ ticketId: ADA }, 'main');

    expect(answer).toMatchObject({ kind: 'result', isOffline: true });
    expect(BEN).not.toBe(ADA);
    expect(session.read()).toMatchObject({ isOnline: false });
    expect(session.read().state?.queue).toHaveLength(1);

    const [queued] = session.read().state?.queue ?? [];

    vi.mocked(ports.sync).mockResolvedValueOnce(
      reached({
        results: [
          {
            clientId: queued?.clientId,
            outcome: 'ADMITTED',
            isConflict: false,
            firstAdmission: null,
          },
        ],
      }),
    );
    await session.sync();

    const [body] = vi.mocked(ports.sync).mock.calls.at(-1) ?? [];

    expect(body?.deviceId).toBe('phone-1');
    expect(body?.scans[0]).not.toHaveProperty('byName');
    expect(session.read().state?.queue).toEqual([]);
  });
});

describe('a door session’s refusals and the rest (decision 1004)', () => {
  it('says why when the server refuses, signs out when it no longer knows the session', async () => {
    const { session } = door({
      scan: vi
        .fn<DoorPorts['scan']>()
        .mockResolvedValueOnce(refused(400, 'Pick a gate'))
        .mockResolvedValueOnce(refused(401)),
    });

    await session.open();

    expect(await session.scan({ ticketId: ADA }, null)).toEqual({
      kind: 'problem',
      problem: { code: 'REFUSED', status: 400, title: 'Pick a gate' },
    });
    expect(await session.scan({ ticketId: ADA }, null)).toEqual({
      kind: 'problem',
      problem: { code: 'SESSION_ENDED' },
    });
    expect(session.read().isSessionEnded).toBe(true);
  });

  it('won’t decide offline without a recent enough list', async () => {
    const { session } = door({ manifestPage: () => Promise.resolve({}) });

    await session.open();

    expect(session.read().status).toBe('unavailable');
    expect(await session.scan({ ticketId: ADA }, null)).toEqual({
      kind: 'problem',
      problem: { code: 'OFFLINE_STALE' },
    });
  });

  it('forgets the event when the phone is taken off it', async () => {
    const { session, kept } = door();

    await session.open();
    expect(kept()).not.toBeNull();

    const { session: again, kept: keptAgain } = door({
      load: () => Promise.resolve(kept()),
      manifestPage: () => Promise.resolve({ response: { status: 404, ok: false } }),
    });

    await again.open();

    expect(again.read()).toMatchObject({ status: 'removed', state: null });
    expect(keptAgain()).toBeNull();
  });

  it('runs one sync at a time, however often it is asked', async () => {
    const { session, ports } = door();

    await Promise.all([session.open(), session.sync(), session.sync()]);

    expect(ports.manifestPage).toHaveBeenCalledTimes(1);
  });

  it('undoes and adds late arrivals online only', async () => {
    const { session, ports } = door({ scan: vi.fn(() => Promise.resolve(reached(admitted(ADA)))) });

    await session.open();
    await session.scan({ ticketId: ADA }, null);

    expect(await session.undo(ADA)).toBeNull();
    expect(session.read().state?.recent[ADA]).toBeUndefined();

    vi.mocked(ports.undo).mockResolvedValueOnce(UNREACHABLE);
    vi.mocked(ports.addPeople).mockResolvedValueOnce(UNREACHABLE);

    expect(await session.undo(ADA)).toEqual({ code: 'NEEDS_SIGNAL' });
    expect(await session.addPeople(ADA, randomUUID(), 1)).toEqual({ code: 'NEEDS_SIGNAL' });
  });

  it('knows a household’s pass before it is sent', async () => {
    const pass = ticket(PASS, { admits: 4 });
    const { session } = door({
      manifestPage: () => Promise.resolve({ data: manifest({ tickets: [pass] }), response: OK }),
    });

    await session.open();

    expect(session.passFor({ ticketId: PASS })).toMatchObject({ inside: 0 });
    expect(session.passFor({ ticketId: 'nobody' })).toBeNull();
  });
});
