import { describe, expect, it } from 'vitest';

import { CONTACT_REACH_DAYS, stillReaches } from './contact-reach.js';

const DAY_MS = 86_400_000;
const now = new Date('2027-01-10T12:00:00Z');
const daysAgo = (days: number) => new Date(now.getTime() - days * DAY_MS);

describe('a proved contact', () => {
  it('reaches for a year from its proof, and not a moment after', () => {
    expect(stillReaches(daysAgo(0), now)).toBe(true);
    expect(stillReaches(daysAgo(CONTACT_REACH_DAYS - 1), now)).toBe(true);
    expect(stillReaches(daysAgo(CONTACT_REACH_DAYS), now)).toBe(false);
    expect(stillReaches(daysAgo(CONTACT_REACH_DAYS * 3), now)).toBe(false);
  });
});
