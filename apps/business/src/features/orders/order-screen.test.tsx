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
  paidAt: '2026-11-21T05:19:00.000Z',
  items: [
    {
      id: id(5),
      name: 'General entry',
      choices: ['Standing'],
      answers: [],
      quantity: 1,
      unitPrice: rupees(252_000),
      itemType: 'TICKET',
      refundedQuantity: 0,
    },
  ],
  timeline: [
    {
      id: id(30),
      type: 'TICKETS_ISSUED',
      actorName: 'Mela',
      data: { count: '1' },
      occurredAt: '2026-11-21T05:20:00.000Z',
    },
    {
      id: id(31),
      type: 'ORDER_PLACED',
      actorName: 'Sita Thapa',
      data: { totalMinor: '253000', promoCode: 'DASHAIN' },
      occurredAt: '2026-11-21T05:19:00.000Z',
    },
  ],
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
    isRefreshing: false,
    onRefresh: jest.fn(),
    ...change,
  };

  await renderScreen(<OrderScreen {...props} />);

  return props;
}

describe('an order in Mela Business (M5)', () => {
  it('shows what the organiser receives, the buyer, the tickets and the money', async () => {
    await openOrder();

    expect(screen.getByText('ML-7JKFHA')).toBeTruthy();
    // Under the headline, with when it was paid: any space, as money is written with a hard one.
    const receives = formatMoney(rupees(240_000)).replace(/\s/gu, '\\s');

    expect(screen.getByText(new RegExp(`^You\\sreceive\\s${receives}`, 'u'))).toBeTruthy();
    expect(screen.getByText('sita@example.com')).toBeTruthy();
    // A ticket for the buyer is its kind alone, its door code under it.
    expect(screen.getByText('General entry')).toBeTruthy();
    expect(screen.getByText('GEN00001')).toBeTruthy();
    expect(screen.getByText('SMS delivery')).toBeTruthy();
    // What the buyer paid heads the page, and closes the payment's first sum.
    expect(screen.getAllByText(formatMoney(rupees(253_000)))).toHaveLength(2);
  });

  it('lists what was bought, and what has happened to the order, newest first', async () => {
    await openOrder();

    expect(screen.getByText('1 × General entry')).toBeTruthy();
    expect(screen.getByText(`${formatMoney(rupees(252_000))} each`)).toBeTruthy();
    expect(screen.getByText('1 ticket issued')).toBeTruthy();
    expect(screen.getByText(`Paid ${formatMoney(rupees(253_000))}`)).toBeTruthy();
    expect(screen.getByText('Promo code DASHAIN')).toBeTruthy();
  });

  it('prints, shares and sends the tickets', async () => {
    const props = await openOrder();

    await fireEvent.press(screen.getByText('Tickets PDF'));
    await fireEvent.press(screen.getByText('Share the tickets'));

    expect(props.onPrintTickets).toHaveBeenCalled();
    expect(props.onShareTickets).toHaveBeenCalled();
    expect(screen.queryByText('Invoice PDF')).toBeNull();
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
