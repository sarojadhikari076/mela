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
    total: { total: 3 },
    counts: { ALL: 3, PAID: 1, PARTIALLY_REFUNDED: 0, REFUNDED: 1, CANCELLED: 0 },
    onResend: jest.fn(),
    onShareTickets: jest.fn(),
    onRefund: jest.fn(),
    onCancel: jest.fn(),
    onShowOrders: jest.fn(),
    onCall: jest.fn(),
    onEmail: jest.fn(),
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

  it('counts the orders and each status', async () => {
    await openOrders();

    expect(screen.getByText('3 orders')).toBeTruthy();
    // Each pill says what it holds, none for a status with nothing in it.
    expect(screen.getByText('3')).toBeTruthy();
    expect(screen.getAllByText('1').length).toBeGreaterThan(0);
  });

  it('offers each order the actions its kind allows, for VoiceOver and a long press', async () => {
    const { onResend, onRefund, onCancel, onShareTickets } = await openOrders();
    const names = (row: ReturnType<typeof screen.getByRole>) =>
      (row.props.accessibilityActions as { name: string }[]).map(({ name }) => name);
    const sale = screen.getByRole('button', { name: /ML-ORDER1/ });
    const door = screen.getByRole('button', { name: /ML-ORDER2/ });
    const refunded = screen.getByRole('button', { name: /ML-ORDER3/ });

    expect(names(sale)).toEqual(['Open order', 'Resend tickets', 'Share the tickets', 'Refund']);
    expect(names(door)).toEqual([
      'Open order',
      'Resend tickets',
      'Share the tickets',
      'Cancel order',
    ]);
    // Nothing is left to refund on a refunded order.
    expect(names(refunded)).toEqual(['Open order', 'Resend tickets', 'Share the tickets']);

    await fireEvent(sale, 'accessibilityAction', { nativeEvent: { actionName: 'Resend tickets' } });
    await fireEvent(sale, 'accessibilityAction', { nativeEvent: { actionName: 'Refund' } });
    await fireEvent(sale, 'accessibilityAction', {
      nativeEvent: { actionName: 'Share the tickets' },
    });
    await fireEvent(door, 'accessibilityAction', { nativeEvent: { actionName: 'Cancel order' } });

    expect(onResend).toHaveBeenCalledWith(expect.objectContaining({ id: id(1) }));
    expect(onRefund).toHaveBeenCalledWith(expect.objectContaining({ id: id(1) }));
    expect(onShareTickets).toHaveBeenCalledWith(expect.objectContaining({ id: id(1) }));
    expect(onCancel).toHaveBeenCalledWith(expect.objectContaining({ id: id(2) }));
  });

  it('leaves out what a role may not do', async () => {
    await openOrders({ onResend: undefined, onRefund: undefined, onCancel: undefined });

    const sale = screen.getByRole('button', { name: /ML-ORDER1/ });

    expect((sale.props.accessibilityActions as { name: string }[]).map(({ name }) => name)).toEqual(
      ['Open order', 'Share the tickets'],
    );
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

  it('offers a buyer their orders, a call and an email', async () => {
    const { onShowOrders, onCall, onEmail } = await openOrders({
      view: 'audience',
      audience: [{ ...BUYER, phone: '9841000099' }],
      total: { total: 1 },
    });
    const row = screen.getByLabelText(/^Grace Patel/);
    const act = (actionName: string) =>
      fireEvent(row, 'accessibilityAction', { nativeEvent: { actionName } });

    expect(screen.getByText('1 buyer')).toBeTruthy();
    expect((row.props.accessibilityActions as { name: string }[]).map(({ name }) => name)).toEqual([
      'Show their orders',
      'Call',
      'Email',
    ]);
    await act('Show their orders');
    await act('Call');
    await act('Email');

    expect(onShowOrders).toHaveBeenCalled();
    expect(onCall).toHaveBeenCalledWith('9841000099');
    expect(onEmail).toHaveBeenCalledWith('grace@example.com');
  });

  it('says when nothing is sold yet, and offers to try again when the list can’t be read', async () => {
    await openOrders({ orders: [] });
    expect(screen.getByText('No orders yet')).toBeTruthy();

    const { onRetry } = await openOrders({ orders: undefined, failed: true });

    await fireEvent.press(screen.getByText('Try again'));
    expect(onRetry).toHaveBeenCalled();
  });
});

describe('the Orders tab with nothing found', () => {
  it('says a search or a status found nothing, rather than that nothing is sold (1083)', async () => {
    await openOrders({ orders: [], search: 'zzzz' });
    expect(screen.getByText('No orders match')).toBeTruthy();
    expect(screen.queryByText('No orders yet')).toBeNull();

    await openOrders({ orders: [], status: 'REFUNDED' });
    expect(screen.getByText('No orders match')).toBeTruthy();

    await openOrders({ view: 'audience', audience: [], search: 'zzzz' });
    expect(screen.getByText('No buyers match')).toBeTruthy();
  });
});
