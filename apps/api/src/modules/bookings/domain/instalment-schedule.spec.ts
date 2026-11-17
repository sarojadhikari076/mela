import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import {
  InstalmentScheduleError,
  instalmentSchedule,
  type ScheduleRequest,
} from './instalment-schedule.js';

/**
 * Decision 722: a booking's payment schedule, from its all-in total and the venue's terms. The
 * advance on the day it is booked, any instalments the family agrees in between, the balance the
 * terms' days before the function, each shared by the family's payers. Every amount is paisa, and
 * they add up to the total exactly.
 */
const rupees = (amount: number) => amount * 100;

const request = (overrides: Partial<ScheduleRequest> = {}): ScheduleRequest => ({
  totalMinor: rupees(1_250_000),
  advanceBp: 2_500,
  balanceDueDays: 7,
  bookedOn: '2026-09-01',
  functionOn: '2026-12-11',
  between: [],
  payers: [{ name: 'Ram Bahadur Thapa', shareBp: 10_000 }],
  ...overrides,
});

describe('instalmentSchedule', () => {
  it('asks for the advance today and the balance the terms’ days before the function', () => {
    expect(instalmentSchedule(request())).toEqual([
      {
        stage: 'ADVANCE',
        sequence: 1,
        dueOn: '2026-09-01',
        payer: 'Ram Bahadur Thapa',
        amountMinor: rupees(312_500),
      },
      {
        stage: 'BALANCE',
        sequence: 2,
        dueOn: '2026-12-04',
        payer: 'Ram Bahadur Thapa',
        amountMinor: rupees(937_500),
      },
    ]);
  });

  it('puts the instalments agreed in between in date order', () => {
    const schedule = instalmentSchedule(
      request({
        between: [
          { dueOn: '2026-11-15', shareBp: 2_500 },
          { dueOn: '2026-10-15', shareBp: 2_500 },
        ],
      }),
    );

    expect(schedule.map(({ stage, dueOn, amountMinor }) => [stage, dueOn, amountMinor])).toEqual([
      ['ADVANCE', '2026-09-01', rupees(312_500)],
      ['INSTALMENT', '2026-10-15', rupees(312_500)],
      ['INSTALMENT', '2026-11-15', rupees(312_500)],
      ['BALANCE', '2026-12-04', rupees(312_500)],
    ]);
  });

  it('shares each one between the family’s payers, to the rupee', () => {
    const schedule = instalmentSchedule(
      request({
        totalMinor: rupees(100_000),
        advanceBp: 3_000,
        payers: [
          { name: 'Bride’s father', shareBp: 6_667 },
          { name: 'Bride’s uncle', shareBp: 3_333 },
        ],
      }),
    );

    expect(schedule.map(({ stage, payer, amountMinor }) => [stage, payer, amountMinor])).toEqual([
      ['ADVANCE', 'Bride’s father', rupees(20_001)],
      ['ADVANCE', 'Bride’s uncle', rupees(9_999)],
      ['BALANCE', 'Bride’s father', rupees(46_669)],
      ['BALANCE', 'Bride’s uncle', rupees(23_331)],
    ]);
  });

  it('rounds the advance to a whole rupee, and leaves odd paisa on the balance', () => {
    const schedule = instalmentSchedule(
      request({ totalMinor: rupees(333_333) + 33, advanceBp: 1_000 }),
    );

    expect(schedule.map(({ amountMinor }) => amountMinor)).toEqual([
      rupees(33_333),
      rupees(300_000) + 33,
    ]);
  });

  it('asks for the balance today when the function is nearer than the terms’ days', () => {
    expect(
      instalmentSchedule(request({ bookedOn: '2026-12-08' })).map(({ dueOn }) => dueOn),
    ).toEqual(['2026-12-08', '2026-12-08']);
  });

  it('has no balance when the advance is the whole price', () => {
    expect(instalmentSchedule(request({ advanceBp: 10_000 }))).toMatchObject([
      { stage: 'ADVANCE', amountMinor: rupees(1_250_000) },
    ]);
  });

  it('refuses shares that don’t make the whole, and instalments outside the booking', () => {
    for (const wrong of [
      request({ payers: [] }),
      request({ payers: [{ name: 'A', shareBp: 6_000 }] }),
      request({
        payers: [
          { name: 'A', shareBp: 0 },
          { name: 'B', shareBp: 10_000 },
        ],
      }),
      request({ between: [{ dueOn: '2026-10-01', shareBp: 8_000 }] }),
      request({ between: [{ dueOn: '2026-08-31', shareBp: 1_000 }] }),
      request({ between: [{ dueOn: '2026-12-05', shareBp: 1_000 }] }),
      request({ between: [{ dueOn: '2026-10-01', shareBp: 0 }] }),
      request({ totalMinor: -1 }),
      request({ functionOn: '2026-08-30' }),
    ]) {
      expect(() => instalmentSchedule(wrong)).toThrow(InstalmentScheduleError);
    }
  });
});

describe('instalmentSchedule, after a quote is accepted', () => {
  it('asks for exactly the advance an accepted quote fixed, rounded up, not the share', () => {
    const schedule = instalmentSchedule(
      request({ totalMinor: rupees(333_333) + 33, advanceBp: 1_000, advanceMinor: 3_333_334 }),
    );

    expect(schedule.map(({ amountMinor }) => amountMinor)).toEqual([3_333_334, 29_999_999]);
    expect(() => instalmentSchedule(request({ advanceMinor: rupees(2_000_000) }))).toThrow(
      InstalmentScheduleError,
    );
  });
});

describe('instalmentSchedule, for any total, terms and payers', () => {
  const shares = fc
    .array(fc.integer({ min: 1, max: 100 }), { minLength: 1, maxLength: 4 })
    .map((weights) => {
      const sum = weights.reduce((total, weight) => total + weight, 0);
      const bp = weights.map((weight) => Math.floor((weight * 10_000) / sum));

      bp[0] = (bp[0] ?? 0) + 10_000 - bp.reduce((total, share) => total + share, 0);

      return bp
        .filter((share) => share > 0)
        .map((shareBp, index) => ({
          name: `Payer ${String(index + 1)}`,
          shareBp,
        }));
    });
  const requests = fc.record({
    totalMinor: fc.integer({ min: 0, max: rupees(50_000_000) }),
    advanceBp: fc.integer({ min: 0, max: 10_000 }),
    balanceDueDays: fc.integer({ min: 0, max: 60 }),
    bookedOn: fc.constant('2026-09-01'),
    functionOn: fc.constant('2026-12-11'),
    between: fc.constant<ScheduleRequest['between']>([]),
    payers: shares,
  });

  it('adds up to the total exactly, with nothing negative, in order and in date order', () => {
    fc.assert(
      fc.property(requests, (asked) => {
        const schedule = instalmentSchedule(asked);
        const sum = schedule.reduce((total, { amountMinor }) => total + amountMinor, 0);

        expect(sum).toBe(asked.totalMinor);
        expect(schedule.every(({ amountMinor }) => Number.isInteger(amountMinor))).toBe(true);
        expect(schedule.every(({ amountMinor }) => amountMinor > 0)).toBe(true);
        expect(schedule.map(({ sequence }) => sequence)).toEqual(
          schedule.map(({ sequence }) => sequence).toSorted((a, b) => a - b),
        );
        expect(schedule.map(({ dueOn }) => dueOn)).toEqual(
          schedule.map(({ dueOn }) => dueOn).toSorted(),
        );
      }),
    );
  });
});
