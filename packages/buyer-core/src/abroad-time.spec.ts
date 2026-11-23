import { describe, expect, it } from 'vitest';

import { abroadLink, clockIn, startInstant } from './abroad-time.js';

describe('when a function starts, for a relative abroad', () => {
  it('reads a Nepali evening start as the moment it is', () => {
    // 18:30 in Kathmandu is 12:45 UTC.
    expect(startInstant('2026-12-15', 18 * 60 + 30).toISOString()).toBe('2026-12-15T12:45:00.000Z');
  });

  it('crosses midnight back into the day before in UTC for an early start', () => {
    expect(startInstant('2026-12-15', 4 * 60).toISOString()).toBe('2026-12-14T22:15:00.000Z');
  });

  it('writes the time in Nepal and in Tokyo', () => {
    const start = startInstant('2026-12-15', 18 * 60 + 30);

    expect(clockIn(start, 'en-GB', 'Asia/Kathmandu')).toBe('Tue 18:30');
    expect(clockIn(start, 'en-GB', 'Asia/Tokyo')).toBe('Tue 21:45');
  });

  it('shares the Nepali page by default', () => {
    expect(abroadLink('https://melatickets.com', 'abcdefghijklmnopqrstuv')).toBe(
      'https://melatickets.com/ne/a/abcdefghijklmnopqrstuv',
    );
  });
});
