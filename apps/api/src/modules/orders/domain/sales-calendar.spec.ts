import { describe, expect, it, vi } from 'vitest';

import { addDays, dayRange, eachDay, localDate, startOfDay } from './sales-calendar.js';

describe('localDate', () => {
  it('uses the calendar day where the event is, not UTC', () => {
    expect(localDate(new Date('2027-07-01T23:30:00.000Z'), 'Europe/London')).toBe('2027-07-02');
    expect(localDate(new Date('2027-07-01T23:30:00.000Z'), 'America/New_York')).toBe('2027-07-01');
  });
});

describe('addDays', () => {
  it('crosses a month and a year', () => {
    expect(addDays('2027-12-31', 1)).toBe('2028-01-01');
    expect(addDays('2027-03-01', -1)).toBe('2027-02-28');
  });
});

describe('eachDay', () => {
  it('includes both ends, and every day across a clock change', () => {
    expect(eachDay('2027-03-27', '2027-03-29')).toEqual(['2027-03-27', '2027-03-28', '2027-03-29']);
  });

  it('is empty when the range is backwards', () => {
    expect(eachDay('2027-03-29', '2027-03-27')).toEqual([]);
  });
});

describe('startOfDay', () => {
  it('is midnight where the event is, not in UTC', () => {
    expect(startOfDay('2027-01-15', 'Europe/London').toISOString()).toBe(
      '2027-01-15T00:00:00.000Z',
    );
    expect(startOfDay('2027-07-15', 'Europe/London').toISOString()).toBe(
      '2027-07-14T23:00:00.000Z',
    );
    expect(startOfDay('2027-01-15', 'America/New_York').toISOString()).toBe(
      '2027-01-15T05:00:00.000Z',
    );
  });

  it('holds on a zone that is not a whole hour from UTC', () => {
    expect(startOfDay('2027-01-15', 'Asia/Kathmandu').toISOString()).toBe(
      '2027-01-14T18:15:00.000Z',
    );
  });

  /** The day the UK springs forward: 00:00 is still GMT, and the hour goes at 01:00. */
  it('starts the clock-change days at their own midnight', () => {
    expect(startOfDay('2027-03-28', 'Europe/London').toISOString()).toBe(
      '2027-03-28T00:00:00.000Z',
    );
    expect(startOfDay('2027-10-31', 'Europe/London').toISOString()).toBe(
      '2027-10-30T23:00:00.000Z',
    );
  });

  /**
   * The offset is read out of a string `Intl` formats, and nothing in the spec pins that string's
   * spelling. Every zone on this runtime answers "GMT+00:00" or the like, so this is the one path
   * no real timezone reaches -- which is exactly why it is worth pinning. If a future ICU spells
   * it differently, a day has to start somewhere defensible instead of at `Invalid Date`, and
   * every list that filters by day keeps working while the spelling is fixed.
   */
  it('falls back to UTC when the platform will not say what a zone is offset by', () => {
    vi.spyOn(Intl.DateTimeFormat.prototype, 'formatToParts').mockReturnValue([]);

    expect(startOfDay('2027-07-15', 'Europe/London').toISOString()).toBe(
      '2027-07-15T00:00:00.000Z',
    );

    vi.restoreAllMocks();
  });
});

describe('dayRange', () => {
  it('is nothing at all when both ends are open', () => {
    expect(dayRange(undefined, undefined, 'Europe/London')).toBeUndefined();
  });

  it('includes the whole of the last day, by stopping at the start of the next', () => {
    expect(dayRange('2027-07-03', '2027-07-07', 'Europe/London')).toEqual({
      gte: new Date('2027-07-02T23:00:00.000Z'),
      lt: new Date('2027-07-07T23:00:00.000Z'),
    });
  });

  it('leaves the end the caller left out open', () => {
    expect(dayRange('2027-01-05', undefined, 'Europe/London')).toEqual({
      gte: new Date('2027-01-05T00:00:00.000Z'),
    });
    expect(dayRange(undefined, '2027-01-05', 'Europe/London')).toEqual({
      lt: new Date('2027-01-06T00:00:00.000Z'),
    });
  });

  /** A range that ends the day the clocks go forward is still 24 hours short of one. */
  it('spans a clock change without a gap or an overlap', () => {
    expect(dayRange('2027-03-27', '2027-03-28', 'Europe/London')).toEqual({
      gte: new Date('2027-03-27T00:00:00.000Z'),
      lt: new Date('2027-03-28T23:00:00.000Z'),
    });
  });
});
