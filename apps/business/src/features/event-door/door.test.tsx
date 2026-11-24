import { describe, expect, it, jest } from '@jest/globals';
import type { CheckinStats, EventStaffList, GateView } from '@mela/contracts';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { pick } from '../../../test/picker';
import { renderScreen } from '../../../test/render';

import { DoorScreen, type DoorScreenProps, type TeamMember } from './door-screen';
import { GateForm, type GateFormProps } from './gate-form';
import { StaffForm, type StaffFormProps } from './staff-form';

const id = (n: number) => `019a0000-0000-7000-8000-${String(n).padStart(12, '0')}`;

const TICKETS = [
  { id: id(11), name: 'Weekend Pass' },
  { id: id(12), name: 'Day Ticket' },
];

const VIP_GATE: GateView = {
  id: id(22),
  name: 'VIP gate',
  ticketTypeIds: [id(11)],
  isArchived: false,
};

const GATES: GateView[] = [
  { id: id(21), name: 'Main gate', ticketTypeIds: [], isArchived: false },
  VIP_GATE,
];

const ARRIVALS: CheckinStats = {
  admitted: 300,
  arrived: 312,
  total: 340,
  byGate: [
    { gateId: id(21), name: 'Main gate', admitted: 280 },
    { gateId: id(22), name: 'VIP gate', admitted: 20 },
  ],
  conflicts: 2,
};

const ASHA: TeamMember = {
  userId: 'door-user',
  name: 'Asha Door',
  email: 'door@mela.com',
  role: 'door_staff',
  gateIds: [id(22)],
  assignedByName: 'Admin',
  assignedAt: '2026-11-20T10:00:00.000Z',
};

const STAFF: EventStaffList = {
  items: [
    ASHA,
    {
      userId: 'manager-user',
      name: 'Mohan Manager',
      email: 'manager@mela.com',
      role: 'event_manager',
      gateIds: [],
      assignedByName: 'Admin',
      assignedAt: '2026-11-20T10:00:00.000Z',
    },
  ],
  candidates: [
    { userId: 'new-door', name: 'Nima Door', email: 'nima@mela.com', role: 'door_staff' },
    { userId: 'new-manager', name: 'Sita Manager', email: 'sita@mela.com', role: 'event_manager' },
  ],
};

async function openDoor(change: Partial<DoorScreenProps> = {}) {
  const props: DoorScreenProps = {
    arrivals: ARRIVALS,
    gates: GATES,
    staff: STAFF,
    tickets: TICKETS,
    live: 'live',
    failed: false,
    onRetry: jest.fn(),
    canManage: true,
    canChange: (person) => person.role === 'door_staff',
    isRefreshing: false,
    onRefresh: jest.fn(),
    onAddGate: jest.fn(),
    onGate: jest.fn(),
    onAddPerson: jest.fn(),
    onPerson: jest.fn(),
    ...change,
  };

  await renderScreen(<DoorScreen {...props} />);

  return props;
}

describe('an event’s door in Mela Business (M5)', () => {
  it('shows how many are in by gate, live, and the offline scans of used tickets', async () => {
    await openDoor();

    expect(screen.getByText('Live')).toBeTruthy();
    expect(screen.getByText('312 of 340 in')).toBeTruthy();
    expect(screen.getByText('280 in')).toBeTruthy();
    expect(screen.getByText(/2 offline scans were of a ticket already used/)).toBeTruthy();
  });

  it('lists the gates with their tickets, and opens one for a role that manages the door', async () => {
    const props = await openDoor();

    expect(screen.getByText('Every ticket')).toBeTruthy();
    expect(screen.getByText('Weekend Pass')).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Edit VIP gate'));
    expect(props.onGate).toHaveBeenCalledWith(VIP_GATE);
  });

  it('shows the team with their gates, and opens only those the account may change', async () => {
    const props = await openDoor();

    expect(screen.getByText('Asha Door')).toBeTruthy();
    // Its arrivals and its row among the gates, and Asha's gate leading her line.
    expect(screen.getAllByText('VIP gate')).toHaveLength(2);
    expect(screen.getByText(/^VIP gate · /)).toBeTruthy();
    expect(screen.getByText(/^Event manager · /)).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Change Asha Door'));
    await fireEvent.press(screen.getByLabelText('Change Mohan Manager'));

    expect(props.onPerson).toHaveBeenCalledTimes(1);
    expect(props.onPerson).toHaveBeenCalledWith(ASHA);
  });

  it('hides the team and the gates’ changes from a role that only reads the door', async () => {
    await openDoor({ canManage: false, staff: null });

    expect(screen.queryByText('Add gate')).toBeNull();
    expect(screen.queryByText('Staff on this event')).toBeNull();
  });
});

describe('a gate’s sheet', () => {
  it('needs a name, and sends the tickets it lets through', async () => {
    const onSave = jest.fn<GateFormProps['onSave']>(() => Promise.resolve(null));

    await renderScreen(
      <GateForm gate={null} isBusy={false} onClose={jest.fn()} onSave={onSave} tickets={TICKETS} />,
    );

    await fireEvent.press(screen.getByText('Add gate'));
    expect(await screen.findByText('Give the gate a name, like Main gate')).toBeTruthy();

    await fireEvent.changeText(screen.getByLabelText('Name'), 'Side gate');
    // Every ticket until some are chosen, in a picker of their own (decision 1080).
    expect(screen.getByLabelText('Tickets that use this gate, Every ticket')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Tickets that use this gate, Every ticket'));
    await fireEvent.press(await screen.findByText('Day Ticket'));
    await fireEvent.press(screen.getByText('Done'));
    await fireEvent.press(screen.getByText('Add gate'));

    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith({ name: 'Side gate', ticketTypeIds: [id(12)] });
    });
  });

  it('closes an open gate from its sheet', async () => {
    const onClose = jest.fn();

    await renderScreen(
      <GateForm
        gate={VIP_GATE}
        isBusy={false}
        onClose={onClose}
        onSave={jest.fn(() => Promise.resolve(null))}
        tickets={TICKETS}
      />,
    );

    await fireEvent.press(screen.getByText('Close gate'));
    expect(onClose).toHaveBeenCalled();
  });
});

describe('the team’s sheet', () => {
  it('puts door staff on the event at chosen gates, and a manager with none', async () => {
    const onSave = jest.fn<StaffFormProps['onSave']>(() => Promise.resolve(null));

    await renderScreen(
      <StaffForm
        candidates={STAFF.candidates}
        gates={GATES}
        isBusy={false}
        onRemove={jest.fn()}
        onSave={onSave}
        person={null}
      />,
    );

    // The team is a list that grows, so it's a picker: opened, then chosen from.
    await pick('Who', 'Nima Door');
    await fireEvent.press(screen.getByLabelText('Gates, Any gate'));
    await fireEvent.press(await screen.findByText('Main gate'));
    await fireEvent.press(screen.getByText('Done'));
    await fireEvent.press(screen.getByText('Add to this event'));

    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith('new-door', [id(21)]);
    });

    await pick('Who', 'Sita Manager');
    expect(screen.queryByText('Main gate')).toBeNull();
  });
});
