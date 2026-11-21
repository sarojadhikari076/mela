import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { checkinControllerManifest, checkinControllerSync } from '@mela/api-client';
import type { Manifest } from '@mela/contracts';
import { applyManifest, rememberAdmission } from '@mela/door-core';
import { openAccountDatabase } from '@mela/native/vault';

import type * as FakeAuth from '../../test/fake-auth';

import { sendWaitingScans } from './door-background';
import { holdDoor, rememberAccountInUse } from './door-store';

jest.mock(
  '@mela/native/auth',
  () => jest.requireActual<typeof FakeAuth>('../../test/fake-auth').fakeAuthModule,
);

jest.mock('@mela/api-client', () => ({
  ...jest.requireActual<object>('@mela/api-client'),
  checkinControllerSync: jest.fn(),
  checkinControllerManifest: jest.fn(),
  checkinControllerStats: jest.fn(() => Promise.resolve({})),
}));

// The phone's own store, in memory: which account is in use, and this phone's device id.
jest.mock('./phone', () => {
  const kept = new Map<string, string>();

  return {
    PHONE: {
      read: (name: string) => kept.get(name) ?? null,
      write: (name: string, value: string) => kept.set(name, value),
    },
  };
});

const id = (n: number) => `019a0000-0000-7000-8000-${String(n).padStart(12, '0')}`;
const [ADA, UTSAV, FUNCTION, CLIENT] = [id(1), id(2), id(3), id(4)];
const NOW = '2026-11-30T11:00:00.000Z';

const MANIFEST = {
  event: { id: FUNCTION, name: 'Shrestha family', status: 'PUBLISHED', startsAt: NOW, endsAt: NOW },
  cursor: NOW,
  isFull: true,
  validUntil: '2026-12-01T18:00:00.000Z',
  keys: [],
  gates: [],
  entryWindows: [],
  tickets: [],
  admissions: [],
} as unknown as Manifest;

/** Ada's phone with one event's scan let in offline and not yet sent. */
function adaWithAWaitingScan() {
  const state = rememberAdmission(
    applyManifest(null, MANIFEST, NOW),
    {
      clientId: CLIENT,
      ticketId: id(5),
      gateId: null,
      method: 'MANUAL',
      scannedAt: NOW,
      byName: 'Ada',
      people: 1,
    },
    true,
  );
  const row = { event_id: FUNCTION, organization_id: UTSAV, state: JSON.stringify(state) };

  jest.mocked(openAccountDatabase).mockReturnValue({
    getAllAsync: () => Promise.resolve([row]),
    getFirstAsync: () => Promise.resolve(row),
    runAsync: () => Promise.resolve(),
  } as unknown as ReturnType<typeof openAccountDatabase>);
}

beforeEach(() => {
  jest
    .mocked(checkinControllerSync)
    .mockReset()
    .mockResolvedValue({
      data: {
        results: [
          { clientId: CLIENT, outcome: 'ADMITTED', isConflict: false, firstAdmission: null },
        ],
      },
      response: { status: 200, ok: true },
    } as never);
  jest
    .mocked(checkinControllerManifest)
    .mockReset()
    .mockResolvedValue({} as never);
  adaWithAWaitingScan();
});

describe('sending the door’s scans from the background (decision 1007)', () => {
  it('sends the account in use’s waiting scans, to the event’s own organisation', async () => {
    rememberAccountInUse(ADA);

    await expect(sendWaitingScans()).resolves.toBe(1);
    expect(checkinControllerSync).toHaveBeenCalledWith(
      expect.objectContaining({
        path: { orgId: UTSAV, eventId: FUNCTION },
        body: expect.objectContaining({ scans: [expect.objectContaining({ clientId: CLIENT })] }),
      }),
    );
  });

  it('leaves a door open on screen to its own session, so two never write one event', async () => {
    rememberAccountInUse(ADA);
    const release = holdDoor(FUNCTION);

    await expect(sendWaitingScans()).resolves.toBe(0);
    expect(checkinControllerSync).not.toHaveBeenCalled();

    release();
    await expect(sendWaitingScans()).resolves.toBe(1);
  });

  it('sends nothing with no account in use, as no session could carry them', async () => {
    rememberAccountInUse(null);

    await expect(sendWaitingScans()).resolves.toBe(0);
    expect(checkinControllerSync).not.toHaveBeenCalled();
  });
});
