import { describe, expect, it, jest } from '@jest/globals';
import type { MoneyDue } from '@mela/contracts';
import { fireEvent, screen } from '@testing-library/react-native';

import { renderScreen } from '../../../test/render';

import { inCallingOrder, MoneyDueList } from './money-due-list';

const due = (
  familyName: string,
  dueByMinor: number,
  overdueMinor: number,
  nextDueOn: string | null,
): MoneyDue['bookings'][number] => ({
  bookingId: `019a0000-0000-7000-8000-0000000000${String(familyName.length).padStart(2, '0')}`,
  familyName,
  date: '2026-12-03',
  dueByMinor,
  overdueMinor,
  nextDueOn,
});

const GURUNG = due('Gurung family', 27_000_000, 27_000_000, '2026-11-20');
const MAGAR = due('Magar family', 78_140_000, 0, '2026-11-21');
const KC = due('KC family', 5_000_000, 0, '2026-11-19');

const DUE: MoneyDue = {
  currency: 'NPR',
  by: '2026-11-28',
  bookings: [MAGAR, KC, GURUNG],
  dueByMinor: 110_140_000,
  overdueMinor: 27_000_000,
};

describe('money due in the week ahead (decision 999)', () => {
  it('puts the overdue first, then each by the day it falls due', () => {
    expect(inCallingOrder(DUE.bookings).map(({ familyName }) => familyName)).toEqual([
      'Gurung family',
      'KC family',
      'Magar family',
    ]);
    // The list it was given stays as it was.
    expect(DUE.bookings[0]).toBe(MAGAR);
  });

  it('says what each owes and what is overdue, opens the booking and reminds the family', async () => {
    const onOpen = jest.fn<(id: string) => void>();
    const onRemind = jest.fn<(booking: MoneyDue['bookings'][number]) => void>();

    await renderScreen(<MoneyDueList due={DUE} onOpen={onOpen} onRemind={onRemind} />);

    expect(screen.getByText('Rs 11,01,400')).toBeTruthy();
    // The overdue sum under the headline, and the family's own under their name.
    expect(screen.getAllByText('Rs 2,70,000 overdue').length).toBeGreaterThan(0);

    await fireEvent.press(screen.getByText('Magar family'));
    await fireEvent.press(screen.getByLabelText('Remind Gurung family'));

    expect(onOpen).toHaveBeenCalledWith(MAGAR.bookingId);
    expect(onRemind).toHaveBeenCalledWith(GURUNG);
  });

  it('reminds, opens or records a payment from a family’s row, as a swipe or a long press', async () => {
    const onRemind = jest.fn<(booking: MoneyDue['bookings'][number]) => void>();
    const onOpen = jest.fn<(id: string) => void>();
    const onRecordPayment = jest.fn<(id: string) => void>();

    await renderScreen(
      <MoneyDueList
        due={DUE}
        onOpen={onOpen}
        onRecordPayment={onRecordPayment}
        onRemind={onRemind}
      />,
    );

    const row = screen.getByRole('button', { name: /^Magar family/ });
    const actions = row.props.accessibilityActions as { name: string }[];

    expect(actions.map(({ name }) => name)).toEqual([
      'Open booking',
      'Send a reminder',
      'Record a payment',
    ]);
    await fireEvent(row, 'accessibilityAction', {
      nativeEvent: { actionName: 'Record a payment' },
    });
    await fireEvent(row, 'accessibilityAction', {
      nativeEvent: { actionName: 'Send a reminder' },
    });
    expect(onRecordPayment).toHaveBeenCalledWith(MAGAR.bookingId);
    expect(onRemind).toHaveBeenCalledWith(MAGAR);
  });

  it('says when nothing is due', async () => {
    await renderScreen(
      <MoneyDueList
        due={{ ...DUE, bookings: [], dueByMinor: 0, overdueMinor: 0 }}
        onOpen={jest.fn()}
        onRemind={jest.fn()}
      />,
    );

    expect(screen.getByText('Nothing is due this week.')).toBeTruthy();
  });
});
