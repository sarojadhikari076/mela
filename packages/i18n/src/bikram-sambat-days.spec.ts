import { describe, expect, it } from 'vitest';

import {
  adDayOf,
  addDays,
  bikramSambatMonthDays,
  bikramSambatOfDate,
  dateInNepal,
  hourInNepal,
  isBikramSambatMonthKnown,
} from './bikram-sambat-days.js';

/**
 * Decision 676. The expected days are BS 2083's marriage saait dates as Merokalam prints them in
 * both calendars, which agree with Hamro Patro, so a release of the calendar library that moves a
 * month fails here before a palace's saait day lands on the wrong evening.
 */
describe('adDayOf', () => {
  it('finds the AD day a Bikram Sambat day falls on', () => {
    expect(adDayOf({ year: 2083, month: 1, day: 7 })).toBe('2026-04-20');
    expect(adDayOf({ year: 2083, month: 8, day: 9 })).toBe('2026-11-25');
    expect(adDayOf({ year: 2083, month: 10, day: 4 })).toBe('2027-01-18');
    expect(adDayOf({ year: 2083, month: 11, day: 30 })).toBe('2027-03-14');
  });

  it('refuses a day its month does not have, rather than roll it into the next month', () => {
    // Mangsir 2083 has 29 days. The library alone would read the 30th as 1 Poush.
    expect(adDayOf({ year: 2083, month: 8, day: 29 })).toBe('2026-12-15');
    expect(adDayOf({ year: 2083, month: 8, day: 30 })).toBeNull();
    expect(adDayOf({ year: 2083, month: 3, day: 32 })).toBe('2026-07-16');
    expect(adDayOf({ year: 2083, month: 8, day: 0 })).toBeNull();
    expect(adDayOf({ year: 2083, month: 13, day: 1 })).toBeNull();
  });

  it('refuses a year beyond the table it knows', () => {
    expect(adDayOf({ year: 2091, month: 1, day: 1 })).toBeNull();
  });
});

describe('bikramSambatOfDate', () => {
  it('finds the Bikram Sambat day of an AD day, the other way round', () => {
    expect(bikramSambatOfDate('2026-12-12')).toEqual({ year: 2083, month: 8, day: 26 });
    expect(bikramSambatOfDate('2026-04-14')).toEqual({ year: 2083, month: 1, day: 1 });
  });

  it('refuses anything that is not a day in the table', () => {
    expect(bikramSambatOfDate('2040-01-01')).toBeNull();
    expect(bikramSambatOfDate('2026-02-30')).toBeNull();
    expect(bikramSambatOfDate('not a day')).toBeNull();
  });
});

/**
 * Doc 22, P1d. Mangsir 2083 is the month palaces are visited in: Hamro Patro puts 1 Mangsir on 17
 * November 2026, and its marriage dates run from 25 November to 12 December.
 */
describe('bikramSambatMonthDays', () => {
  it('lays out Mangsir 2083 from 17 November, one AD date a day', () => {
    const days = bikramSambatMonthDays(2083, 8);

    expect(days[0]).toBe('2026-11-17');
    expect(days).toHaveLength(29);
    expect(days.at(-1)).toBe('2026-12-15');
  });

  it('runs Chaitra into the next year’s Baisakh without a gap', () => {
    const chaitra = bikramSambatMonthDays(2082, 12);
    const baisakh = bikramSambatMonthDays(2083, 1);

    expect(addDays(chaitra.at(-1) ?? '', 1)).toBe(baisakh[0]);
    expect(baisakh[0]).toBe('2026-04-14');
  });

  it('refuses a month outside the table rather than guess', () => {
    expect(() => bikramSambatMonthDays(2091, 1)).toThrow(RangeError);
    expect(() => bikramSambatMonthDays(2083, 13)).toThrow(RangeError);
    expect(isBikramSambatMonthKnown(2083, 8)).toBe(true);
    expect(isBikramSambatMonthKnown(1999, 12)).toBe(false);
  });
});

describe('dateInNepal', () => {
  it('is the next day in Kathmandu once UTC passes 18:15', () => {
    expect(dateInNepal(new Date('2026-11-24T18:14:00Z'))).toBe('2026-11-24');
    expect(dateInNepal(new Date('2026-11-24T18:15:00Z'))).toBe('2026-11-25');
  });
});

describe('hourInNepal', () => {
  it('reads the hour in Nepal, five hours and three quarters ahead of UTC', () => {
    expect(hourInNepal(new Date('2026-11-18T18:20:00Z'))).toBe(0);
    expect(hourInNepal(new Date('2026-11-18T03:15:00Z'))).toBe(9);
    expect(hourInNepal(new Date('2026-11-18T14:14:00Z'))).toBe(19);
  });
});
