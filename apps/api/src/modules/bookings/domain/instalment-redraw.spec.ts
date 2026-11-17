import { describe, expect, it } from 'vitest';

import type { ScheduledInstalment } from './instalment-dues.js';
import { redrawnSchedule } from './instalment-redraw.js';
import { instalmentSchedule } from './instalment-schedule.js';

/**
 * Decision 728: when the family agrees a change, a new total or a new date, the payment schedule is
 * drawn again from the booking's agreement: the same payers in the same shares, the advance still
 * due the day it was first asked, the balance the terms' days before the new function day.
 */
const rupees = (amount: number) => amount * 100;

const scheduled = (rows: ReturnType<typeof instalmentSchedule>): ScheduledInstalment[] =>
  rows.map((row, index) => ({ ...row, id: `i${String(index)}` }));

const before = scheduled(
  instalmentSchedule({
    totalMinor: rupees(1_000_000),
    advanceBp: 3_000,
    advanceMinor: rupees(300_000),
    balanceDueDays: 7,
    bookedOn: '2026-09-01',
    functionOn: '2026-12-11',
    between: [{ dueOn: '2026-11-01', shareBp: 2_000 }],
    payers: [
      { name: 'Hari', shareBp: 6_000 },
      { name: 'Gopal', shareBp: 4_000 },
    ],
  }),
);

describe('redrawnSchedule', () => {
  it('draws a new total in the same shares, the advance still due the day it was asked', () => {
    const after = redrawnSchedule(before, {
      totalMinor: rupees(1_200_000),
      advanceMinor: rupees(360_000),
      balanceDueDays: 7,
      functionOn: '2026-12-11',
    });

    expect(
      after?.map(({ stage, dueOn, payer, amountMinor }) => [stage, dueOn, payer, amountMinor]),
    ).toEqual([
      ['ADVANCE', '2026-09-01', 'Hari', rupees(216_000)],
      ['ADVANCE', '2026-09-01', 'Gopal', rupees(144_000)],
      ['INSTALMENT', '2026-11-01', 'Hari', rupees(144_000)],
      ['INSTALMENT', '2026-11-01', 'Gopal', rupees(96_000)],
      ['BALANCE', '2026-12-04', 'Hari', rupees(360_000)],
      ['BALANCE', '2026-12-04', 'Gopal', rupees(240_000)],
    ]);
  });

  it('moves the balance with the function, and folds an instalment now after it into it', () => {
    const after = redrawnSchedule(before, {
      totalMinor: rupees(1_000_000),
      advanceMinor: rupees(300_000),
      balanceDueDays: 7,
      functionOn: '2026-11-05',
    });
    const days = after?.map(({ stage, dueOn }) => `${stage} ${dueOn}`);

    expect(new Set(days)).toEqual(new Set(['ADVANCE 2026-09-01', 'BALANCE 2026-10-29']));
    expect(after?.reduce((total, { amountMinor }) => total + amountMinor, 0)).toBe(
      rupees(1_000_000),
    );
  });

  it('asks the advance on the function day itself when the function moves before it', () => {
    const after = redrawnSchedule(before, {
      totalMinor: rupees(1_000_000),
      advanceMinor: rupees(300_000),
      balanceDueDays: 7,
      functionOn: '2026-08-20',
    });

    expect(new Set(after?.map(({ dueOn }) => dueOn))).toEqual(new Set(['2026-08-20']));
  });

  it('leaves a booking with no schedule without one', () => {
    expect(
      redrawnSchedule([], {
        totalMinor: rupees(1_000_000),
        advanceMinor: rupees(300_000),
        balanceDueDays: 7,
        functionOn: '2026-12-11',
      }),
    ).toBeNull();
  });
});
