import { describe, expect, it } from 'vitest';

import { trendDates } from './platform-sales.js';

describe('trendDates', () => {
  it('names each of the last days once, across the autumn clock change', () => {
    // 23:30 GMT on 18 Nov 2026: 30 days back crosses 25 Oct, when London's clocks went back.
    const dates = trendDates(new Date('2026-11-18T23:30:00Z'), 30);

    expect(dates).toHaveLength(30);
    expect(new Set(dates).size).toBe(30);
    expect(dates[0]).toBe('2026-10-20');
    expect(dates.at(-1)).toBe('2026-11-18');
    expect(dates).toContain('2026-10-25');
    expect(dates).toContain('2026-10-26');
  });

  it('ends on the home calendar day, not the UTC one', () => {
    // 23:30 UTC on 30 June is already 1 July in London.
    expect(trendDates(new Date('2026-06-30T23:30:00Z'), 2)).toEqual(['2026-06-30', '2026-07-01']);
  });
});
