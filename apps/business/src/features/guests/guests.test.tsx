import { describe, expect, it, jest } from '@jest/globals';
import type { GuestImportPreview, GuestView } from '@mela/contracts';
import type { InfiniteData } from '@tanstack/react-query';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { pick } from '../../../test/picker';
import { renderScreen } from '../../../test/render';

import { findGuest } from './find-guest';
import { GuestForm, type GuestFormProps } from './guest-form';
import { GuestImport, type GuestImportProps } from './guest-import';
import { GuestsScreen, type GuestsScreenProps } from './guests-screen';

jest.mock('../../shared/header-actions', () =>
  jest.requireActual<{ HeaderActions: unknown }>('../../../test/header-actions-stand-in'),
);

const id = (n: number) => `019a0000-0000-7000-8000-${String(n).padStart(12, '0')}`;

const TICKETS = [
  { id: id(11), name: 'Weekend Pass' },
  { id: id(12), name: 'Day Ticket' },
];

const GUEST: GuestView = {
  id: id(1),
  orderCode: 'ML-GUEST1',
  firstName: 'Ani',
  lastName: 'Gurung',
  email: 'ani@example.com',
  note: 'With the band',
  ticketTypeId: id(11),
  ticketName: 'Weekend Pass',
  quantity: 2,
  status: 'ACTIVE',
  checkedIn: 1,
  isEmailed: true,
  importName: null,
  addedAt: '2026-11-20T10:00:00.000Z',
  version: 3,
};

describe('an event’s guest list in Mela Business (M5)', () => {
  it('lists each guest with their tickets and how many are in, and opens one', async () => {
    const props: GuestsScreenProps = {
      search: '',
      onSearch: jest.fn(),
      status: null,
      onStatus: jest.fn(),
      guests: [GUEST, { ...GUEST, id: id(2), firstName: 'Bina', status: 'REVOKED', note: '' }],
      placesGiven: 2,
      canAdd: true,
      failed: false,
      onRetry: jest.fn(),
      hasMore: false,
      onMore: jest.fn(),
      isRefreshing: false,
      onRefresh: jest.fn(),
      onAdd: jest.fn(),
      onImport: jest.fn(),
      onOpen: jest.fn(),
    };

    await renderScreen(<GuestsScreen {...props} />);

    expect(screen.getByText('1 of 2 in')).toBeTruthy();
    expect(screen.getByText('2 places given')).toBeTruthy();
    // The filter's pill, and the guest's own line, which says so first.
    expect(screen.getByText('Revoked')).toBeTruthy();
    expect(screen.getByText(/^Revoked · /)).toBeTruthy();

    await fireEvent.press(screen.getByText('Ani Gurung'));
    await fireEvent.press(screen.getByText('Add from CSV'));

    expect(props.onOpen).toHaveBeenCalledWith(GUEST);
    expect(props.onImport).toHaveBeenCalled();
  });

  it('counts the guests, and opens their order, writes to them or takes them off from their line', async () => {
    const waiting = { ...GUEST, id: id(3), firstName: 'Chhiring', checkedIn: 0 };
    const props: GuestsScreenProps = {
      search: '',
      onSearch: jest.fn(),
      status: null,
      onStatus: jest.fn(),
      guests: [GUEST, waiting],
      placesGiven: 4,
      total: { total: 2 },
      canAdd: false,
      failed: false,
      onRetry: jest.fn(),
      hasMore: false,
      onMore: jest.fn(),
      isRefreshing: false,
      onRefresh: jest.fn(),
      onAdd: jest.fn(),
      onImport: jest.fn(),
      onOpen: jest.fn(),
      onOpenOrder: jest.fn(),
      onEmail: jest.fn(),
      onRevoke: jest.fn(),
    };

    await renderScreen(<GuestsScreen {...props} />);

    expect(screen.getByText('2 guests')).toBeTruthy();
    const names = (row: ReturnType<typeof screen.getByRole>) =>
      (row.props.accessibilityActions as { name: string }[]).map(({ name }) => name);
    const inside = screen.getByRole('button', { name: /Ani Gurung/ });
    const outside = screen.getByRole('button', { name: /Chhiring/ });

    // Someone already let in can't be taken off, as in their sheet.
    expect(names(inside)).toEqual(['Open guest', 'Open order', 'Email']);
    expect(names(outside)).toEqual(['Open guest', 'Open order', 'Email', 'Take off the list']);
    await fireEvent(outside, 'accessibilityAction', {
      nativeEvent: { actionName: 'Take off the list' },
    });
    await fireEvent(outside, 'accessibilityAction', { nativeEvent: { actionName: 'Open order' } });
    await fireEvent(outside, 'accessibilityAction', { nativeEvent: { actionName: 'Email' } });

    expect(props.onRevoke).toHaveBeenCalledWith(waiting);
    expect(props.onOpenOrder).toHaveBeenCalledWith(waiting);
    expect(props.onEmail).toHaveBeenCalledWith('ani@example.com');
  });

  it('finds a guest the list has read, for its sheet', () => {
    const pages: [unknown, InfiniteData<{ items: GuestView[] }>][] = [
      [['guests'], { pages: [{ items: [GUEST] }], pageParams: [1] }],
    ];

    expect(findGuest(pages, id(1))).toBe(GUEST);
    expect(findGuest(pages, id(9))).toBeUndefined();
  });
});

function guestForm(change: Partial<GuestFormProps> = {}): GuestFormProps {
  return {
    guest: null,
    tickets: TICKETS,
    onAdd: jest.fn<GuestFormProps['onAdd']>(() => Promise.resolve(null)),
    onSave: jest.fn<GuestFormProps['onSave']>(() => Promise.resolve(null)),
    onOpenOrder: jest.fn(),
    onRevoke: jest.fn(),
    isBusy: false,
    ...change,
  };
}

describe('a guest’s sheet', () => {
  it('adds a guest with their ticket and number, and needs an email to send one to', async () => {
    const props = guestForm();

    await renderScreen(<GuestForm {...props} />);

    await fireEvent.changeText(screen.getByLabelText('First name'), 'Pema');
    // An event's tickets are a list that grows, so they're a picker: opened, then chosen from.
    await pick('Ticket', 'Day Ticket');
    await fireEvent.press(screen.getByLabelText('One ticket more'));
    await fireEvent(
      screen.getByLabelText('Email the tickets to the guest'),
      'selectedChange',
      true,
    );
    await fireEvent.press(screen.getByText('Add guest'));

    expect(await screen.findByText('Enter an email to send the ticket to')).toBeTruthy();

    await fireEvent.changeText(screen.getByLabelText('Email'), 'pema@example.com');
    await fireEvent.press(screen.getByText('Add guest'));

    await waitFor(() => {
      expect(props.onAdd).toHaveBeenCalledWith({
        firstName: 'Pema',
        lastName: '',
        email: 'pema@example.com',
        note: '',
        ticketTypeId: id(12),
        quantity: 2,
        sendEmail: true,
      });
    });
  });

  it('changes only a guest’s details, and keeps someone already in on the list', async () => {
    const props = guestForm({ guest: GUEST });

    await renderScreen(<GuestForm {...props} />);

    expect(screen.getByText(/2 tickets for Weekend Pass/)).toBeTruthy();
    expect(screen.getByText('Take off the list')).toBeDisabled();

    await fireEvent.changeText(screen.getByLabelText('Note'), 'Plus one');
    await fireEvent.press(screen.getByText('Save guest'));

    await waitFor(() => {
      expect(props.onSave).toHaveBeenCalledWith({
        firstName: 'Ani',
        lastName: 'Gurung',
        email: 'ani@example.com',
        note: 'Plus one',
      });
    });
  });
});

const PREVIEW: GuestImportPreview = {
  rows: [
    {
      line: 2,
      firstName: 'Dawa',
      lastName: 'Sherpa',
      email: '',
      ticketName: 'Weekend Pass',
      ticketTypeId: id(11),
      quantity: 1,
      note: '',
      status: 'READY',
      problems: [],
    },
    {
      line: 3,
      firstName: '',
      lastName: '',
      email: 'nobody@example.com',
      ticketName: 'Weekend Pass',
      ticketTypeId: id(11),
      quantity: 1,
      note: '',
      status: 'ERROR',
      problems: ['Enter the first name'],
    },
  ],
  ready: 1,
  duplicates: 0,
  errors: 1,
  tickets: 1,
  capacity: [{ ticketTypeId: id(11), ticketName: 'Weekend Pass', needed: 1, available: 0 }],
  fits: false,
  fileProblem: null,
};

function importer(change: Partial<GuestImportProps> = {}): GuestImportProps {
  return {
    upload: { name: 'guests.csv', text: 'First name\nDawa' },
    preview: PREVIEW,
    isChecking: false,
    isSaving: false,
    problem: null,
    ticketTypeId: id(11),
    setTicketTypeId: jest.fn(),
    sendEmail: false,
    setSendEmail: jest.fn(),
    choose: jest.fn(() => Promise.resolve()),
    confirm: jest.fn(() => Promise.resolve()),
    tickets: TICKETS,
    ...change,
  };
}

describe('guests from a CSV in Files', () => {
  it('says what adding would do row by row, and adds nobody while a ticket has no room', async () => {
    await renderScreen(<GuestImport {...importer()} />);

    expect(screen.getByText('1 guest ready')).toBeTruthy();
    expect(screen.getByText('Problem · Enter the first name')).toBeTruthy();
    expect(screen.getByText('Weekend Pass: 1 place needed, 0 left.')).toBeTruthy();
    expect(screen.getByText('Add 1 guest')).toBeDisabled();
  });

  it('adds the ready rows once every ticket has room', async () => {
    const props = importer({ preview: { ...PREVIEW, capacity: [], fits: true } });

    await renderScreen(<GuestImport {...props} />);
    await fireEvent.press(screen.getByText('Add 1 guest'));

    expect(props.confirm).toHaveBeenCalled();
  });
});
