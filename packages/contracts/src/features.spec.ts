import { describe, expect, it } from 'vitest';

import { FEATURES, sellsOnlineIn, type FeatureMap } from './features.js';

const ALL_ON = Object.fromEntries(FEATURES.map((feature) => [feature, true])) as FeatureMap;

describe('whether buyers can pay online', () => {
  it('in rupees, only once a Nepal wallet is switched on', () => {
    expect(sellsOnlineIn('NPR', { ...ALL_ON, khalti: false, esewa: false })).toBe(false);
    expect(sellsOnlineIn('NPR', { ...ALL_ON, khalti: false })).toBe(true);
    // Stripe doesn't pay out in rupees, so it doesn't count.
    expect(sellsOnlineIn('NPR', { ...ALL_ON, khalti: false, esewa: false, stripe: true })).toBe(
      false,
    );
  });

  it('in any other currency, through Stripe', () => {
    expect(sellsOnlineIn('GBP', ALL_ON)).toBe(true);
    expect(sellsOnlineIn('AUD', { ...ALL_ON, stripe: false })).toBe(false);
  });
});
