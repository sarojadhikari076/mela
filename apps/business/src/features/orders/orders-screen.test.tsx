import { describe, expect, it, jest } from '@jest/globals';
import type { AudienceMember, OrderSummary } from '@mela/contracts';
import { formatMoney } from '@mela/i18n';
import { fireEvent, screen } from '@testing-library/react-native';

import { renderScreen } from '../../../test/render';

import { OrdersScreen, type OrdersScreenProps } from './orders-screen';

const id = (n: number) => `019a0000-0000-7000-8000-${String(n).padStart(12, '0')}`;
const rupees = (amountMinor: number) => ({ amountMinor, currency: 'NPR' as const });

const order = (n: number, change: Partial<OrderSummary> = {}): OrderSummary => ({
  id: id(n),
  code: `ML-ORDER${String(n)}`,
  status: 'PAID',
  buyerName: 'Sita Thapa',
  email: 'sita@example.com',
  phone: '',
  itemCount: 2,
  total: rupees(253_000),
  paidAt: '2026-11-21T05:19:00.000Z',
  eventId: id(100 + n),
  eventName: `Event ${String(n)}`,
  doorPayment: null,
  ...change,
});

const BUYER: AudienceMember = {
  email: 'grace@example.com',
  phone: '',
  name: 'Grace Patel',
  orders: 3,
  items: 6,
  spent: [rupees(1_890_000)],
  lastOrderAt: '2026-11-19T12:38:00.000Z',
};

async function openOrders(change: Partial<OrdersScreenProps> = {}) {
  const props: OrdersScreenProps = {
    header: null,
    view: 'orders',
    onView: jest.fn(),
    search: '',
    onSearch: jest.fn(),
    status: null,
    onStatus: jest.fn(),
    orders: [
      order(1),
      order(2, { buyerName: ' ', doorPayment: 'CASH' }),
      order(3, { status: 'REFUNDED' }),
    ],
    audience: undefined,
    failed: false,
    onRetry: jest.fn(),
    hasMore: false,
    onMore: jest.fn(),
    isRefreshing: false,
    onRefresh: jest.fn(),
    timeZone: 'Asia/Kathmandu',
    onOpen: jest.fn(),
    ...change,
  };

  await renderScreen(<OrdersScreen {...props} />);

  return props;
}

describe('the Orders tab in Mela Business (M5)', () => {
  it('lists orders with who bought, the code and event, and a status when it isn’t simply paid', async () => {
    const { onOpen } = await openOrders();

    expect(screen.getAllByText('Sita Thapa')).toHaveLength(2);
    expect(screen.getByText('Box office buyer')).toBeTruthy();
    expect(screen.getByText('ML-ORDER1 · Event 1')).toBeTruthy();
    expect(screen.getAllByText(formatMoney(rupees(253_000)))).toHaveLength(3);
    expect(screen.getAllByText('Refunded').length).toBeGreaterThan(0);

    await fireEvent.press(screen.getByText('ML-ORDER1 · Event 1'));
    expect(onOpen).toHaveBeenCalledWith(id(1));
  });

  it('searches and narrows by status', async () => {
    const { onSearch, onStatus } = await openOrders();

    await fireEvent.changeText(screen.getByLabelText('Search orders'), 'sita');
    await fireEvent.press(screen.getByText('Partly refunded'));

    expect(onSearch).toHaveBeenCalledWith('sita');
    expect(onStatus).toHaveBeenCalledWith('PARTIALLY_REFUNDED');
  });

  it('shows the audience: everyone who bought, their orders and what they spent', async () => {
    await openOrders({ view: 'audience', audience: [BUYER] });

    expect(screen.getByText('Grace Patel')).toBeTruthy();
    expect(screen.getByText(/^3 orders · Last /)).toBeTruthy();
    expect(screen.getByText(formatMoney(rupees(1_890_000)))).toBeTruthy();
  });

  it('says when nothing is sold yet, and offers to try again when the list can’t be read', async () => {
    await openOrders({ orders: [] });
    expect(screen.getByText('No orders yet')).toBeTruthy();

    const { onRetry } = await openOrders({ orders: undefined, failed: true });

    await fireEvent.press(screen.getByText('Try again'));
    expect(onRetry).toHaveBeenCalled();
  });
});
