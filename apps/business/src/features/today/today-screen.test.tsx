import { describe, expect, it, jest } from '@jest/globals';
import type { BookingSummary, ForwardBook } from '@mela/contracts';
import { fireEvent, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { renderScreen } from '../../../test/render';

import { TodayScreen } from './today-screen';

const HALL = '019a0000-0000-7000-8000-0000000000a1';
const SHIFT = '019a0000-0000-7000-8000-0000000000b1';
const slot = (date: string) => ({ hallId: HALL, shiftId: SHIFT, date });

function booking(
  id: number,
  familyName: string,
  status: BookingSummary['status'],
  extra: Partial<BookingSummary> = {},
): BookingSummary {
  return {
    id: `019a0000-0000-7000-8000-${String(id).padStart(12, '0')}`,
    status,
    familyName,
    phone: null,
    occasion: 'WEDDING',
    source: 'CALL',
    guests: null,
    slot: status === 'ENQUIRY' ? null : slot('2026-11-24'),
    heldUntil: null,
    lapsedAt: null,
    currency: 'NPR',
    createdAt: '2026-11-01T00:00:00.000Z',
    ...extra,
  };
}

const LAMA = booking(1, 'Lama family', 'HELD', {
  phone: '+9779841000004',
  heldUntil: '2026-11-21T12:15:00.000Z',
});
const RAI = booking(2, 'Rai family', 'ENQUIRY');

const BOOK: ForwardBook = {
  today: '2026-11-21',
  weekEnd: '2026-11-27',
  halls: [{ id: HALL, name: 'Shubha Hall' }],
  shifts: [{ id: SHIFT, name: 'Evening' }],
  functions: [
    booking(3, 'Basnet family', 'CONFIRMED', { occasion: 'RECEPTION', slot: slot('2026-11-22') }),
    LAMA,
  ],
  lapsing: { count: 1, items: [LAMA] },
  enquiries: { count: 3, items: [RAI] },
  waitlist: { count: 0, items: [] },
  saait: [
    {
      year: 2083,
      month: 8,
      known: true,
      days: ['2026-11-24', '2026-11-25'],
      total: { sold: 2, held: 1, taken: 13, free: 56, passed: 0 },
      slots: [],
    },
    {
      year: 2083,
      month: 9,
      known: true,
      days: [],
      total: { sold: 0, held: 0, taken: 0, free: 0, passed: 0 },
      slots: [],
    },
  ],
  money: {
    heldAdvances: { amountMinor: 131_719_000, currency: 'NPR' },
    dueThisWeek: { amountMinor: 5_000_000, currency: 'NPR' },
  },
};

function renderToday(language: 'en' | 'ne' = 'en') {
  const onCall = jest.fn<(phone: string) => void>();
  const onOpenBooking = jest.fn<(id: string) => void>();
  const onSeeAll = jest.fn();
  const rendered = renderScreen(
    <TodayScreen
      book={BOOK}
      header={<Text>Header</Text>}
      isRefreshing={false}
      onCall={onCall}
      onOpenBooking={onOpenBooking}
      onRefresh={jest.fn()}
      onSeeAll={onSeeAll}
    />,
    language,
  );

  return { rendered, onCall, onOpenBooking, onSeeAll };
}

describe("a palace's Today (decision 995)", () => {
  it('lists who needs a call, most urgent first, and calls the family from the phone', async () => {
    const { rendered, onCall, onSeeAll } = renderToday();

    await rendered;

    expect(screen.getByLabelText('Lama family. Hold ends 5 Mangsir 2083, 18:00')).toBeTruthy();
    expect(screen.getByLabelText(/^Rai family\. Enquiry, no hold yet/)).toBeTruthy();
    // Five calls are a glance's worth; the rest are in Bookings.
    await fireEvent.press(screen.getByLabelText('See every family in Bookings'));

    expect(onSeeAll).toHaveBeenCalled();

    await fireEvent.press(screen.getByLabelText('Call the Lama family family'));

    expect(onCall).toHaveBeenCalledWith('+9779841000004');
    // A family with no number has no call to make.
    expect(screen.queryByLabelText('Call the Rai family family')).toBeNull();
  });

  it("opens a family's booking", async () => {
    const { rendered, onOpenBooking } = renderToday();

    await rendered;
    await fireEvent.press(screen.getByLabelText(/^Rai family\./));

    expect(onOpenBooking).toHaveBeenCalledWith(RAI.id);
  });

  it('offers a family’s booking and call from a long press on their line', async () => {
    const { rendered, onCall, onOpenBooking } = renderToday();

    await rendered;

    const lama = screen.getByLabelText(/^Lama family\./);
    const names = (lama.props.accessibilityActions as { name: string }[]).map(({ name }) => name);

    expect(names).toEqual(['Open booking', 'Call']);
    await fireEvent(lama, 'accessibilityAction', { nativeEvent: { actionName: 'Call' } });
    await fireEvent(lama, 'accessibilityAction', { nativeEvent: { actionName: 'Open booking' } });

    expect(onCall).toHaveBeenCalledWith('+9779841000004');
    expect(onOpenBooking).toHaveBeenCalledWith(LAMA.id);
  });

  it('says the week in numbers, the money in rupees', async () => {
    await renderToday().rendered;

    expect(screen.getByText('Advances held')).toBeTruthy();
    expect(screen.getByText('Rs 13,17,190')).toBeTruthy();
    expect(screen.getByText('Rs 50,000')).toBeTruthy();
  });

  it("lists the week's functions a day at a time", async () => {
    await renderToday().rendered;

    expect(screen.getByText('6 Mangsir 2083 · Sun 22 Nov')).toBeTruthy();
    expect(screen.getByText('Reception · Evening · Shubha Hall')).toBeTruthy();
    // Confirmed is how a function usually stands; only a hold says so.
    expect(screen.queryByText(/Confirmed/)).toBeNull();
    expect(screen.getByText(/^Held · /)).toBeTruthy();
    expect(screen.getByText('8 Mangsir 2083 · Tue 24 Nov')).toBeTruthy();
  });

  it("says how much of the month's saait is sold, and when a month has none", async () => {
    await renderToday().rendered;

    expect(
      screen.getByLabelText('Mangsir 2083 has 72 saait slots and you’ve sold 2.'),
    ).toBeTruthy();
    expect(screen.getByText('2 of 72 sold')).toBeTruthy();
    expect(screen.getByText('1 held')).toBeTruthy();
    expect(screen.getByText('56 free')).toBeTruthy();
    expect(screen.getByText('13 taken by a hall they share')).toBeTruthy();
    expect(screen.getByText('Poush 2083 has no saait days.')).toBeTruthy();
  });

  it('reads in Nepali, with Nepali digits', async () => {
    await renderToday('ne').rendered;

    expect(screen.getByText('तपाईंको काम')).toBeTruthy();
    expect(screen.getByText(/७२/)).toBeTruthy();
    expect(screen.getByLabelText('Lama family परिवारलाई फोन गर्नुहोस्')).toBeTruthy();
  });
});
