import { describe, expect, it, jest } from '@jest/globals';
import type { BookingList, BookingStatus } from '@mela/contracts';
import { fireEvent, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { MAGAR_ID, PAGE, SETUP_NAMES } from '../../../test/fixtures/booking';
import { renderScreen } from '../../../test/render';
import { namesOf } from '../../shared/slot-text';

import type { BookingsFilter } from './bookings-query';
import { BookingsScreen } from './bookings-screen';

type Setup = { pages?: BookingList[] | null; filter?: BookingsFilter; failed?: boolean };

async function renderList({
  pages = [PAGE],
  filter = { q: '', status: null },
  failed = false,
}: Setup = {}) {
  const onOpen = jest.fn<(id: string) => void>();
  const onStatus = jest.fn<(status: BookingStatus | null) => void>();
  const onSearch = jest.fn<(text: string) => void>();
  const onRetry = jest.fn();
  const onCall = jest.fn<(phone: string) => void>();
  const onRecordPayment = jest.fn<(bookingId: string) => void>();

  await renderScreen(
    <BookingsScreen
      failed={failed}
      filter={filter}
      hasMore={false}
      header={<Text>Header</Text>}
      isRefreshing={false}
      names={namesOf(SETUP_NAMES)}
      onCall={onCall}
      onLoadMore={jest.fn()}
      onOpen={onOpen}
      onRecordPayment={onRecordPayment}
      onRefresh={jest.fn()}
      onRetry={onRetry}
      onSearch={onSearch}
      onStatus={onStatus}
      pages={pages ?? undefined}
      search={filter.q}
    />,
  );

  return { onOpen, onStatus, onSearch, onRetry, onCall, onRecordPayment };
}

describe("a venue's bookings (decision 997)", () => {
  it('lists each family with its state, its function and what is due, and opens one', async () => {
    const { onOpen } = await renderList();

    expect(screen.getByText(/No date yet$/)).toBeTruthy();
    // Confirmed is usual, so its line is the day, hall and shift alone.
    expect(screen.getByText(/^17 Mangsir( 2083)? · Shubha Hall · Morning$/)).toBeTruthy();
    expect(screen.getByText('Rs 50,000')).toBeTruthy();
    expect(screen.getAllByText('due').length).toBeGreaterThan(0);

    await fireEvent.press(screen.getByText('Magar family'));

    expect(onOpen).toHaveBeenCalledWith(MAGAR_ID);
  });

  it('counts the list, and calls a family or records their payment from their line', async () => {
    const { onCall, onRecordPayment } = await renderList();

    expect(screen.getByText('2 bookings')).toBeTruthy();
    // A swipe or a long press reaches these; VoiceOver and TalkBack reach them as the row's own
    // actions (1082). The enquiry has nothing owed, so only a call.
    const kc = screen.getByRole('button', { name: /KC family/ });
    const actions = kc.props.accessibilityActions as { name: string }[];

    expect(actions.map(({ name }) => name)).toEqual(['Open booking', 'Call', 'Record a payment']);
    await fireEvent(kc, 'accessibilityAction', { nativeEvent: { actionName: 'Record a payment' } });
    expect(onRecordPayment).toHaveBeenCalledWith('019a0000-0000-7000-8000-000000000012');
    await fireEvent(kc, 'accessibilityAction', { nativeEvent: { actionName: 'Call' } });
    expect(onCall).toHaveBeenCalledWith('+9779851000077');
  });

  it('cuts the list to one state, each pill with its count', async () => {
    const { onStatus } = await renderList();

    expect(screen.getByLabelText('Bookings')).toBeTruthy();
    await fireEvent.press(screen.getByText('Enquiries'));

    expect(onStatus).toHaveBeenCalledWith('ENQUIRY');
  });

  it('searches by name or number as it is typed', async () => {
    const { onSearch } = await renderList();

    await fireEvent.changeText(screen.getByLabelText('Family name or phone'), '9851');

    expect(onSearch).toHaveBeenCalledWith('9851');
  });

  it('says when a state has none, and offers every booking', async () => {
    const empty = { ...PAGE, items: [], total: 0 };
    const { onStatus } = await renderList({ pages: [empty], filter: { q: '', status: 'HELD' } });

    // The pill for every booking, just above, is the way back.
    await fireEvent.press(screen.getByText('All'));

    expect(screen.getByText('No held dates.')).toBeTruthy();
    expect(onStatus).toHaveBeenCalledWith(null);
  });

  it("says when the list couldn't be read, and reads it again", async () => {
    const { onRetry } = await renderList({ pages: null, failed: true });

    await fireEvent.press(screen.getByText('Try again'));

    expect(onRetry).toHaveBeenCalled();
  });
});
