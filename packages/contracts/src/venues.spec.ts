import { describe, expect, it } from 'vitest';

import {
  bookingTermsInputSchema,
  hallInputSchema,
  keepsMoreCloserIn,
  peakPriceInputSchema,
  shiftInputSchema,
} from './venues.js';

const HALL = { name: 'Hall A', seatedCapacity: 300, floatingCapacity: 450, partIds: [], rents: [] };
const A = '019a0000-0000-7000-8000-000000000001';
const B = '019a0000-0000-7000-8000-000000000002';

describe('a shift', () => {
  it('may run past midnight, stored a day on, but not for more than a day', () => {
    expect(
      shiftInputSchema.safeParse({ name: 'Late', startMinute: 1_080, endMinute: 1_500 }).success,
    ).toBe(true);
    expect(
      shiftInputSchema.safeParse({ name: 'Day', startMinute: 600, endMinute: 2_100 }).success,
    ).toBe(false);
    expect(
      shiftInputSchema.safeParse({ name: 'Back', startMinute: 600, endMinute: 540 }).success,
    ).toBe(false);
  });
});

describe('a hall', () => {
  it('is single with no parts, and combined with two or more, never one', () => {
    expect(hallInputSchema.safeParse(HALL).success).toBe(true);
    expect(hallInputSchema.safeParse({ ...HALL, partIds: [A, B] }).success).toBe(true);
    expect(hallInputSchema.safeParse({ ...HALL, partIds: [A] }).success).toBe(false);
    expect(hallInputSchema.safeParse({ ...HALL, partIds: [A, A] }).success).toBe(false);
  });

  it('has one rent a shift', () => {
    const rent = { shiftId: A, amountMinor: 8_000_000 };

    expect(hallInputSchema.safeParse({ ...HALL, rents: [rent] }).success).toBe(true);
    expect(hallInputSchema.safeParse({ ...HALL, rents: [rent, rent] }).success).toBe(false);
  });
});

describe('a peak price', () => {
  const PEAK = { name: 'Peak', upliftBp: 2_500, minimumPlates: null };

  it('names months only when it is a rule by month', () => {
    expect(
      peakPriceInputSchema.safeParse({ ...PEAK, appliesTo: 'MONTHS', months: [8, 10] }).success,
    ).toBe(true);
    expect(
      peakPriceInputSchema.safeParse({ ...PEAK, appliesTo: 'MONTHS', months: [] }).success,
    ).toBe(false);
    expect(
      peakPriceInputSchema.safeParse({ ...PEAK, appliesTo: 'SAAIT_DATES', months: [] }).success,
    ).toBe(true);
    expect(
      peakPriceInputSchema.safeParse({ ...PEAK, appliesTo: 'SAAIT_DATES', months: [8] }).success,
    ).toBe(false);
    expect(
      peakPriceInputSchema.safeParse({ ...PEAK, appliesTo: 'MONTHS', months: [13] }).success,
    ).toBe(false);
  });
});

describe('booking terms', () => {
  const TERMS = { advanceBp: 3_000, balanceDueDays: 7, holdDays: 3, guaranteeDays: 3, notes: '' };

  it('keep more of a cancellation the closer it is to the date', () => {
    expect(
      keepsMoreCloserIn([
        { daysBefore: 60, keepBp: 1_000 },
        { daysBefore: 7, keepBp: 5_000 },
      ]),
    ).toBe(true);
    expect(
      keepsMoreCloserIn([
        { daysBefore: 7, keepBp: 5_000 },
        { daysBefore: 60, keepBp: 1_000 },
      ]),
    ).toBe(true);
    expect(
      keepsMoreCloserIn([
        { daysBefore: 60, keepBp: 5_000 },
        { daysBefore: 7, keepBp: 1_000 },
      ]),
    ).toBe(false);
    expect(keepsMoreCloserIn([])).toBe(true);
  });

  it('refuse two rules for the same number of days', () => {
    const cancellation = [
      { daysBefore: 7, keepBp: 1_000 },
      { daysBefore: 7, keepBp: 2_000 },
    ];

    expect(bookingTermsInputSchema.safeParse({ ...TERMS, cancellation }).success).toBe(false);
  });
});
