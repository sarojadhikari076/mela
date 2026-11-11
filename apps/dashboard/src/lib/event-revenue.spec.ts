import { describe, expect, it } from 'vitest';

import { rankByRevenue } from './event-revenue';

const row = (id: string, amountMinor: number, currency: string) => ({
  id,
  gross: { amountMinor, currency },
});

describe('rankByRevenue', () => {
  it('ranks one currency by takings, highest first', () => {
    const ranked = rankByRevenue([row('a', 100, 'GBP'), row('b', 300, 'GBP')], 'GBP');

    expect(ranked.map(({ id }) => id)).toEqual(['b', 'a']);
  });

  it('puts the currency on screen first, and never ranks two currencies against each other', () => {
    const ranked = rankByRevenue(
      [row('sydney', 90_000, 'AUD'), row('bristol', 100, 'GBP'), row('leeds', 500, 'GBP')],
      'GBP',
    );

    expect(ranked.map(({ id }) => id)).toEqual(['leeds', 'bristol', 'sydney']);
  });
});
