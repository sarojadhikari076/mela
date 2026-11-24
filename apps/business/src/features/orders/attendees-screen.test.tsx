import { describe, expect, it, jest } from '@jest/globals';
import type { Attendee } from '@mela/contracts';
import { fireEvent, screen } from '@testing-library/react-native';

import { renderScreen } from '../../../test/render';

import { AttendeesScreen, type AttendeesScreenProps } from './attendees-screen';

jest.mock('../../shared/header-actions', () =>
  jest.requireActual<{ HeaderActions: unknown }>('../../../test/header-actions-stand-in'),
);

const id = (n: number) => `019a0000-0000-7000-8000-${String(n).padStart(12, '0')}`;

const ASHA: Attendee = {
  id: id(1),
  ticketName: 'Weekend Pass',
  manualCode: 'K7Q2-9XZ4',
  status: 'VALID',
  holderName: 'Asha Gurung',
  buyerName: 'Ram Gurung',
  email: 'asha@example.com',
  orderId: id(2),
  orderCode: 'MEL-4821',
  isGuest: false,
};

const BIKASH: Attendee = {
  ...ASHA,
  id: id(3),
  status: 'VOID',
  holderName: 'Bikash Rai',
  buyerName: 'Bikash Rai',
  orderId: id(4),
  orderCode: 'MEL-4822',
  manualCode: 'P3LM-2ABC',
  isGuest: true,
};

function attendees(change: Partial<AttendeesScreenProps> = {}): AttendeesScreenProps {
  return {
    search: '',
    onSearch: jest.fn(),
    attendees: [ASHA, BIKASH],
    failed: false,
    onRetry: jest.fn(),
    hasMore: false,
    onMore: jest.fn(),
    isRefreshing: false,
    onRefresh: jest.fn(),
    onOpen: jest.fn(),
    isSharing: false,
    onShare: jest.fn(),
    total: { total: 2 },
    onChangeHolder: jest.fn(),
    onEmail: jest.fn(),
    ...change,
  };
}

describe('an event’s attendees in Mela Business (decision 1023)', () => {
  it('lists each ticket holder with their ticket and door code, and opens the order', async () => {
    const props = attendees();

    await renderScreen(<AttendeesScreen {...props} />);

    expect(screen.getByText('Weekend Pass · Booked by Ram Gurung')).toBeOnTheScreen();
    expect(screen.getByText('Weekend Pass · Void · Guest')).toBeOnTheScreen();
    expect(screen.getByText('K7Q2-9XZ4')).toBeOnTheScreen();
    await fireEvent.press(screen.getByText('Bikash Rai'));
    expect(props.onOpen).toHaveBeenCalledWith(BIKASH.orderId);
    await fireEvent.press(screen.getByText('Share as CSV'));
    expect(props.onShare).toHaveBeenCalled();
  });

  it('counts the attendees, and changes a holder or writes to them from their line', async () => {
    const props = attendees();

    await renderScreen(<AttendeesScreen {...props} />);

    expect(screen.getByText('2 attendees')).toBeOnTheScreen();
    const asha = screen.getByRole('button', { name: /Asha Gurung/ });
    const bikash = screen.getByRole('button', { name: /Bikash Rai/ });
    const names = (row: typeof asha) =>
      (row.props.accessibilityActions as { name: string }[]).map(({ name }) => name);

    expect(names(asha)).toEqual(['Open order', 'Change who it is for', 'Email']);
    // A void ticket has no one to change.
    expect(names(bikash)).toEqual(['Open order', 'Email']);
    await fireEvent(asha, 'accessibilityAction', {
      nativeEvent: { actionName: 'Change who it is for' },
    });
    await fireEvent(asha, 'accessibilityAction', { nativeEvent: { actionName: 'Email' } });
    expect(props.onChangeHolder).toHaveBeenCalledWith(ASHA);
    expect(props.onEmail).toHaveBeenCalledWith('asha@example.com');
  });

  it('says who appears here while the event has nobody yet', async () => {
    await renderScreen(<AttendeesScreen {...attendees({ attendees: [] })} />);
    expect(screen.getByText('No attendees yet')).toBeOnTheScreen();
  });

  it('says a search found nobody, and how to find them', async () => {
    await renderScreen(<AttendeesScreen {...attendees({ attendees: [], search: 'zz' })} />);
    expect(screen.getByText('Nobody found')).toBeOnTheScreen();
    expect(screen.getByText('Try another name, email or code.')).toBeOnTheScreen();
  });

  it('offers nothing to share or search before anyone has a ticket', async () => {
    await renderScreen(<AttendeesScreen {...attendees({ attendees: [] })} />);
    expect(screen.queryByText('Share as CSV')).toBeNull();
    expect(screen.queryByLabelText('Search attendees')).toBeNull();
  });

  it('takes the CSV action away while one is on its way to the share sheet', async () => {
    await renderScreen(<AttendeesScreen {...attendees({ isSharing: true })} />);
    expect(screen.queryByText('Share as CSV')).toBeNull();
  });
});
