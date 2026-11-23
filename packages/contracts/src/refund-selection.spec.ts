import { describe, expect, it } from 'vitest';

import { refundSelection } from './refund-selection.js';

const base = {
  amountMinor: null,
  ticketIds: [],
  addOns: {},
  includeFees: false,
  returnToSale: true,
  refundableMinor: 5_000,
} as const;
const ITEM = '0193f0d2-0000-7000-8000-0000000000b1';

describe('a refund form’s choices (decision 1063)', () => {
  it('ask for an amount only between nothing and what is left to refund', () => {
    expect(refundSelection({ ...base, kind: 'AMOUNT', amountMinor: 2_500 })).toMatchObject({
      kind: 'AMOUNT',
      amountMinor: 2_500,
    });
    expect(refundSelection({ ...base, kind: 'AMOUNT', amountMinor: 5_001 })).toBeNull();
    expect(refundSelection({ ...base, kind: 'AMOUNT', amountMinor: 0 })).toBeNull();
    expect(refundSelection({ ...base, kind: 'AMOUNT', amountMinor: null })).toBeNull();
  });

  it('take add-ons back with tickets, and nothing for a count that isn’t one', () => {
    expect(
      refundSelection({ ...base, kind: 'ITEMS', addOns: { [ITEM]: '2', other: 'x', zero: 0 } }),
    ).toEqual({
      kind: 'ITEMS',
      ticketIds: [],
      items: [{ orderItemId: ITEM, quantity: 2 }],
      includeFees: false,
      returnToSale: true,
    });
    expect(refundSelection({ ...base, kind: 'ITEMS' })).toBeNull();
  });

  it('refund everything left, with the fees if asked', () => {
    expect(refundSelection({ ...base, kind: 'FULL', includeFees: true })).toEqual({
      kind: 'FULL',
      ticketIds: [],
      items: [],
      includeFees: true,
      returnToSale: true,
    });
  });
});
