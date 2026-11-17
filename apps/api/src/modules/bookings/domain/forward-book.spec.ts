import { describe, expect, it } from 'vitest';

import { monthAfter, saaitTally } from './forward-book.js';
import type { Occupant } from './slots.js';

/**
 * Decision 679: a saait month's slots, as the forward book counts them. Utsav's halls, Shubha and
 * Mangal and the Grand Hall over both, and two shifts, on three saait days.
 */
const SHUBHA = { id: 'shubha', partIds: [] };
const MANGAL = { id: 'mangal', partIds: [] };
const GRAND = { id: 'grand', partIds: ['shubha', 'mangal'] };
const HALLS = [SHUBHA, MANGAL, GRAND];
const MORNING = { id: 'morning', startMinute: 600, endMinute: 900 };
const EVENING = { id: 'evening', startMinute: 1020, endMinute: 1320 };
const SHIFTS = [MORNING, EVENING];

const PAST_DAY = '2026-11-25';
const TODAY = '2026-11-26';
const COMING_DAY = '2026-12-02';
const DAYS = [PAST_DAY, TODAY, COMING_DAY];
const NOW = new Date('2026-11-26T06:00:00Z');

function occupant(change: Partial<Occupant>): Occupant {
  return {
    bookingId: 'b',
    status: 'CONFIRMED',
    familyName: 'Shrestha',
    hallId: 'grand',
    shiftId: 'evening',
    date: COMING_DAY,
    heldUntil: null,
    ...change,
  };
}

const tally = (occupants: Occupant[]) =>
  saaitTally({ days: DAYS, halls: HALLS, shifts: SHIFTS, occupants, now: NOW, today: TODAY });

describe('saaitTally', () => {
  it('counts every hall and shift on every saait day once, free or passed', () => {
    const { total } = tally([]);

    // Three halls by two shifts on three days: 18 slots, the past day's six passed.
    expect(total).toEqual({ sold: 0, held: 0, taken: 0, free: 12, passed: 6 });
  });

  it('counts a combined hall’s booking as sold, and its parts as taken by it', () => {
    const { total, slots } = tally([occupant({})]);

    expect(total).toEqual({ sold: 1, held: 0, taken: 2, free: 9, passed: 6 });
    expect(slots.find((slot) => slot.hallId === 'grand' && slot.shiftId === 'evening')).toEqual({
      hallId: 'grand',
      shiftId: 'evening',
      sold: 1,
      held: 0,
      taken: 0,
      free: 1,
      passed: 1,
    });
  });

  it('counts a hold apart from a sale, and a lapsed hold as free', () => {
    const held = occupant({
      status: 'HELD',
      hallId: 'shubha',
      shiftId: 'morning',
      heldUntil: new Date('2026-11-28T00:00:00Z'),
    });
    const lapsed = { ...held, hallId: 'mangal', heldUntil: new Date('2026-11-26T00:00:00Z') };
    const { total } = tally([held, lapsed]);

    // Shubha's morning is held, so the Grand Hall's morning that stands on it is taken.
    expect(total).toEqual({ sold: 0, held: 1, taken: 1, free: 10, passed: 6 });
  });

  it('counts a sale on a day already gone as sold, not passed', () => {
    const { total } = tally([occupant({ status: 'COMPLETED', date: PAST_DAY, hallId: 'shubha' })]);

    expect(total).toEqual({ sold: 1, held: 0, taken: 1, free: 12, passed: 4 });
  });

  it('has nothing to count in a month with no saait days', () => {
    const { total, slots } = saaitTally({
      days: [],
      halls: HALLS,
      shifts: SHIFTS,
      occupants: [],
      now: NOW,
      today: TODAY,
    });

    expect(total).toEqual({ sold: 0, held: 0, taken: 0, free: 0, passed: 0 });
    expect(slots).toHaveLength(6);
  });
});

describe('monthAfter', () => {
  it('is the next BS month, Baisakh after Chaitra in the next year', () => {
    expect(monthAfter({ year: 2083, month: 8 })).toEqual({ year: 2083, month: 9 });
    expect(monthAfter({ year: 2083, month: 12 })).toEqual({ year: 2084, month: 1 });
  });
});
