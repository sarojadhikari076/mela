import { SUPPORTED_CURRENCIES } from '@mela/contracts';
import { describe, expect, it } from 'vitest';

import { stripeRegion } from './stripe-region.js';

describe('stripeRegion', () => {
  it('opens a pounds organisation in the UK and a dollars one in Australia', () => {
    expect(stripeRegion('GBP')).toEqual({ country: 'gb', currency: 'gbp' });
    expect(stripeRegion('AUD')).toEqual({ country: 'au', currency: 'aud' });
  });

  it('opens the diaspora’s other currencies where each settles, the euro in Ireland', () => {
    expect(stripeRegion('USD')).toEqual({ country: 'us', currency: 'usd' });
    expect(stripeRegion('CAD')).toEqual({ country: 'ca', currency: 'cad' });
    expect(stripeRegion('EUR')).toEqual({ country: 'ie', currency: 'eur' });
    expect(stripeRegion('NZD')).toEqual({ country: 'nz', currency: 'nzd' });
  });

  it('offers no Stripe account in rupees, which Nepal’s wallets will pay out', () => {
    expect(stripeRegion('NPR')).toBeNull();
  });

  it('settles each account in the currency it is opened for', () => {
    for (const code of SUPPORTED_CURRENCIES) {
      const region = stripeRegion(code);

      expect(region === null || region.currency === code.toLowerCase()).toBe(true);
    }
  });
});
