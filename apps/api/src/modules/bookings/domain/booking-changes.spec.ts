import { describe, expect, it } from 'vitest';

import { cancellationSettlement, daysLeft, mayChangeGuarantee } from './booking-changes.js';

/** Utsav's seeded terms: 10% kept from 60 days out, 25% from 30, 50% from 7. */
const TIERS = [
  { daysBefore: 60, keepBp: 1_000 },
  { daysBefore: 30, keepBp: 2_500 },
  { daysBefore: 7, keepBp: 5_000 },
];
const TOTAL = 1_000_000;

describe('daysLeft', () => {
  it('counts whole days to the function, in calendar days, and goes negative after it', () => {
    expect(daysLeft('2026-11-25', '2026-12-05')).toBe(10);
    expect(daysLeft('2026-12-05', '2026-12-05')).toBe(0);
    expect(daysLeft('2026-12-06', '2026-12-05')).toBe(-1);
    // Across a month and a year end, with no clock change to move it.
    expect(daysLeft('2026-12-30', '2027-01-02')).toBe(3);
  });
});

describe('cancellationSettlement', () => {
  it('keeps the share of the furthest tier the cancellation is at or beyond', () => {
    expect(
      cancellationSettlement({ tiers: TIERS, totalMinor: TOTAL, paidMinor: 300_000, daysLeft: 100 })
        .keepBp,
    ).toBe(1_000);
    expect(
      cancellationSettlement({ tiers: TIERS, totalMinor: TOTAL, paidMinor: 300_000, daysLeft: 60 })
        .keepBp,
    ).toBe(1_000);
    expect(
      cancellationSettlement({ tiers: TIERS, totalMinor: TOTAL, paidMinor: 300_000, daysLeft: 45 })
        .keepBp,
    ).toBe(2_500);
    expect(
      cancellationSettlement({ tiers: TIERS, totalMinor: TOTAL, paidMinor: 300_000, daysLeft: 7 })
        .keepBp,
    ).toBe(5_000);
  });

  it('keeps the nearest tier’s share closer in than any tier, and on the day', () => {
    expect(
      cancellationSettlement({ tiers: TIERS, totalMinor: TOTAL, paidMinor: 300_000, daysLeft: 3 })
        .keepBp,
    ).toBe(5_000);
    expect(
      cancellationSettlement({ tiers: TIERS, totalMinor: TOTAL, paidMinor: 300_000, daysLeft: 0 })
        .keepBp,
    ).toBe(5_000);
  });

  it('refunds what was paid beyond the share kept, and never keeps more than was paid', () => {
    expect(
      cancellationSettlement({ tiers: TIERS, totalMinor: TOTAL, paidMinor: 300_000, daysLeft: 45 }),
    ).toEqual({
      keepBp: 2_500,
      keepMinor: 250_000,
      keptMinor: 250_000,
      refundMinor: 50_000,
      unpaidMinor: 0,
    });
    // Only Rs 1,000 of a 50% share was paid: the venue keeps what it has, and the rest is unpaid.
    expect(
      cancellationSettlement({ tiers: TIERS, totalMinor: TOTAL, paidMinor: 100_000, daysLeft: 3 }),
    ).toEqual({
      keepBp: 5_000,
      keepMinor: 500_000,
      keptMinor: 100_000,
      refundMinor: 0,
      unpaidMinor: 400_000,
    });
  });

  it('refunds everything paid when the terms keep nothing', () => {
    expect(
      cancellationSettlement({ tiers: [], totalMinor: TOTAL, paidMinor: 300_000, daysLeft: 3 }),
    ).toMatchObject({
      keepBp: 0,
      keptMinor: 0,
      refundMinor: 300_000,
    });
  });

  it('rounds the share kept up to the paisa, as the advance is', () => {
    expect(
      cancellationSettlement({
        tiers: [{ daysBefore: 0, keepBp: 3_333 }],
        totalMinor: 1_001,
        paidMinor: 1_001,
        daysLeft: 5,
      }).keepMinor,
    ).toBe(334);
  });
});

describe('mayChangeGuarantee', () => {
  it('lets the plates change until the terms’ guarantee days before the function', () => {
    expect(mayChangeGuarantee({ daysLeft: 10, guaranteeDays: 3 })).toBe(true);
    expect(mayChangeGuarantee({ daysLeft: 3, guaranteeDays: 3 })).toBe(true);
    expect(mayChangeGuarantee({ daysLeft: 2, guaranteeDays: 3 })).toBe(false);
    expect(mayChangeGuarantee({ daysLeft: -1, guaranteeDays: 0 })).toBe(false);
  });
});
