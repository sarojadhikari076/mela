import { FEE_SCHEDULES } from '@mela/pricing';
import { describe, expect, it } from 'vitest';

import { feeText } from './money';

describe('a fee as the price list writes it', () => {
  it.each([
    ['NPR', '5%'],
    ['GBP', '1.5% + 35p'],
    ['AUD', '1.5% + A$0.65'],
    ['USD', '1.5% + US$0.49'],
    ['EUR', '1.5% + €0.39'],
  ] as const)('writes %s as %s', (currency, text) => {
    expect(feeText(FEE_SCHEDULES[currency], currency)).toBe(text);
  });

  it('writes a fixed part of a pound or more as money, not pence', () => {
    expect(feeText({ percentBp: 100, fixedMinor: 150, capMinor: 500 }, 'GBP')).toBe('1% + £1.50');
  });
});
