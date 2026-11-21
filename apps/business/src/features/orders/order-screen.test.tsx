import { describe, expect, it, jest } from '@jest/globals';
import type { OrderDetail } from '@mela/contracts';
import { formatMoney } from '@mela/i18n';
import { fireEvent, screen } from '@testing-library/react-native';

import { renderScreen } from '../../../test/render';

import { OrderScreen, type OrderScreenProps } from './order-screen';

const id = (n: number) => `019a0000-0000-7000-8000-${String(n).padStart(12, '0')}`;
const rupees = (amountMinor: number) => ({ amountMinor, currency: 'NPR' as const });
const zero = rupees(0);

const ORDER = {
  id: id(10),
  code: 'ML-7JKFHA',
  status: 'PAID',
  kind: 'SALE',
  buyerName: 'Sita Thapa',
  email: 'sita@example.com',
  phone: '9841000099',
  address: [],
  eventName: 'Pokhara Lakeside Live',
  timezone: 'Asia/Kathmandu',
  doorPayment: null,
  soldByName: null,
  subtotal: rupees(252_000),
  discount: zero,
  promoCode: null,
  bookingFee: zero,
  messageFee: rupees(1_000),
  total: rupees(253_000),
  refunded: zero,
  refundable: rupees(253_000),
  platformFee: rupees(13_000),
  organiserReceives: rupees(240_000),
  vat: zero,
  refunds: [],
  invoice: null,
  tickets: [
    {
      id: id(1),
      orderItemId: id(5),
      name: 'General entry',
      manualCode: 'GEN00001',
      status: 'VALID',
      isRefunding: false,
      holderName: 'Sita Thapa',
      attendeeName: '',
      attendeeEmail: '',
      attendeeEmailedAt: null,
      admittedAt: null,
    },
  ],
} as unknown as OrderDetail;

async function openOrder(change: Partial<OrderScreenProps> = {}) {
  const props: OrderScreenProps = {
    order: ORDER,
    powers: { canEdit: true, canRefund: true },
    isBusy: false,
    onEditBuyer: jest.fn(),
    onEditHolder: jest.fn(),
    onResend: jest.fn(),
    onRefund: jest.fn(),
    onCancel: jest.fn(),
    onPrintTickets: jest.fn(),
    onShareTickets: jest.fn(),
    onInvoice: jest.fn(),
    ...change,
  };

  await renderScreen(<OrderScreen {...props} />);

  return props;
}

describe('an order in Mela Business (M5)', () => {
  it('shows what the organiser receives, the buyer, the tickets and the money', async () => {
    await openOrder();

    expect(screen.getByText('ML-7JKFHA')).toBeTruthy();
    expect(screen.getByText(`You receive ${formatMoney(rupees(240_000))}`)).toBeTruthy();
    expect(screen.getByText('sita@example.com')).toBeTruthy();
    expect(screen.getByText('General entry · GEN00001')).toBeTruthy();
    expect(screen.getByText('SMS delivery')).toBeTruthy();
    expect(screen.getByText(formatMoney(rupees(253_000)))).toBeTruthy();
  });

  it('refunds a sale, resends its tickets and changes who a ticket is for', async () => {
    const props = await openOrder();

    await fireEvent.press(screen.getByText('Refund'));
    await fireEvent.press(screen.getByText('Resend tickets'));
    await fireEvent.press(screen.getByLabelText('Edit the holder of ticket GEN00001'));

    expect(props.onRefund).toHaveBeenCalled();
    expect(props.onResend).toHaveBeenCalled();
    expect(props.onEditHolder).toHaveBeenCalledWith(id(1));
  });

  it('cancels a box office sale rather than refunding it, and says who sold it and how', async () => {
    const props = await openOrder({
      order: {
        ...ORDER,
        kind: 'BOX_OFFICE',
        buyerName: ' ',
        doorPayment: 'CASH',
        soldByName: 'Sanu Café',
      },
    });

    expect(screen.queryByText('Refund')).toBeNull();
    expect(screen.getByText(/^Sold at the box office by Sanu Café, paid in cash\./)).toBeTruthy();
    await fireEvent.press(screen.getByText('Cancel order'));
    expect(props.onCancel).toHaveBeenCalled();
  });

  it('keeps refunds and changes from a role that can only read', async () => {
    await openOrder({ powers: { canEdit: false, canRefund: false } });

    expect(screen.queryByText('Refund')).toBeNull();
    expect(screen.queryByText('Resend tickets')).toBeNull();
    expect(screen.queryByText('Edit buyer')).toBeNull();
  });
});
