import { describe, expect, it } from 'vitest';

import {
  entriesForPaidOrder,
  entryForAdjustment,
  entryForCancelledOrder,
  isCollectedByMela,
  type OrderForLedger,
} from './ledger-entries.js';

const ORG = '00000000-0000-4000-8000-0000000000aa';
const ORDER = '00000000-0000-4000-8000-0000000000bb';
const STAFF = '00000000-0000-4000-8000-0000000000cc';
const PAID = new Date('2027-03-01T10:00:00Z');

/** Rs 1,500 with Nepal's 5% passed on: the buyer pays Rs 1,575 and Mela keeps Rs 75. */
const esewaOrder: OrderForLedger = {
  id: ORDER,
  organizationId: ORG,
  kind: 'SALE',
  currency: 'NPR',
  totalMinor: 157_500,
  platformFeeMinor: 7500,
  paymentProvider: 'ESEWA',
  paymentAccountId: null,
  paidAt: PAID,
};

describe('which orders pass through Mela', () => {
  it('is an order a provider took for Mela, with no account of the organiser named', () => {
    expect(isCollectedByMela(esewaOrder)).toBe(true);
    expect(isCollectedByMela({ ...esewaOrder, paymentProvider: 'KHALTI' })).toBe(true);
  });

  it("is not a Stripe order, whose money lands in the organiser's own account", () => {
    expect(
      isCollectedByMela({ ...esewaOrder, paymentProvider: 'STRIPE', paymentAccountId: 'acct_1' }),
    ).toBe(false);
  });

  it('is not a free order, which nobody took', () => {
    expect(isCollectedByMela({ ...esewaOrder, paymentProvider: null, totalMinor: 0 })).toBe(false);
  });
});

describe('a paid order', () => {
  it("credits a collected order's proceeds: the total less everything Mela keeps", () => {
    expect(entriesForPaidOrder(esewaOrder)).toEqual([
      {
        organizationId: ORG,
        currency: 'NPR',
        kind: 'SALE_PROCEEDS',
        amountMinor: 150_000n,
        orderId: ORDER,
        sourceKey: `SALE_PROCEEDS:${ORDER}`,
        memo: '',
        actorId: null,
        occurredAt: PAID,
      },
    ]);
  });

  it('writes nothing for a Stripe order or a guest', () => {
    expect(
      entriesForPaidOrder({ ...esewaOrder, paymentProvider: 'STRIPE', paymentAccountId: 'acct_1' }),
    ).toEqual([]);
    expect(
      entriesForPaidOrder({ ...esewaOrder, kind: 'GUEST', paymentProvider: null, totalMinor: 0 }),
    ).toEqual([]);
  });

  it('writes nothing when Mela kept the whole of it', () => {
    expect(entriesForPaidOrder({ ...esewaOrder, totalMinor: 7500 })).toEqual([]);
  });

  it("debits a box office sale with Mela's fee, which the organiser was paid at the door", () => {
    const door = { ...esewaOrder, kind: 'BOX_OFFICE' as const, paymentProvider: null };

    expect(entriesForPaidOrder(door)).toEqual([
      expect.objectContaining({
        kind: 'BOX_OFFICE_FEE',
        amountMinor: -7500n,
        sourceKey: `BOX_OFFICE_FEE:${ORDER}`,
      }),
    ]);
  });

  it('writes nothing for a box office sale that carried no fee', () => {
    const door = { ...esewaOrder, kind: 'BOX_OFFICE' as const, platformFeeMinor: 0 };

    expect(entriesForPaidOrder(door)).toEqual([]);
  });
});

describe('a cancelled order', () => {
  const cancelledAt = new Date('2027-03-02T09:00:00Z');

  it("gives a box office sale's fee back, since its money went back by hand", () => {
    const door = { ...esewaOrder, kind: 'BOX_OFFICE' as const, paymentProvider: null };

    expect(entryForCancelledOrder(door, cancelledAt)).toEqual(
      expect.objectContaining({
        kind: 'BOX_OFFICE_FEE_REVERSED',
        amountMinor: 7500n,
        sourceKey: `BOX_OFFICE_FEE_REVERSED:${ORDER}`,
        occurredAt: cancelledAt,
      }),
    );
  });

  it('changes nothing for a sale, whose money cancelling leaves where it is', () => {
    expect(entryForCancelledOrder(esewaOrder, cancelledAt)).toBeNull();
  });
});

describe('an adjustment', () => {
  it("names who made it and why, and is unique to the adjustment's own id", () => {
    const entry = entryForAdjustment({
      id: '00000000-0000-4000-8000-0000000000dd',
      organizationId: ORG,
      currency: 'NPR',
      amountMinor: -2500n,
      memo: 'Bank charge on a returned transfer',
      actorId: STAFF,
      occurredAt: PAID,
    });

    expect(entry).toMatchObject({
      kind: 'ADJUSTMENT',
      amountMinor: -2500n,
      orderId: null,
      sourceKey: 'ADJUSTMENT:00000000-0000-4000-8000-0000000000dd',
      actorId: STAFF,
    });
  });

  it('refuses no amount or no reason, which the database would refuse too', () => {
    const base = {
      id: '00000000-0000-4000-8000-0000000000dd',
      organizationId: ORG,
      currency: 'NPR',
      actorId: STAFF,
      occurredAt: PAID,
    };

    expect(() => entryForAdjustment({ ...base, amountMinor: 0n, memo: 'Why' })).toThrow(RangeError);
    expect(() => entryForAdjustment({ ...base, amountMinor: 1n, memo: '  ' })).toThrow(RangeError);
  });
});
