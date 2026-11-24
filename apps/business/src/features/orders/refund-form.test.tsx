import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import type { OrderDetail } from '@mela/contracts';
import { formatMoney } from '@mela/i18n';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { Alert, type AlertButton } from 'react-native';

import { renderScreen } from '../../../test/render';

import { RefundForm, type RefundFormProps } from './refund-form';

const id = (n: number) => `019a0000-0000-7000-8000-${String(n).padStart(12, '0')}`;
const rupees = (amountMinor: number) => ({ amountMinor, currency: 'NPR' as const });
const [ITEM, FIRST, SECOND] = [id(1), id(2), id(3)];

const ticket = (ticketId: string, code: string, admittedAt: string | null = null) => ({
  id: ticketId,
  orderItemId: ITEM,
  name: 'General entry',
  manualCode: code,
  status: 'VALID',
  isRefunding: false,
  holderName: 'Sita Thapa',
  attendeeName: '',
  attendeeEmail: '',
  attendeeEmailedAt: null,
  admittedAt,
});

const ORDER = {
  id: id(10),
  code: 'ML-7JKFHA',
  buyerName: 'Sita Thapa',
  status: 'PAID',
  kind: 'SALE',
  total: rupees(253_000),
  refundable: rupees(253_000),
  refunded: rupees(0),
  items: [
    {
      id: ITEM,
      name: 'General entry',
      choices: [],
      answers: [],
      quantity: 2,
      unitPrice: rupees(126_000),
      itemType: 'TICKET',
      refundedQuantity: 0,
    },
  ],
  tickets: [ticket(FIRST, 'GEN00001'), ticket(SECOND, 'GEN00002')],
  refunds: [],
} as unknown as OrderDetail;

const money = (amountMinor: number) => formatMoney(rupees(amountMinor));

/** Answers the confirmation with the button whose words are given. */
function confirmWith(words: string) {
  return jest.spyOn(Alert, 'alert').mockImplementation((_title, _body, buttons?: AlertButton[]) => {
    buttons?.find(({ text }) => text === words)?.onPress?.();
  });
}

async function openRefund(change: Partial<RefundFormProps> = {}) {
  const onQuote = jest.fn<RefundFormProps['onQuote']>((selection) =>
    Promise.resolve({
      amount: rupees(selection.kind === 'AMOUNT' ? (selection.amountMinor ?? 0) : 253_000),
      maximum: rupees(253_000),
    }),
  );
  const onRefund = jest.fn<RefundFormProps['onRefund']>(() => Promise.resolve(null));

  await renderScreen(
    <RefundForm
      makeKey={() => 'refund-key-1'}
      onQuote={onQuote}
      onRefund={onRefund}
      order={ORDER}
      {...change}
    />,
  );

  return { onQuote, onRefund };
}

beforeEach(() => {
  jest.restoreAllMocks();
});

describe('refunding an order in Mela Business (M5)', () => {
  it('quotes everything left, and refunds it once the buyer’s amount is confirmed', async () => {
    const alert = confirmWith(`Refund ${money(253_000)}`);
    const { onQuote, onRefund } = await openRefund();

    await waitFor(() => {
      expect(screen.getByText(`Refund ${money(253_000)}`)).toBeTruthy();
    });
    expect(onQuote).toHaveBeenLastCalledWith({
      kind: 'FULL',
      ticketIds: [],
      items: [],
      includeFees: false,
      returnToSale: false,
    });

    await fireEvent.press(screen.getByText(`Refund ${money(253_000)}`));

    await waitFor(() => {
      expect(onRefund).toHaveBeenCalledWith({
        kind: 'FULL',
        ticketIds: [],
        items: [],
        includeFees: false,
        returnToSale: false,
        clientKey: 'refund-key-1',
        reason: 'REQUESTED_BY_CUSTOMER',
        overrideScanned: false,
      });
    });
    expect(alert).toHaveBeenCalledWith(
      `Refund ${money(253_000)} to Sita Thapa?`,
      expect.any(String),
      expect.any(Array),
    );
  });

  it('refunds one chosen ticket with its fee, and sends the same key when tried again', async () => {
    confirmWith(`Refund ${money(253_000)}`);
    const onRefund = jest
      .fn<RefundFormProps['onRefund']>()
      .mockResolvedValueOnce('We couldn’t reach Mela. Try again.')
      .mockResolvedValueOnce(null);
    const { onQuote } = await openRefund({ onRefund });

    await fireEvent.press(screen.getByText('Choose items'));
    // The tickets are a picker field now, not a list in the form (decision 1080).
    await fireEvent.press(screen.getByLabelText('Tickets, Choose tickets'));
    await fireEvent.press(screen.getByText('Sita Thapa · GEN00002'));
    await fireEvent.press(screen.getByText('Done'));
    await fireEvent(screen.getByLabelText('Refund the booking fee'), 'selectedChange', true);

    await waitFor(() => {
      expect(onQuote).toHaveBeenLastCalledWith(
        expect.objectContaining({ kind: 'ITEMS', ticketIds: [SECOND], includeFees: true }),
      );
    });
    await fireEvent.press(screen.getByText(`Refund ${money(253_000)}`));
    await waitFor(() => {
      expect(screen.getByText('We couldn’t reach Mela. Try again.')).toBeTruthy();
    });
    await fireEvent.press(screen.getByText(`Refund ${money(253_000)}`));

    await waitFor(() => {
      expect(onRefund).toHaveBeenCalledTimes(2);
    });
    expect(onRefund.mock.calls.map(([body]) => body.clientKey)).toEqual([
      'refund-key-1',
      'refund-key-1',
    ]);
  });

  it('sends an amount in minor units, and never more than is left to refund', async () => {
    const { onQuote } = await openRefund();

    await fireEvent.press(screen.getByText('An amount'));
    await fireEvent.changeText(screen.getByLabelText('Amount'), '500');

    await waitFor(() => {
      expect(onQuote).toHaveBeenLastCalledWith(
        expect.objectContaining({ kind: 'AMOUNT', amountMinor: 50_000 }),
      );
    });

    await fireEvent.changeText(screen.getByLabelText('Amount'), '3000');

    expect(
      screen.getByText(`Up to ${money(253_000)}. Money only, so every ticket stays valid.`),
    ).toBeTruthy();
    expect(screen.getByText('Choose what to refund')).toBeDisabled();
  });

  it('asks before refunding a ticket someone was let in on', async () => {
    const used = {
      ...ORDER,
      tickets: [ticket(FIRST, 'GEN00001', '2026-11-21T06:00:00.000Z'), ticket(SECOND, 'GEN00002')],
    } as OrderDetail;

    await openRefund({ order: used });

    expect(
      screen.getByText(
        'Someone has already been let in on this order. Their ticket stops working.',
      ),
    ).toBeTruthy();
    await waitFor(() => {
      expect(screen.getByText(`Refund ${money(253_000)}`)).toBeDisabled();
    });
    await fireEvent(screen.getByLabelText('Refund used tickets too'), 'selectedChange', true);
    expect(screen.getByText(`Refund ${money(253_000)}`)).not.toBeDisabled();
  });
});
