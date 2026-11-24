import { describe, expect, it } from 'vitest';

import { daysIn, isoOf, monthOf, step, weeksOf } from './calendar-days';

describe("the calendar's days (decision 1080)", () => {
  it('steps months across a year’s end both ways', () => {
    expect(step({ year: 2026, month: 12 }, 1)).toEqual({ year: 2027, month: 1 });
    expect(step({ year: 2027, month: 1 }, -1)).toEqual({ year: 2026, month: 12 });
  });

  it('knows a leap February', () => {
    expect(daysIn({ year: 2028, month: 2 })).toBe(29);
    expect(daysIn({ year: 2027, month: 2 })).toBe(28);
  });

  it('lays December 2026 out Monday first, the 1st a Tuesday, in whole weeks', () => {
    const weeks = weeksOf(monthOf('2026-12-12'), 1);

    expect(weeks[0]).toEqual([
      null,
      isoOf(2026, 12, 1),
      '2026-12-02',
      '2026-12-03',
      '2026-12-04',
      '2026-12-05',
      '2026-12-06',
    ]);
    expect(weeks.every((week) => week.length === 7)).toBe(true);
    expect(weeks.flat().filter((day) => day !== null)).toHaveLength(31);
  });

  it('starts the same month on Sunday for Nepal, so the 1st sits third', () => {
    expect(weeksOf({ year: 2026, month: 12 }, 0)[0]?.indexOf('2026-12-01')).toBe(2);
  });
});
