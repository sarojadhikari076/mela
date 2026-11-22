import { describe, expect, it, jest } from '@jest/globals';
import type { AttentionList, EventView, OrderSummary, SalesTrend } from '@mela/contracts';
import { formatMoney } from '@mela/i18n';
import { fireEvent, screen } from '@testing-library/react-native';

import { renderScreen } from '../../../test/render';
import { LiveLine } from '../../shared/live-line';

import { OrganiserHomeScreen, type OrganiserHomeScreenProps } from './organiser-home-screen';

const id = (n: number) => `019a0000-0000-7000-8000-${String(n).padStart(12, '0')}`;
const rupees = (amountMinor: number) => ({ amountMinor, currency: 'NPR' as const });
const NOW = Date.parse('2026-11-21T06:00:00.000Z');

const day = (date: string, items: number) => ({
  date,
  orders: items,
  items,
  gross: rupees(items * 150_000),
  organiserReceives: rupees(items * 140_000),
});

const trend = (items: number, previousItems: number | null): SalesTrend => ({
  currency: 'NPR',
  currencies: ['NPR'],
  points: [day('2026-11-19', 0), day('2026-11-20', items - 2), day('2026-11-21', 2)],
  totals: { orders: items, items, gross: rupees(items * 150_000) },
  previous:
    previousItems === null
      ? null
      : { orders: previousItems, items: previousItems, gross: rupees(previousItems * 150_000) },
});

const ATTENTION: AttentionList = {
  items: [
    {
      kind: 'LOW_STOCK',
      eventId: id(10),
      eventSlug: 'pokhara-lakeside-live',
      eventName: 'Pokhara Lakeside Live',
      ticketTypeId: id(11),
      ticketName: 'Lakeside deck',
      available: 4,
      salesEndsAt: null,
      orders: null,
      amount: null,
    },
  ],
  issues: { active: 2, open: 2, urgent: 0, needsReply: 2 },
};

const EVENT = {
  id: id(10),
  name: 'Pokhara Lakeside Live',
  startsAt: '2026-11-23T12:15:00.000Z',
  endsAt: '2026-11-23T17:00:00.000Z',
  timezone: 'Asia/Kathmandu',
  city: 'Pokhara',
} as EventView;

const ORDER = {
  id: id(20),
  code: 'ML-7JKFHA',
  status: 'PAID',
  buyerName: 'Sita Thapa',
  email: '',
  phone: '',
  itemCount: 2,
  total: rupees(253_000),
  paidAt: '2026-11-21T05:19:00.000Z',
  eventId: id(10),
  eventName: 'Pokhara Lakeside Live',
  doorPayment: 'CASH',
} as OrderSummary;

async function openHome(change: Partial<OrganiserHomeScreenProps> = {}) {
  const props: OrganiserHomeScreenProps = {
    header: null,
    notices: null,
    week: trend(12, 10),
    trend: trend(40, 50),
    attention: ATTENTION,
    comingUp: [EVENT],
    recent: [ORDER],
    days: 30,
    onDays: jest.fn(),
    onCurrency: jest.fn(),
    onOpenOrder: jest.fn(),
    onOpenEvent: jest.fn(),
    onOpenEvents: jest.fn(),
    onOpenOrders: jest.fn(),
    timeZone: 'Asia/Kathmandu',
    now: NOW,
    failed: false,
    onRetry: jest.fn(),
    isRefreshing: false,
    onRefresh: jest.fn(),
    ...change,
  };

  await renderScreen(<OrganiserHomeScreen {...props} />);

  return props;
}

describe('the organiser’s Home in Mela Business (M5)', () => {
  it('says how the week is going in one sentence, and the range’s figures against the days before', async () => {
    await openHome();

    expect(screen.getByText('12 tickets sold this week, up 20%')).toBeTruthy();
    expect(screen.getByText(formatMoney(rupees(6_000_000)))).toBeTruthy();
    // Each figure's trend is a chip with an arrow; its card says it in words.
    expect(screen.getAllByText('20%', { includeHiddenElements: true })).toHaveLength(3);
    expect(screen.getByLabelText(/^Orders, 40, Down 20% on the days before$/)).toBeTruthy();
    expect(
      screen.getByLabelText(
        `Revenue by day: ${formatMoney(rupees(6_000_000))} in the last 30 days`,
      ),
    ).toBeTruthy();
  });

  it('opens each figure, event and order where its detail lives', async () => {
    const { onOpenOrders, onOpenEvent, onOpenOrder } = await openHome();

    await fireEvent.press(screen.getByLabelText(/^Orders, 40/));
    await fireEvent.press(screen.getByText(EVENT.name));
    await fireEvent.press(screen.getByText('Sita Thapa'));

    expect(onOpenOrders).toHaveBeenCalled();
    expect(onOpenEvent).toHaveBeenCalledWith(EVENT.id);
    expect(onOpenOrder).toHaveBeenCalledWith(ORDER.id);
  });

  it('changes the range when one is chosen', async () => {
    const { onDays } = await openHome();

    await fireEvent.press(screen.getByText('7 days'));

    expect(onDays).toHaveBeenCalledWith(7);
  });

  it('lists what needs the organiser, what is coming up and the latest orders', async () => {
    await openHome();

    expect(screen.getByText('Lakeside deck')).toBeTruthy();
    expect(screen.getByText('Only 4 left · Pokhara Lakeside Live')).toBeTruthy();
    expect(screen.getByText('2 reports waiting on a reply')).toBeTruthy();
    expect(screen.getByText('In 3 days')).toBeTruthy();
    expect(screen.getByText('Sita Thapa')).toBeTruthy();
    expect(screen.getByText('ML-7JKFHA')).toBeTruthy();
  });

  it('says a quiet week plainly, and offers to try again when sales can’t be read', async () => {
    const { onRetry } = await openHome({
      week: trend(0, 0),
      trend: undefined,
      failed: true,
      header: <LiveLine live="offline" />,
    });

    expect(screen.getByText('No sales this week yet')).toBeTruthy();
    expect(screen.getByText('Not live: pull down to read again')).toBeTruthy();
    await fireEvent.press(screen.getByText('Try again'));
    expect(onRetry).toHaveBeenCalled();
  });
});
