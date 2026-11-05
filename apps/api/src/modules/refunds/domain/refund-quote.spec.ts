import type { RefundSelection } from '@ticketpulse/contracts';
import { describe, expect, it } from 'vitest';

import { RefundSelectionInvalidError } from './refund-errors.js';
import { quoteRefund, refundedStatus, shareOf, type QuoteOrder } from './refund-quote.js';

const PASS = '00000000-0000-4000-8000-000000000001';
const SHIRT = '00000000-0000-4000-8000-000000000002';
const FIRST = '00000000-0000-4000-8000-000000000011';
const SECOND = '00000000-0000-4000-8000-000000000012';

/** Two £100 passes with £10 off each and a £3.25 fee, and three £20 shirts with 65p fees. */
const order: QuoteOrder = {
  totalMinor: 18_000 + 650 + 6000 + 195,
  refundedMinor: 0,
  items: [
    {
      id: PASS,
      itemType: 'ADMISSION',
      unitPriceMinor: 10_000,
      quantity: 2,
      discountMinor: 2000,
      buyerFeeMinor: 650,
      refundedQuantity: 0,
    },
    {
      id: SHIRT,
      itemType: 'MERCHANDISE',
      unitPriceMinor: 2000,
      quantity: 3,
      discountMinor: 0,
      buyerFeeMinor: 195,
      refundedQuantity: 0,
    },
  ],
  tickets: [
    { id: FIRST, orderItemId: PASS, position: 0, status: 'VALID' },
    { id: SECOND, orderItemId: PASS, position: 1, status: 'VALID' },
  ],
  pending: [],
};

const selection = (change: Partial<RefundSelection>): RefundSelection => ({
  kind: 'FULL',
  ticketIds: [],
  items: [],
  includeFees: true,
  returnToSale: false,
  ...change,
});

type ChooseArgs = { ticketIds?: string[]; includeFees?: boolean; quantity?: number };

const choose = (change: ChooseArgs) =>
  selection({
    kind: 'ITEMS',
    ticketIds: change.ticketIds ?? [],
    items: change.quantity ? [{ orderItemId: SHIRT, quantity: change.quantity }] : [],
    includeFees: change.includeFees ?? true,
  });

describe('shareOf', () => {
  it('always adds up to the whole', () => {
    expect([0, 1, 2].map((position) => shareOf(100, 3, position))).toEqual([33, 33, 34]);
  });
});

describe('quoteRefund', () => {
  it('gives back everything left for a full refund', () => {
    const quote = quoteRefund(order, selection({}));

    expect(quote.amountMinor).toBe(order.totalMinor);
    expect(quote.ticketIds).toEqual([FIRST, SECOND]);
    expect(quote.items).toEqual([{ orderItemId: SHIRT, quantity: 3 }]);
  });

  it('can keep the booking fee', () => {
    const quote = quoteRefund(order, selection({ includeFees: false }));

    expect(quote.amountMinor).toBe(18_000 + 6000);
  });

  it('prices one ticket after its discount and with its fee', () => {
    expect(quoteRefund(order, choose({ ticketIds: [FIRST] })).amountMinor).toBe(9000 + 325);
    expect(quoteRefund(order, choose({ ticketIds: [FIRST], includeFees: false })).amountMinor).toBe(
      9000,
    );
  });

  it('prices add-ons by quantity', () => {
    expect(quoteRefund(order, choose({ quantity: 2 })).amountMinor).toBe(4000 + 130);
  });

  it('refuses a ticket already refunded or being refunded', () => {
    const voided = {
      ...order,
      tickets: order.tickets.map((ticket) =>
        ticket.id === FIRST ? { ...ticket, status: 'VOID' } : ticket,
      ),
    };
    const pending = {
      ...order,
      pending: [{ amountMinor: 9325, ticketIds: [FIRST], items: [] }],
    };

    expect(() => quoteRefund(voided, choose({ ticketIds: [FIRST] }))).toThrow(
      RefundSelectionInvalidError,
    );
    expect(() => quoteRefund(pending, choose({ ticketIds: [FIRST] }))).toThrow(
      RefundSelectionInvalidError,
    );
  });

  it('refuses more add-ons than are left', () => {
    const items = order.items.map((item) =>
      item.id === SHIRT ? { ...item, refundedQuantity: 2 } : item,
    );

    expect(() => quoteRefund({ ...order, items }, choose({ quantity: 2 }))).toThrow(
      RefundSelectionInvalidError,
    );
  });

  it('refuses an empty choice', () => {
    expect(() => quoteRefund(order, choose({}))).toThrow(RefundSelectionInvalidError);
  });

  it('refuses an amount over what is left, counting refunds in progress', () => {
    const halfGone = {
      ...order,
      refundedMinor: 10_000,
      pending: [{ amountMinor: 10_000, ticketIds: [], items: [] }],
    };

    expect(() =>
      quoteRefund(halfGone, selection({ kind: 'AMOUNT', amountMinor: order.totalMinor - 19_999 })),
    ).toThrow(RefundSelectionInvalidError);
    expect(
      quoteRefund(halfGone, selection({ kind: 'AMOUNT', amountMinor: order.totalMinor - 20_000 }))
        .amountMinor,
    ).toBe(order.totalMinor - 20_000);
  });

  it('never quotes more than is left after an earlier amount', () => {
    const quote = quoteRefund(
      { ...order, refundedMinor: order.totalMinor - 100 },
      choose({ ticketIds: [FIRST] }),
    );

    expect(quote.amountMinor).toBe(100);
  });
});

describe('refundedStatus', () => {
  it('is partial while something is left', () => {
    expect(refundedStatus({ ...order, refundedMinor: 500 })).toBe('PARTIALLY_REFUNDED');
  });

  it('is refunded once all the money is back', () => {
    expect(refundedStatus({ ...order, refundedMinor: order.totalMinor })).toBe('REFUNDED');
  });

  it('is refunded once every item is, even with the fee kept', () => {
    expect(
      refundedStatus({
        ...order,
        refundedMinor: 24_000,
        items: order.items.map((item) => ({ ...item, refundedQuantity: item.quantity })),
        tickets: order.tickets.map((ticket) => ({ ...ticket, status: 'VOID' })),
      }),
    ).toBe('REFUNDED');
  });
});
