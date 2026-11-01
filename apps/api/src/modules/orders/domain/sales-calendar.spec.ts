import { describe, expect, it } from 'vitest';

import { addDays, eachDay, localDate } from './sales-calendar.js';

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
