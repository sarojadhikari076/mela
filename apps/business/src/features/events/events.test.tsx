import { describe, expect, it, jest } from '@jest/globals';
import type { EventReadiness, EventView, RefundRun, SalesSummary } from '@mela/contracts';
import { formatMoney } from '@mela/i18n';
import { fireEvent, screen } from '@testing-library/react-native';
import type * as React from 'react';
import type * as ReactNative from 'react-native';

import { renderScreen } from '../../../test/render';

import { EventScreen, type EventScreenProps } from './event-screen';
import { EventsScreen, type EventsScreenProps } from './events-screen';

/**
 * The artwork's native view, which Jest has no stand-in for: a plain view in its place, found by
 * its id. Required inside, as Jest runs this before the imports above.
 */
jest.mock('expo-image', () => {
  const { createElement } = jest.requireActual<typeof React>('react');
  const { View } = jest.requireActual<typeof ReactNative>('react-native');

  return { Image: (props: object) => createElement(View, { ...props, testID: 'event-cover' }) };
});

const id = (n: number) => `019a0000-0000-7000-8000-${String(n).padStart(12, '0')}`;
const pounds = (amountMinor: number) => ({ amountMinor, currency: 'GBP' as const });

const EVENT = {
  id: id(1),
  name: 'Riverside Festival 2027',
  status: 'PUBLISHED',
  startsAt: '2027-07-03T11:00:00.000Z',
  endsAt: '2027-07-04T22:00:00.000Z',
  timezone: 'Europe/London',
  venueName: 'Riverside Park',
  city: 'London',
  version: 7,
} as EventView;

const SALES: SalesSummary = {
  currency: 'GBP',
  currencies: ['GBP'],
  orderCount: 181,
  itemCount: 461,
  gross: pounds(5_511_955),
  organiserReceives: pounds(5_300_000),
  byTicket: [
    { ticketTypeId: id(2), name: 'Weekend Pass', sold: 300, revenue: pounds(4_500_000) },
    { ticketTypeId: id(3), name: 'Day Ticket', sold: 161, revenue: pounds(1_011_955) },
  ],
};

const READY: EventReadiness = {
  isReady: true,
  checks: [{ check: 'DESCRIPTION', isRequired: true, isDone: true }],
  actions: ['UNPUBLISH', 'CANCEL'],
};

async function openEvent(change: Partial<EventScreenProps> = {}) {
  const props: EventScreenProps = {
    event: EVENT,
    readiness: READY,
    sales: SALES,
    refundRun: undefined,
    isBusy: false,
    onAction: jest.fn(),
    onRefundEveryone: jest.fn(),
    onRetryRefunds: jest.fn(),
    places: ['door', 'guests', 'boxOffice'],
    onPlace: jest.fn(),
    isRefreshing: false,
    onRefresh: jest.fn(),
    ...change,
  };

  await renderScreen(<EventScreen {...props} />);

  return props;
}

/** The Events tab's list, two events with one's sales, as a test changes it. */
const eventsProps = (change: Partial<EventsScreenProps> = {}): EventsScreenProps => ({
  header: null,
  search: '',
  onSearch: jest.fn(),
  status: null,
  onStatus: jest.fn(),
  events: [EVENT, { ...EVENT, id: id(9), name: 'Riverside Lates', status: 'DRAFT' }],
  sales: [
    {
      eventId: id(1),
      orders: 181,
      items: 461,
      gross: pounds(5_511_955),
      organiserReceives: pounds(5_300_000),
    },
  ],
  failed: false,
  onRetry: jest.fn(),
  hasMore: false,
  onMore: jest.fn(),
  isRefreshing: false,
  onRefresh: jest.fn(),
  onOpen: jest.fn(),
  total: 2,
  counts: { ALL: 2, DRAFT: 1, PUBLISHED: 1, CANCELLED: 3, ARCHIVED: 0 },
  actions: {
    onDoor: jest.fn(),
    onBoxOffice: jest.fn(),
    onEdit: jest.fn(),
    onShare: jest.fn(),
    onSeePage: jest.fn(),
  },
  ...change,
});

describe('the Events tab in Mela Business (M5)', () => {
  it('lists events with their status and what each has sold, and narrows by status', async () => {
    const props = eventsProps();

    await renderScreen(<EventsScreen {...props} />);

    // What an event has taken is the row's figure, with how many it has sold under it.
    expect(screen.getByText(formatMoney(pounds(5_511_955)))).toBeTruthy();
    expect(screen.getByText('461 sold')).toBeTruthy();
    expect(screen.getByText('No sales yet')).toBeTruthy();
    await fireEvent.press(screen.getByText('Riverside Festival 2027'));
    await fireEvent.press(screen.getByText('Cancelled'));

    expect(props.onOpen).toHaveBeenCalledWith(id(1));
    expect(props.onStatus).toHaveBeenCalledWith('CANCELLED');
    expect(screen.getByText('2 events')).toBeTruthy();
    // Each status's pill carries its count, from the first page.
    expect(screen.getByText('3')).toBeTruthy();

    // A swipe or a long press reaches these; VoiceOver and TalkBack reach them as the row's own
    // actions (1082). A draft isn't on sale, so it has no link to share or page to see.
    const published = screen.getByRole('button', { name: /Riverside Festival 2027/ });
    const names = (published.props.accessibilityActions as { name: string }[]).map(
      ({ name }) => name,
    );

    expect(names).toEqual([
      'Open event',
      'Door',
      'Box office',
      'Edit details',
      'See the event page',
      'Share link',
    ]);
    await fireEvent(published, 'accessibilityAction', { nativeEvent: { actionName: 'Door' } });
    expect(props.actions?.onDoor).toHaveBeenCalledWith(id(1));

    const draft = screen.getByRole('button', { name: /Riverside Lates/ });

    expect(
      (draft.props.accessibilityActions as { name: string }[]).map(({ name }) => name),
    ).toEqual(['Open event', 'Door', 'Box office', 'Edit details']);
  });

  it('says a search or a status found nothing, rather than that there are no events (1083)', async () => {
    await renderScreen(<EventsScreen {...eventsProps({ events: [], search: 'zzzz' })} />);
    expect(screen.getByText('No events match')).toBeTruthy();
    expect(screen.queryByText('No events yet')).toBeNull();

    await renderScreen(<EventsScreen {...eventsProps({ events: [], status: 'CANCELLED' })} />);
    expect(screen.getByText('No events match')).toBeTruthy();

    await renderScreen(<EventsScreen {...eventsProps({ events: [] })} />);
    expect(screen.getByText('No events yet')).toBeTruthy();
  });
});

describe('an event’s page in Mela Business (M5)', () => {
  it('shows its artwork across the top, and nothing in its place without any', async () => {
    // Decorative, so hidden from screen readers, which the query has to be told to look past.
    const hidden = { includeHiddenElements: true };

    await openEvent({
      event: { ...EVENT, coverImageUrl: 'https://cdn.example.com/riverside.jpg' },
    });
    expect(screen.getByTestId('event-cover', hidden).props.source).toBe(
      'https://cdn.example.com/riverside.jpg',
    );

    await openEvent();
    expect(screen.queryByTestId('event-cover', hidden)).toBeNull();
  });

  it('shows what it sold ticket by ticket, and offers the actions the API allows', async () => {
    const props = await openEvent();

    expect(screen.getByText(formatMoney(pounds(5_511_955)))).toBeTruthy();
    expect(screen.getByText(`You receive ${formatMoney(pounds(5_300_000))}`)).toBeTruthy();
    // Each ticket's takings are its row's figure, with how many it sold under it.
    expect(screen.getByText(formatMoney(pounds(4_500_000)))).toBeTruthy();
    expect(screen.getByText('300 sold')).toBeTruthy();
    expect(screen.queryByText('Publish')).toBeNull();

    await fireEvent.press(screen.getByText('Cancel event'));
    expect(props.onAction).toHaveBeenCalledWith('CANCEL');
  });

  it('opens the pages that run it, for the roles that can read each', async () => {
    const props = await openEvent({ places: ['door', 'guests'] });

    expect(screen.getByText('Run the event')).toBeTruthy();
    expect(screen.queryByText('Box office')).toBeNull();

    await fireEvent.press(screen.getByText('Guest list'));
    expect(props.onPlace).toHaveBeenCalledWith('guests');
  });

  it('lists what a draft still needs, and keeps publishing off until it’s ready', async () => {
    await openEvent({
      event: { ...EVENT, status: 'DRAFT' },
      readiness: {
        isReady: false,
        checks: [
          { check: 'DESCRIPTION', isRequired: true, isDone: true },
          { check: 'PAYOUTS', isRequired: true, isDone: false },
        ],
        actions: ['PUBLISH'],
      },
    });

    // Done or still needed, in words a screen reader says as well as by each mark.
    expect(screen.getByLabelText('✓ Describe your event')).toBeTruthy();
    expect(screen.getByLabelText('• Connect Stripe to get paid')).toBeTruthy();
    expect(screen.getByText('Publish')).toBeDisabled();
  });

  it('refunds everyone after a cancellation, and says what is owed first', async () => {
    const run: RefundRun = {
      status: 'NOT_STARTED',
      remainingOrders: 181,
      remaining: pounds(5_511_955),
      refundedOrders: 0,
      refunded: pounds(0),
      inProgressOrders: 0,
      failures: [],
      manualOrders: 0,
    };
    const props = await openEvent({
      event: { ...EVENT, status: 'CANCELLED' },
      readiness: { ...READY, actions: ['ARCHIVE'] },
      refundRun: run,
    });

    expect(screen.getByText('This event is cancelled')).toBeTruthy();
    expect(
      screen.getByText(
        `181 orders still owed ${formatMoney(pounds(5_511_955))}. Nothing has been refunded yet.`,
      ),
    ).toBeTruthy();
    await fireEvent.press(screen.getByText('Refund everyone'));
    expect(props.onRefundEveryone).toHaveBeenCalled();
  });
});
