import { describe, expect, it, jest } from '@jest/globals';
import type { DoorEvent, Manifest, ScanResult } from '@mela/contracts';
import { applyManifest, type DoorSnapshot } from '@mela/door-core';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { renderScreen } from '../../../test/render';

import { ScannerScreen } from './scanner-screen';
import type { DoorAnswer, DoorView } from './use-door';

const id = (n: number) => `019a0000-0000-7000-8000-${String(n).padStart(12, '0')}`;
const NOW = '2026-11-30T11:00:00.000Z';
const [GUEST, PASS] = [id(1), id(2)];

const ticket = (ticketId: string, name: string, code: string, admits = 1) => ({
  id: ticketId,
  ticketTypeId: id(50),
  ticketName: admits > 1 ? 'Household pass' : 'Guest',
  holderName: name,
  buyerName: 'Shrestha family',
  manualCode: code,
  orderCode: 'ML-SHRESTHA',
  choices: [],
  status: 'VALID',
  admits,
});

const MANIFEST: Manifest = {
  event: {
    id: id(100),
    name: 'Shrestha family',
    status: 'PUBLISHED',
    startsAt: NOW,
    endsAt: '2026-11-30T18:00:00.000Z',
    timezone: 'Asia/Kathmandu',
    venueName: 'Utsav Party Palace',
    city: 'Nepal',
    gates: [],
  },
  cursor: NOW,
  isFull: true,
  validUntil: '2026-12-01T18:00:00.000Z',
  keys: [],
  gates: [],
  entryWindows: [],
  tickets: [
    ticket(GUEST, 'Sita Thapa', 'GUEST001'),
    ticket(PASS, 'Household Karki', 'PASS0001', 4),
  ],
  admissions: [],
};

const EVENT: DoorEvent = {
  id: id(100),
  name: 'Shrestha family',
  startsAt: NOW,
  endsAt: '2026-11-30T18:00:00.000Z',
  timezone: 'Asia/Kathmandu',
  venueName: 'Utsav Party Palace',
  city: 'Nepal',
  gates: [],
};

const result = (outcome: ScanResult['outcome'], people = 1): ScanResult => ({
  outcome,
  ticket: {
    id: GUEST,
    holderName: 'Sita Thapa',
    ticketName: 'Guest',
    manualCode: 'GUEST001',
    choices: [],
    admits: 1,
  },
  firstAdmission: null,
  otherEventName: null,
  allowedGateNames: [],
  entryWindow: null,
  admission: { scanId: id(9), people },
});

/** A door as the screen reads it, its session's answers given by each test. */
function door(change: Partial<DoorView> = {}, snapshot: Partial<DoorSnapshot> = {}): DoorView {
  const state = applyManifest(null, MANIFEST, NOW);

  return {
    state,
    status: 'ready',
    isOnline: true,
    lastSyncAt: NOW,
    serverStats: null,
    isSessionEnded: false,
    scan: jest.fn(() =>
      Promise.resolve<DoorAnswer>({ kind: 'result', result: result('ADMITTED'), isOffline: false }),
    ),
    passFor: jest.fn<DoorView['passFor']>((input) => {
      const pass = state.manifest.tickets.find(({ id: ticketId }) => ticketId === PASS);

      return 'ticketId' in input && input.ticketId === PASS && pass
        ? { ticket: pass, inside: 0 }
        : null;
    }),
    addPeople: jest.fn(() => Promise.resolve(null)),
    undo: jest.fn(() => Promise.resolve(null)),
    sync: jest.fn(() => Promise.resolve()),
    dismissConflicts: jest.fn(() => Promise.resolve()),
    ...snapshot,
    ...change,
  };
}

async function openDoor(view: DoorView) {
  const onVerdict = jest.fn();

  await renderScreen(
    <ScannerScreen
      door={view}
      event={EVENT}
      gateId={null}
      onGate={jest.fn()}
      onVerdict={onVerdict}
    />,
  );

  return onVerdict;
}

async function search(text: string) {
  await fireEvent.changeText(screen.getByLabelText('Find a guest'), text);
}

describe('the door in Mela Business (decision 1005)', () => {
  it('finds a guest with no signal and lets them in, saying so in green', async () => {
    const view = door();
    const onVerdict = await openDoor(view);

    expect(screen.getByText('Live · Updated 16:45')).toBeTruthy();
    expect(screen.getByText('0 of 5')).toBeTruthy();
    await search('Sita');
    await fireEvent.press(screen.getByText('Let in'));

    await waitFor(() => {
      expect(screen.getByText('Let them in')).toBeTruthy();
    });
    expect(view.scan).toHaveBeenCalledWith({ ticketId: GUEST }, null);
    expect(onVerdict).toHaveBeenCalledWith(expect.objectContaining({ kind: 'result' }));
    expect(screen.getByText('Undo')).toBeTruthy();
  });

  it('asks how many come in on a household’s pass before it is sent', async () => {
    const view = door();

    await openDoor(view);
    await search('PASS0001');
    await fireEvent.press(screen.getByText('Let in'));

    expect(screen.getByText('How many are coming in?')).toBeTruthy();
    expect(screen.getByText('This pass lets in up to 4.')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('One fewer'));
    await fireEvent.press(screen.getByText('Let 3 in'));

    await waitFor(() => {
      expect(view.scan).toHaveBeenCalledWith({ ticketId: PASS, people: 3 }, null);
    });
  });

  it('says a scan was checked on the phone, with nothing to undo until it is sent', async () => {
    const view = door(
      {
        scan: jest.fn(() =>
          Promise.resolve<DoorAnswer>({
            kind: 'result',
            result: result('ADMITTED'),
            isOffline: true,
          }),
        ),
      },
      { isOnline: false },
    );

    await openDoor(view);
    await search('Sita');
    await fireEvent.press(screen.getByText('Let in'));

    await waitFor(() => {
      expect(
        screen.getByText('Checked on this phone. It’ll be confirmed when there’s signal.'),
      ).toBeTruthy();
    });
    expect(screen.getByText('No signal · checking on this phone')).toBeTruthy();
    expect(screen.queryByText('Undo')).toBeNull();
  });

  it('says why when the door can’t decide, and asks for the camera first', async () => {
    const view = door({
      scan: jest.fn(() =>
        Promise.resolve<DoorAnswer>({ kind: 'problem', message: 'The server said no (400).' }),
      ),
    });

    await openDoor(view);

    expect(screen.getByText('Allow the camera')).toBeTruthy();
    await search('Sita');
    await fireEvent.press(screen.getByText('Let in'));

    await waitFor(() => {
      expect(screen.getByText('The server said no (400).')).toBeTruthy();
    });
    await fireEvent.press(screen.getByText('Scan the next one'));
    expect(screen.queryByText('The server said no (400).')).toBeNull();
  });

  it('tells the door of tickets two doors let in, until it is dismissed', async () => {
    const state = applyManifest(null, MANIFEST, NOW);
    const view = door(
      {},
      {
        state: {
          ...state,
          conflicts: [
            {
              ticketId: GUEST,
              holderName: 'Sita Thapa',
              ticketName: 'Guest',
              firstAdmission: null,
            },
          ],
        } as DoorSnapshot['state'],
      },
    );

    await openDoor(view);
    await fireEvent.press(screen.getByLabelText('Got it'));

    expect(screen.getByText('1 ticket was let in twice')).toBeTruthy();
    expect(view.dismissConflicts).toHaveBeenCalled();
  });
});

describe('the door’s rest (decision 1006)', () => {
  const passInside = (people: number): ScanResult => ({
    ...result('ALREADY_ADMITTED'),
    ticket: {
      id: PASS,
      holderName: 'Household Karki',
      ticketName: 'Household pass',
      manualCode: 'PASS0001',
      choices: [],
      admits: 4,
    },
    firstAdmission: {
      scanId: id(8),
      at: NOW,
      byName: 'Dee Door',
      gateName: null,
      people,
    },
    admission: null,
  });

  it('adds a household’s late arrivals to its pass, online', async () => {
    const view = door({
      scan: jest.fn(() =>
        Promise.resolve<DoorAnswer>({ kind: 'result', result: passInside(2), isOffline: false }),
      ),
      passFor: jest.fn(() => null),
    });

    await openDoor(view);
    await search('PASS0001');
    await fireEvent.press(screen.getByText('Let in'));
    await waitFor(() => {
      expect(screen.getByText('Let more in')).toBeTruthy();
    });
    await fireEvent.press(screen.getByText('Let more in'));

    expect(screen.getByText('How many more are coming in?')).toBeTruthy();
    expect(screen.getByText('2 of 4 already in.')).toBeTruthy();
    await fireEvent.press(screen.getByText('Let 2 in'));

    await waitFor(() => {
      expect(screen.getByText('4 of 4 in')).toBeTruthy();
    });
    expect(view.addPeople).toHaveBeenCalledWith(PASS, id(8), 2);
  });

  it('lets a whole order in at once, one ticket after another', async () => {
    const view = door();

    await openDoor(view);
    await search('ML-SHRESTHA');

    expect(screen.getByText('Order for Shrestha family')).toBeTruthy();
    await fireEvent.press(screen.getByText('Let in all 2'));

    await waitFor(() => {
      expect(view.scan).toHaveBeenCalledTimes(2);
    });
    expect(view.scan).toHaveBeenCalledWith({ ticketId: GUEST }, null);
    expect(view.scan).toHaveBeenCalledWith({ ticketId: PASS }, null);
  });

  it('shows every door’s count by gate from its bar, and whether this phone has sent everything', async () => {
    await openDoor(
      door(
        {},
        {
          serverStats: {
            admitted: 3,
            arrived: 6,
            total: 12,
            conflicts: 0,
            byGate: [
              { gateId: id(30), name: 'Main gate', admitted: 2 },
              { gateId: id(31), name: 'Garden', admitted: 1 },
            ],
          },
        },
      ),
    );

    await fireEvent.press(screen.getByLabelText('Let in so far'));

    expect(screen.getByText('Let in so far')).toBeTruthy();
    expect(screen.getByText('6 of 12 in')).toBeTruthy();
    expect(screen.getByText('Garden')).toBeTruthy();
    expect(screen.getByText('Everything scanned here has reached the server.')).toBeTruthy();
  });
});
