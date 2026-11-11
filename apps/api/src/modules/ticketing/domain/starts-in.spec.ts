import { describe, expect, it } from 'vitest';

import { startsIn } from './starts-in.js';

const LONDON = 'Europe/London';
const longDate = (value: Date) => value.toISOString().slice(0, 10);

describe('startsIn', () => {
  it('reads by the calendar where the event is, not by hours away', () => {
    // 23:30 in London, an hour before 00:30 the next day. New York is still on the 1st.
    const now = new Date('2027-07-01T22:30:00Z');
    const startsAt = new Date('2027-07-01T23:30:00Z');

    expect(startsIn(startsAt, now, LONDON, longDate)).toEqual({ when: 'tomorrow' });
    expect(startsIn(startsAt, now, 'America/New_York', longDate)).toEqual({ when: 'today' });
  });

  it('names the date when it is further off', () => {
    const now = new Date('2027-07-01T09:00:00Z');

    expect(startsIn(new Date('2027-07-03T09:00:00Z'), now, LONDON, longDate)).toEqual({
      when: 'on',
      date: '2027-07-03',
    });
  });
});
