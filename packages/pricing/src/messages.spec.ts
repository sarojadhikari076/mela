import { describe, expect, it } from 'vitest';

import { messageFeeFor } from './messages.js';

describe('messageFeeFor', () => {
  it('prices SMS once per order, at home and abroad, in each currency’s minor units', () => {
    expect(messageFeeFor('NPR', 'SMS', 'HOME')).toBe(1_000);
    expect(messageFeeFor('NPR', 'SMS', 'ABROAD')).toBe(5_000);
    expect(messageFeeFor('GBP', 'SMS', 'HOME')).toBe(25);
    expect(messageFeeFor('AUD', 'SMS', 'ABROAD')).toBe(70);
  });

  it('charges more abroad than at home, everywhere', () => {
    for (const currency of ['NPR', 'GBP', 'AUD']) {
      expect(messageFeeFor(currency, 'SMS', 'ABROAD')).toBeGreaterThan(
        messageFeeFor(currency, 'SMS', 'HOME') ?? Number.POSITIVE_INFINITY,
      );
    }
  });

  it('has no price for a currency or channel it does not offer', () => {
    expect(messageFeeFor('USD', 'SMS', 'HOME')).toBeNull();
    expect(messageFeeFor('NPR', 'WHATSAPP', 'HOME')).toBeNull();
  });
});
