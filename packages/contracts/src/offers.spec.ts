import { describe, expect, it } from 'vitest';

import { includesLine, ORGANIZATION_OFFERS, PRODUCT_LINES, type ProductLine } from './offers.js';

describe('what an organisation offers', () => {
  it.each([
    ['TICKETS', ['tickets']],
    ['VENUE', ['venue']],
    ['BOTH', ['tickets', 'venue']],
  ] as const)('%s offers %j', (offers, lines) => {
    expect(PRODUCT_LINES.filter((line) => includesLine(offers, line))).toEqual(lines);
  });

  it('can never offer nothing, so every organisation has a menu', () => {
    for (const offers of ORGANIZATION_OFFERS) {
      expect(PRODUCT_LINES.some((line: ProductLine) => includesLine(offers, line))).toBe(true);
    }
  });

  it('starts with tickets, which every organisation made before venues offers', () => {
    expect(ORGANIZATION_OFFERS[0]).toBe('TICKETS');
  });
});
