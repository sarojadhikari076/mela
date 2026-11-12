import { describe, expect, it } from 'vitest';

import { createRefundSchema, refundSelectionSchema } from './orders.js';

const ticketId = crypto.randomUUID();
const orderItemId = crypto.randomUUID();
const request = { clientKey: crypto.randomUUID(), reason: 'REQUESTED_BY_CUSTOMER' } as const;

describe('a refund selection', () => {
  it('takes a full refund that names nothing, with the usual defaults', () => {
    expect(refundSelectionSchema.parse({ kind: 'FULL' })).toEqual({
      kind: 'FULL',
      ticketIds: [],
      items: [],
      includeFees: false,
      returnToSale: false,
    });
  });

  it('refuses a full refund with an amount, which says two things', () => {
    expect(refundSelectionSchema.safeParse({ kind: 'FULL', amountMinor: 500 }).success).toBe(false);
  });

  it('refuses a full refund that also names tickets', () => {
    expect(refundSelectionSchema.safeParse({ kind: 'FULL', ticketIds: [ticketId] }).success).toBe(
      false,
    );
  });

  it('takes tickets, add-ons, or both', () => {
    expect(refundSelectionSchema.safeParse({ kind: 'ITEMS', ticketIds: [ticketId] }).success).toBe(
      true,
    );
    expect(
      refundSelectionSchema.safeParse({ kind: 'ITEMS', items: [{ orderItemId, quantity: 1 }] })
        .success,
    ).toBe(true);
  });

  it('refuses an items refund that names nothing', () => {
    expect(refundSelectionSchema.safeParse({ kind: 'ITEMS' }).success).toBe(false);
    expect(
      refundSelectionSchema.safeParse({ kind: 'ITEMS', ticketIds: [], items: [] }).success,
    ).toBe(false);
  });

  it('refuses a ticket or add-on named twice', () => {
    expect(
      refundSelectionSchema.safeParse({ kind: 'ITEMS', ticketIds: [ticketId, ticketId] }).success,
    ).toBe(false);
  });

  it('takes an amount, and only an amount, for money alone', () => {
    expect(refundSelectionSchema.parse({ kind: 'AMOUNT', amountMinor: 500 })).toMatchObject({
      amountMinor: 500,
    });
    expect(refundSelectionSchema.safeParse({ kind: 'AMOUNT' }).success).toBe(false);
    expect(refundSelectionSchema.safeParse({ kind: 'AMOUNT', amountMinor: 0 }).success).toBe(false);
    expect(refundSelectionSchema.safeParse({ kind: 'AMOUNT', amountMinor: 5.5 }).success).toBe(
      false,
    );
    expect(
      refundSelectionSchema.safeParse({ kind: 'AMOUNT', amountMinor: 500, ticketIds: [ticketId] })
        .success,
    ).toBe(false);
    expect(
      refundSelectionSchema.safeParse({ kind: 'AMOUNT', amountMinor: 500, returnToSale: true })
        .success,
    ).toBe(false);
  });

  it('refuses a kind it does not know', () => {
    expect(refundSelectionSchema.safeParse({ kind: 'SOME' }).success).toBe(false);
  });
});

describe('a refund request', () => {
  it('carries the same rules, with its key and reason', () => {
    expect(createRefundSchema.safeParse({ ...request, kind: 'FULL' }).success).toBe(true);
    expect(
      createRefundSchema.safeParse({ ...request, kind: 'FULL', amountMinor: 500 }).success,
    ).toBe(false);
    expect(createRefundSchema.safeParse({ ...request, kind: 'ITEMS' }).success).toBe(false);
    expect(
      createRefundSchema.safeParse({ ...request, kind: 'AMOUNT', amountMinor: 500 }).success,
    ).toBe(true);
  });

  it('needs its key and a reason', () => {
    expect(createRefundSchema.safeParse({ kind: 'FULL' }).success).toBe(false);
  });

  it('keeps the shape the event-cancellation run sends', () => {
    const run = {
      ...request,
      reason: 'EVENT_CANCELLED',
      kind: 'FULL',
      includeFees: true,
      returnToSale: false,
      overrideScanned: true,
      ticketIds: [],
      items: [],
    };

    expect(createRefundSchema.safeParse(run).success).toBe(true);
  });
});
