import { describe, expect, it, jest } from '@jest/globals';
import type { FunctionSheet, Language } from '@mela/contracts';
import { fireEvent, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { renderScreen } from '../../../test/render';

import { FunctionSheetScreen } from './function-sheet-screen';
import { FunctionsScreen } from './functions-screen';

const sheet = (bookingId: string, familyName: string, extra: Partial<FunctionSheet> = {}) =>
  ({
    bookingId: `019a0000-0000-7000-8000-0000000000${bookingId}`,
    status: 'CONFIRMED',
    venueName: 'Utsav Party Palace',
    familyName,
    familyPhone: '+9779841234570',
    occasion: 'RECEPTION',
    hallName: 'Shubha Hall',
    shiftName: 'Evening',
    startMinute: 1020,
    endMinute: 1320,
    date: '2026-11-22',
    plates: 280,
    package: { name: 'Standard', menu: ['Rice', 'Dal', 'Chicken curry'] },
    hallIncluded: true,
    addOns: [{ name: 'Stage decoration', quantity: 1 }],
    notes: 'Bride arrives at six',
    balanceDue: { amountMinor: 5_000_000, currency: 'NPR' },
    ...extra,
  }) satisfies FunctionSheet;

const BASNET = sheet('01', 'Basnet family');
const LAMA = sheet('02', 'Lama family', {
  status: 'HELD',
  date: '2026-11-24',
  hallName: 'Mangal Hall',
  occasion: 'WEDDING',
  plates: null,
});

describe('the functions to come (decision 1000)', () => {
  it('lists them a day at a time, the plates where the kitchen looks, and opens one', async () => {
    const onOpen = jest.fn<(id: string) => void>();

    await renderScreen(
      <FunctionsScreen
        days={{ date: '2026-11-22', to: '2026-11-28', sheets: [BASNET, LAMA] }}
        failed={false}
        header={<Text>Header</Text>}
        isRefreshing={false}
        onOpen={onOpen}
        onRange={jest.fn()}
        onRefresh={jest.fn()}
        onRetry={jest.fn()}
        range="next"
      />,
    );

    expect(screen.getByText('6 Mangsir 2083 · Sun 22 Nov')).toBeTruthy();
    expect(screen.getAllByText('17:00').length).toBeGreaterThan(0);
    expect(screen.getByText('Shubha Hall · Reception')).toBeTruthy();
    expect(screen.getByText('280')).toBeTruthy();
    // A held booking says so, and has no plates agreed yet.
    expect(screen.getByText(/^Held · /)).toBeTruthy();
    expect(screen.getByText('—')).toBeTruthy();

    await fireEvent.press(screen.getByText('Lama family'));

    expect(onOpen).toHaveBeenCalledWith(LAMA.bookingId);
  });

  it('opens the sheet or the booking, or calls the family, from a function’s line', async () => {
    const onCall = jest.fn<(phone: string) => void>();
    const onOpenBooking = jest.fn<(id: string) => void>();

    await renderScreen(
      <FunctionsScreen
        days={{ date: '2026-11-22', to: '2026-11-28', sheets: [BASNET] }}
        failed={false}
        header={<Text>Header</Text>}
        isRefreshing={false}
        onCall={onCall}
        onOpen={jest.fn()}
        onOpenBooking={onOpenBooking}
        onRange={jest.fn()}
        onRefresh={jest.fn()}
        onRetry={jest.fn()}
        range="next"
      />,
    );

    const row = screen.getByRole('button', { name: /Basnet family/ });
    const names = (row.props.accessibilityActions as { name: string }[]).map(({ name }) => name);

    expect(names).toEqual(['Open function sheet', 'Open the booking', 'Call']);
    await fireEvent(row, 'accessibilityAction', { nativeEvent: { actionName: 'Call' } });
    await fireEvent(row, 'accessibilityAction', {
      nativeEvent: { actionName: 'Open the booking' },
    });

    expect(onCall).toHaveBeenCalledWith('+9779841234570');
    expect(onOpenBooking).toHaveBeenCalledWith(BASNET.bookingId);
  });

  it('says when the range has none', async () => {
    await renderScreen(
      <FunctionsScreen
        days={{ date: '2026-11-15', to: '2026-11-21', sheets: [] }}
        failed={false}
        header={<Text>Header</Text>}
        isRefreshing={false}
        onOpen={jest.fn()}
        onRange={jest.fn()}
        onRefresh={jest.fn()}
        onRetry={jest.fn()}
        range="week"
      />,
    );

    expect(screen.getByText('No functions this week.')).toBeTruthy();
  });
});

async function renderSheet(of: FunctionSheet, language: Language = 'en') {
  const actions = {
    onPrint: jest.fn(),
    onShare: jest.fn(),
    onCall: jest.fn<(phone: string) => void>(),
    onOpenBooking: jest.fn(),
  };

  await renderScreen(
    <FunctionSheetScreen {...actions} canOpenBooking isPrinting={false} sheet={of} />,
    language,
  );

  return actions;
}

describe('a function sheet (decision 680)', () => {
  it('leads with the plates, then the menu, add-ons and notes, and prints or shares the copy', async () => {
    const actions = await renderSheet(BASNET);

    expect(screen.getByText('Basnet family · Reception')).toBeTruthy();
    expect(screen.getByText('280')).toBeTruthy();
    expect(screen.getByText('• Chicken curry')).toBeTruthy();
    expect(screen.getByText('• Stage decoration × 1')).toBeTruthy();
    expect(screen.getByText('Bride arrives at six')).toBeTruthy();
    expect(screen.getByText('Rs 50,000')).toBeTruthy();

    await fireEvent.press(screen.getByText('Print'));
    await fireEvent.press(screen.getByText('Share'));
    await fireEvent.press(screen.getByLabelText('Call'));

    expect(actions.onPrint).toHaveBeenCalled();
    expect(actions.onShare).toHaveBeenCalled();
    expect(actions.onCall).toHaveBeenCalledWith('+9779841234570');
  });

  it('shows door staff no number and no money, as the API leaves them out', async () => {
    await renderSheet({ ...BASNET, familyPhone: null, balanceDue: null });

    expect(screen.queryByLabelText('Call')).toBeNull();
    expect(screen.queryByText('Still to pay')).toBeNull();
  });

  it('reads in Nepali, its digits too', async () => {
    await renderSheet(BASNET, 'ne');

    expect(screen.getByText('२८०')).toBeTruthy();
  });
});
