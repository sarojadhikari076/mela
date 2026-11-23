import { describe, expect, it } from '@jest/globals';
import type { PublicAvailability, PublicTicket } from '@mela/contracts';

import { saleOf } from './event-sale';

const pounds = (amountMinor: number) => ({ amountMinor, currency: 'GBP' });

function ticket(change: Partial<PublicTicket>): PublicTicket {
  return {
    id: '11111111-1111-4111-8111-111111111111',
    name: 'Weekend Pass',
    description: '',
    imageUrl: null,
    state: 'ON_SALE',
    price: pounds(12_215),
    isMinimum: false,
    salesStartsAt: null,
    minimumAge: null,
    minPerOrder: 1,
    maxPerOrder: 10,
    options: [],
    ...change,
  };
}

function availability(
  tickets: PublicTicket[],
  change: Partial<PublicAvailability> = {},
): PublicAvailability {
  return {
    saleStatus: 'OPEN',
    fromPrice: null,
    categories: [{ id: '22222222-2222-4222-8222-222222222222', name: 'General', tickets }],
    addOns: [],
    ...change,
  };
}

describe('what the event page’s bar offers', () => {
  it('sells from the API’s all-in price while anything is on sale', () => {
    expect(
      saleOf(
        availability([ticket({ state: 'SOLD_OUT' }), ticket({})], { fromPrice: pounds(12_215) }),
      ),
    ).toEqual({ kind: 'onSale', fromPrice: pounds(12_215), fromPaidPrice: null });
  });

  it('names the cheapest paid ticket beside a free one, as a card does', () => {
    expect(
      saleOf(availability([ticket({ price: pounds(0) }), ticket({ price: pounds(500) })])),
    ).toEqual({
      kind: 'onSale',
      fromPrice: pounds(0),
      fromPaidPrice: pounds(500),
    });
  });

  it('says when sales open, the soonest of the tickets to come', () => {
    expect(
      saleOf(
        availability([
          ticket({ state: 'NOT_YET', salesStartsAt: '2027-03-01T10:00:00.000Z' }),
          ticket({ state: 'NOT_YET', salesStartsAt: '2027-02-01T10:00:00.000Z' }),
          ticket({ state: 'SOLD_OUT' }),
        ]),
      ),
    ).toEqual({ kind: 'soon', opensAt: '2027-02-01T10:00:00.000Z' });
  });

  it('is sold out only when nothing is on sale or still to come', () => {
    expect(
      saleOf(availability([ticket({ state: 'SOLD_OUT' }), ticket({ state: 'ENDED' })])),
    ).toEqual({
      kind: 'soldOut',
    });
  });

  it('takes the event’s own ending or cancelling over its tickets', () => {
    expect(saleOf(availability([ticket({})], { saleStatus: 'CANCELLED' }))).toEqual({
      kind: 'cancelled',
    });
    expect(saleOf(availability([ticket({})], { saleStatus: 'ENDED' }))).toEqual({ kind: 'ended' });
  });

  it('says so when there is nothing to sell at all', () => {
    expect(saleOf(availability([]))).toEqual({ kind: 'none' });
  });
});
