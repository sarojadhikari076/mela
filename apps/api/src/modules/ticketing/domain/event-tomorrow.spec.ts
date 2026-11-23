import { describe, expect, it } from 'vitest';

import { isTomorrowPushDue } from './event-tomorrow.js';

const LONDON = 'Europe/London';
const KATHMANDU = 'Asia/Kathmandu';

describe('telling buyers their event is tomorrow (decision 1050)', () => {
  const startsAt = new Date('2026-12-05T19:00:00Z');

  it('is due the day before, from 10:00 to 21:00 where the event is', () => {
    expect(isTomorrowPushDue(startsAt, LONDON, new Date('2026-12-04T10:00:00Z'))).toBe(true);
    expect(isTomorrowPushDue(startsAt, LONDON, new Date('2026-12-04T20:59:00Z'))).toBe(true);
  });

  it('is not due at night, on the day itself, or two days before', () => {
    expect(isTomorrowPushDue(startsAt, LONDON, new Date('2026-12-04T09:59:00Z'))).toBe(false);
    expect(isTomorrowPushDue(startsAt, LONDON, new Date('2026-12-04T21:00:00Z'))).toBe(false);
    expect(isTomorrowPushDue(startsAt, LONDON, new Date('2026-12-05T12:00:00Z'))).toBe(false);
    expect(isTomorrowPushDue(startsAt, LONDON, new Date('2026-12-03T12:00:00Z'))).toBe(false);
  });

  it('reads the day and the hour on the event’s own clocks', () => {
    // 05:00 on the 5th in Kathmandu is still the 4th in UTC: the day before there is the 4th.
    const early = new Date('2026-12-04T23:15:00Z');

    expect(isTomorrowPushDue(early, KATHMANDU, new Date('2026-12-04T05:00:00Z'))).toBe(true);
    // 04:00 UTC on the 4th is 09:45 in Kathmandu, before ten.
    expect(isTomorrowPushDue(early, KATHMANDU, new Date('2026-12-04T04:00:00Z'))).toBe(false);
  });
});
