import type { PublicEventCard } from '@mela/contracts';
import { describe, expect, it } from 'vitest';

import { cardPrice } from './card-price.js';

const npr = (amountMinor: number) => ({ amountMinor, currency: 'NPR' });
const prices = (
  fromPrice: PublicEventCard['fromPrice'],
  fromPaidPrice = null as typeof fromPrice,
) => cardPrice({ fromPrice, fromPaidPrice });

/** Decision 788: Dhun Nights said "Free entry" while General entry was Rs 1,575. */
describe('a card price', () => {
  it('is Free when every ticket on sale is free', () => {
    expect(prices(npr(0))).toEqual({ key: 'free' });
  });

  it('says both when free and paid tickets are on sale', () => {
    expect(prices(npr(0), npr(157_500))).toEqual({ key: 'freeAndFrom', price: npr(157_500) });
  });

  it('is From the cheapest when everything costs something', () => {
    expect(prices(npr(157_500))).toEqual({ key: 'from', price: npr(157_500) });
  });

  it('says nothing while nothing is on sale', () => {
    expect(prices(null)).toBeNull();
  });
});
