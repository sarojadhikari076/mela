import { describe, expect, it } from 'vitest';

import { TicketsUnavailableError } from './basket-errors.js';
import { resolveBasket, type BasketGroup, type BasketTicket } from './basket.js';

const PASS = '00000000-0000-7000-8000-000000000001';
const BOTTLE = '00000000-0000-7000-8000-000000000002';
const SMALL = '00000000-0000-7000-8000-000000000003';
const LARGE = '00000000-0000-7000-8000-000000000004';
const SIZE = '00000000-0000-7000-8000-000000000005';

const pass: BasketTicket = {
  id: PASS,
  name: 'Weekend Pass',
  itemType: 'ADMISSION',
  saleMode: 'STANDALONE',
  salesState: 'ON_SALE',
  visibility: 'PUBLIC',
  minPerOrder: 1,
  maxPerOrder: 4,
  maxPerParent: null,
  minimumAge: null,
  parentIds: [],
  optionGroupIds: [],
  priceMinor: 2000,
  currency: 'GBP',
  allPoolIds: ['pool-a', 'pool-b'],
};

const bottle: BasketTicket = {
  ...pass,
  id: BOTTLE,
  name: 'Water Bottle',
  saleMode: 'ADD_ON',
  parentIds: [PASS],
  maxPerParent: 2,
  allPoolIds: ['pool-c'],
};

const size: BasketGroup = {
  id: SIZE,
  name: 'T-shirt size',
  type: 'SINGLE_CHOICE',
  scope: 'PER_ITEM',
  isRequired: true,
  isSensitive: false,
  choices: [
    { id: SMALL, name: 'Small', priceChangeMinor: 0, poolId: 'pool-small' },
    { id: LARGE, name: 'Large', priceChangeMinor: 200, poolId: null },
  ],
};

const line = (ticketTypeId: string, quantity = 1, choiceIds: string[] = []) => ({
  ticketTypeId,
  quantity,
  choiceIds,
});

describe('resolveBasket', () => {
  it('holds every pool a ticket draws on', () => {
    const { lines, holdItems } = resolveBasket([line(PASS, 2)], [pass], []);

    expect(lines[0]).toMatchObject({ quantity: 2, unitPriceMinor: 2000 });
    expect(holdItems).toEqual([
      { poolId: 'pool-a', quantity: 2 },
      { poolId: 'pool-b', quantity: 2 },
    ]);
  });

  it.each(['SOLD_OUT', 'SCHEDULED', 'PAUSED', 'ENDED', 'WAITING_FOR_RELEASE', 'ARCHIVED'] as const)(
    'refuses a ticket that is %s',
    (salesState) => {
      expect(() => resolveBasket([line(PASS)], [{ ...pass, salesState }], [])).toThrow(
        TicketsUnavailableError,
      );
    },
  );

  it('refuses staff tickets and tickets from elsewhere', () => {
    const staff = { ...pass, visibility: 'STAFF_ONLY' as const };

    expect(() => resolveBasket([line(PASS)], [staff], [])).toThrow();
    expect(() => resolveBasket([line(BOTTLE)], [pass], [])).toThrow();
  });

  it('counts limits across lines of one ticket', () => {
    expect(() => resolveBasket([line(PASS, 3), line(PASS, 2)], [pass], [])).toThrow(
      'between 1 and 4',
    );
    expect(() => resolveBasket([line(PASS)], [{ ...pass, minPerOrder: 2 }], [])).toThrow(
      'between 2 and 4',
    );
  });

  it('needs a parent for an add-on, within its limit', () => {
    expect(() => resolveBasket([line(BOTTLE)], [pass, bottle], [])).toThrow('with another ticket');
    expect(() => resolveBasket([line(PASS), line(BOTTLE, 3)], [pass, bottle], [])).toThrow(
      'too many',
    );
    expect(resolveBasket([line(PASS), line(BOTTLE, 2)], [pass, bottle], []).lines).toHaveLength(2);
  });

  describe('options', () => {
    const shirt = { ...pass, optionGroupIds: [SIZE] };

    it('adds price changes and holds a stocked choice', () => {
      const large = resolveBasket([line(PASS, 1, [LARGE])], [shirt], [size]);
      const small = resolveBasket([line(PASS, 2, [SMALL])], [shirt], [size]);

      expect(large.lines[0]).toMatchObject({ unitPriceMinor: 2200, choiceNames: ['Large'] });
      expect(small.holdItems).toContainEqual({ poolId: 'pool-small', quantity: 2 });
    });

    it('insists on required options, one each for a single choice', () => {
      expect(() => resolveBasket([line(PASS)], [shirt], [size])).toThrow('Choose T-shirt size');
      expect(() => resolveBasket([line(PASS, 1, [SMALL, LARGE])], [shirt], [size])).toThrow(
        'Choose one',
      );
    });

    it("refuses a choice this ticket doesn't offer", () => {
      expect(() => resolveBasket([line(PASS, 1, [SMALL])], [pass], [size])).toThrow(
        "doesn't offer",
      );
    });

    it.each([
      ['health data', { isSensitive: true }],
      ['whole-order questions', { scope: 'PER_ORDER' as const }],
      ['text', { type: 'TEXT' as const, choices: [] }],
    ])("doesn't ask %s yet", (_name, change) => {
      expect(resolveBasket([line(PASS)], [shirt], [{ ...size, ...change }]).lines).toHaveLength(1);
    });
  });

  it('asks for the highest age in the basket', () => {
    const adult = { ...pass, id: BOTTLE, saleMode: 'STANDALONE' as const, minimumAge: 18 };
    const teen = { ...pass, minimumAge: 14 };

    expect(resolveBasket([line(PASS), line(BOTTLE)], [teen, adult], []).minimumAge).toBe(18);
    expect(resolveBasket([line(PASS)], [pass], []).minimumAge).toBeNull();
  });
});
