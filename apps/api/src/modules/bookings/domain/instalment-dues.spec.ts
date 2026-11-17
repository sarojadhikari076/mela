import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import {
  dueBy,
  instalmentDues,
  type PaidAmount,
  type ScheduledInstalment,
} from './instalment-dues.js';

/**
 * Decision 724: what a booking still owes, instalment by instalment, from the money a cashier has
 * seen arrive. A payment goes to its own payer's instalments first, oldest first, and anything over
 * to the family's others, so the venue sees who still owes what. The advance is covered once
 * what was paid reaches it, whoever paid.
 */
const rupees = (amount: number) => amount * 100;

const schedule: ScheduledInstalment[] = [
  {
    id: 'a1',
    stage: 'ADVANCE',
    sequence: 1,
    dueOn: '2026-09-01',
    payer: 'Father',
    amountMinor: rupees(20_000),
  },
  {
    id: 'a2',
    stage: 'ADVANCE',
    sequence: 1,
    dueOn: '2026-09-01',
    payer: 'Uncle',
    amountMinor: rupees(10_000),
  },
  {
    id: 'b1',
    stage: 'BALANCE',
    sequence: 2,
    dueOn: '2026-12-04',
    payer: 'Father',
    amountMinor: rupees(46_669),
  },
  {
    id: 'b2',
    stage: 'BALANCE',
    sequence: 2,
    dueOn: '2026-12-04',
    payer: 'Uncle',
    amountMinor: rupees(23_331),
  },
];

const paid = (amount: number, payer: string | null = 'Father'): PaidAmount => ({
  amountMinor: rupees(amount),
  payer,
});

describe('instalmentDues', () => {
  it('owes everything, and nothing is overdue yet, before any money is seen', () => {
    const dues = instalmentDues(schedule, [], '2026-09-01');

    expect(dues).toMatchObject({
      totalMinor: rupees(100_000),
      paidMinor: 0,
      dueMinor: rupees(100_000),
      overdueMinor: 0,
      overpaidMinor: 0,
      advanceCovered: false,
      next: { dueOn: '2026-09-01', dueMinor: rupees(30_000) },
    });
  });

  it('puts a payment against its payer’s instalments first, and the rest against the others', () => {
    const dues = instalmentDues(schedule, [paid(25_000)], '2026-09-02');

    expect(
      dues.instalments.map(({ id, paidMinor, dueMinor, overdue }) => [
        id,
        paidMinor,
        dueMinor,
        overdue,
      ]),
    ).toEqual([
      ['a1', rupees(20_000), 0, false],
      ['a2', 0, rupees(10_000), true],
      ['b1', rupees(5_000), rupees(41_669), false],
      ['b2', 0, rupees(23_331), false],
    ]);
    expect(dues.overdueMinor).toBe(rupees(10_000));
    expect(dues.advanceCovered).toBe(false);
  });

  it('covers the advance once enough is paid, whoever paid it', () => {
    expect(instalmentDues(schedule, [paid(30_000)], '2026-09-01').advanceCovered).toBe(true);
    expect(
      instalmentDues(schedule, [paid(15_000), paid(15_000, 'Someone else')], '2026-09-01')
        .advanceCovered,
    ).toBe(true);
  });

  it('owes nothing once everything is paid, and keeps what was paid over', () => {
    const dues = instalmentDues(
      schedule,
      [paid(60_000), paid(40_000, 'Uncle'), paid(500, null)],
      '2026-12-20',
    );

    expect(dues).toMatchObject({
      dueMinor: 0,
      overdueMinor: 0,
      overpaidMinor: rupees(500),
      next: null,
    });
  });

  it('adds up what falls due by a day, for the week ahead', () => {
    const dues = instalmentDues(schedule, [paid(25_000)], '2026-11-30');

    expect(dueBy(dues, '2026-12-03')).toBe(rupees(10_000));
    expect(dueBy(dues, '2026-12-06')).toBe(rupees(10_000 + 41_669 + 23_331));
  });

  it('never owes less than nothing, and what is paid and owed make the total', () => {
    fc.assert(
      fc.property(
        fc.array(
          fc.record({
            amountMinor: fc.integer({ min: 1, max: rupees(80_000) }),
            payer: fc.constantFrom('Father', 'Uncle', null),
          }),
          { maxLength: 6 },
        ),
        (payments) => {
          const dues = instalmentDues(schedule, payments, '2026-10-01');
          const paidIn = payments.reduce((total, { amountMinor }) => total + amountMinor, 0);

          expect(dues.instalments.every(({ dueMinor }) => dueMinor >= 0)).toBe(true);
          expect(dues.paidMinor - dues.overpaidMinor + dues.dueMinor).toBe(dues.totalMinor);
          expect(dues.paidMinor).toBe(paidIn);
        },
      ),
    );
  });
});
