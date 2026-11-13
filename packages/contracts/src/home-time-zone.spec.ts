import { describe, expect, it } from 'vitest';

import { homeTimeZoneOf } from './home-time-zone.js';

describe('where an organisation reads the clock', () => {
  it.each([
    ['NPR', 'Asia/Kathmandu'],
    ['GBP', 'Europe/London'],
    ['AUD', 'Australia/Sydney'],
    ['USD', 'America/New_York'],
  ])('is where %s is spent: %s', (currency, timeZone) => {
    expect(homeTimeZoneOf(currency)).toBe(timeZone);
  });

  it('is London for a currency it does not know', () => {
    expect(homeTimeZoneOf('JPY')).toBe('Europe/London');
  });
});
