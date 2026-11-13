import { SUPPORTED_CURRENCIES } from '@mela/contracts';
import { FEE_SCHEDULES } from '@mela/pricing';
import { describe, expect, it } from 'vitest';

import { DEFAULT_MARKET, isMarketId, MARKETS, marketForTimeZone } from './markets';

describe('the markets the pricing page offers', () => {
  it('starts on Nepal, the first market', () => {
    expect(DEFAULT_MARKET).toBe('np');
    expect(MARKETS[0].id).toBe('np');
  });

  it('covers every currency an event can sell in, once each, each with a fee schedule', () => {
    const currencies = MARKETS.map(({ currency }) => currency);

    expect([...currencies].sort()).toEqual([...SUPPORTED_CURRENCIES].sort());

    for (const currency of currencies) {
      expect(FEE_SCHEDULES[currency]).toBeDefined();
    }
  });

  it.each([
    ['Asia/Kathmandu', 'np'],
    ['Asia/Katmandu', 'np'],
    ['Europe/London', 'gb'],
    ['Australia/Sydney', 'au'],
    ['Australia/Perth', 'au'],
    ['America/New_York', 'us'],
    ['America/Indiana/Indianapolis', 'us'],
    ['Pacific/Honolulu', 'us'],
    ['America/Toronto', 'ca'],
    ['America/Vancouver', 'ca'],
    ['Europe/Dublin', 'eu'],
    ['Europe/Berlin', 'eu'],
    ['Pacific/Auckland', 'nz'],
  ])('reads %s as %s', (timeZone, market) => {
    expect(marketForTimeZone(timeZone)).toBe(market);
  });

  it.each(['Asia/Tokyo', 'Europe/Warsaw', 'America/Mexico_City', 'Asia/Kolkata', 'UTC', ''])(
    'has no market for %s, so the page stays where it was',
    (timeZone) => {
      expect(marketForTimeZone(timeZone)).toBeNull();
    },
  );

  it('knows its own ids and nothing else', () => {
    expect(isMarketId('np')).toBe(true);
    expect(isMarketId('jp')).toBe(false);
  });
});
