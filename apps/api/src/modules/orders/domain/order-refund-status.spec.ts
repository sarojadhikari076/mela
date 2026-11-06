import { describe, expect, it } from 'vitest';

import { refundedStatus, reversedStatus, type RefundedOrder } from './order-refund-status.js';

/** Two £100 passes with £10 off each and a £3.25 fee, and three £20 shirts with 65p fees. */
const order: RefundedOrder = {
  totalMinor: 18_000 + 650 + 6000 + 195,
  refundedMinor: 0,
  items: [
    { quantity: 2, refundedQuantity: 0 },
    { quantity: 3, refundedQuantity: 0 },
  ],
  tickets: [{ status: 'VALID' }, { status: 'VALID' }],
};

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

  it('stays partial while one ticket of several still works', () => {
    expect(
      refundedStatus({
        ...order,
        refundedMinor: 100,
        items: order.items.map((item) => ({ ...item, refundedQuantity: item.quantity })),
        tickets: [{ status: 'VOID' }, { status: 'VALID' }],
      }),
    ).toBe('PARTIALLY_REFUNDED');
  });
});

describe('reversedStatus', () => {
  it('goes back to paid when the last refund is reversed', () => {
    expect(reversedStatus(0)).toBe('PAID');
  });

  it('stays partly refunded while earlier money is still back', () => {
    expect(reversedStatus(500)).toBe('PARTIALLY_REFUNDED');
  });
});
