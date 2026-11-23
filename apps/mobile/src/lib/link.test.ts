import { describe, expect, it } from '@jest/globals';

import { appPathForLink, screenForMelaLink } from './link';

describe('a link into Mela', () => {
  it('opens a storefront page at the app’s screen for it', () => {
    expect(appPathForLink('https://melatickets.com/e/riverside-festival-2027')).toBe(
      '/event/riverside-festival-2027',
    );
    expect(appPathForLink('https://www.melatickets.com/ne/o/dhun-live')).toBe(
      '/organiser/dhun-live',
    );
    expect(appPathForLink('https://melatickets.com/events?when=weekend')).toBe(
      '/events?when=weekend',
    );
  });

  it('takes an order’s token from its fragment', () => {
    expect(appPathForLink('https://melatickets.com/orders/ML-3RBK8B#abc.def')).toBe(
      '/order/ML-3RBK8B?token=abc.def',
    );
  });

  it('reads the same paths by Mela’s own scheme', () => {
    expect(appPathForLink('mela://e/dhun-nights')).toBe('/event/dhun-nights');
  });

  it('opens a storefront page it has no screen for at Discover, and leaves its own links alone', () => {
    expect(appPathForLink('https://melatickets.com/e/riverside/checkout/019a')).toBe('/');
    expect(appPathForLink('mela://event/riverside')).toBe('mela://event/riverside');
    expect(
      appPathForLink('mela://expo-development-client/?url=http%3A%2F%2Flocalhost%3A8082'),
    ).toBe('mela://expo-development-client/?url=http%3A%2F%2Flocalhost%3A8082');
    expect(appPathForLink('https://example.com/e/riverside')).toBe(
      'https://example.com/e/riverside',
    );
  });
});

describe('a link Mela’s own API hands over', () => {
  const RECEIPT = '019a0000-0000-7000-8000-000000000001';

  it('opens at the app’s screen for it whatever host the API was given, its key kept inside', () => {
    expect(screenForMelaLink(`http://localhost:3000/ne/receipts/${RECEIPT}#r.key`)).toBe(
      `/receipt/${RECEIPT}?token=r.key`,
    );
    expect(screenForMelaLink(`https://melatickets.com/ne/i/${RECEIPT}#i.key`)).toBe(
      `/invitation/${RECEIPT}?token=i.key`,
    );
  });

  it('opens nothing for a page Mela has no screen for, or for what isn’t a link', () => {
    expect(screenForMelaLink('https://melatickets.com/e/riverside/help')).toBeNull();
    expect(screenForMelaLink('not a link')).toBeNull();
  });
});
