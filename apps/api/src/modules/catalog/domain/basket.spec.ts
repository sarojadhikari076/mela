import { describe, expect, it } from 'vitest';

import { TicketsUnavailableError } from './basket-errors.js';
import {
  orderQuestions,
  resolveBasket,
  resolveOrderAnswers,
  type BasketGroup,
  type BasketTicket,
} from './basket.js';

const PASS = '00000000-0000-7000-8000-000000000001';
const BOTTLE = '00000000-0000-7000-8000-000000000002';
const SMALL = '00000000-0000-7000-8000-000000000003';
const LARGE = '00000000-0000-7000-8000-000000000004';
const SIZE = '00000000-0000-7000-8000-000000000005';
const SECOND_ADD_ON = '00000000-0000-7000-8000-000000000006';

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
  description: '',
  type: 'SINGLE_CHOICE',
  scope: 'PER_ITEM',
  isRequired: true,
  isSensitive: false,
  ticketTypeIds: [PASS],
  choices: [
    { id: SMALL, name: 'Small', priceChangeMinor: 0, poolId: 'pool-small' },
    { id: LARGE, name: 'Large', priceChangeMinor: 200, poolId: null },
  ],
};

const line = (
  ticketTypeId: string,
  quantity = 1,
  choiceIds: string[] = [],
  textAnswers: { optionGroupId: string; text: string }[] = [],
) => ({ ticketTypeId, quantity, choiceIds, textAnswers });

describe('resolveBasket and the minimum age', () => {
  it('asks for the oldest ticket age, as before', () => {
    const older = { ...pass, minimumAge: 21 };

    expect(resolveBasket([line(PASS)], [older], []).minimumAge).toBe(21);
    expect(resolveBasket([line(PASS)], [pass], []).minimumAge).toBeNull();
  });

  it('takes the event age as a floor for tickets that name none', () => {
    expect(resolveBasket([line(PASS)], [pass], [], 18).minimumAge).toBe(18);
  });

  it('takes the older of the event and the ticket', () => {
    const older = { ...pass, minimumAge: 21 };

    expect(resolveBasket([line(PASS)], [older], [], 18).minimumAge).toBe(21);
    expect(resolveBasket([line(PASS)], [{ ...pass, minimumAge: 16 }], [], 18).minimumAge).toBe(18);
  });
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

  it('offers an add-on with no parents alongside every standalone ticket', () => {
    const anyTicket = { ...bottle, parentIds: [], maxPerParent: 1 };

    expect(
      resolveBasket([line(PASS, 2), line(BOTTLE, 2)], [pass, anyTicket], []).lines,
    ).toHaveLength(2);
    expect(() => resolveBasket([line(PASS), line(BOTTLE, 2)], [pass, anyTicket], [])).toThrow(
      'too many',
    );
    expect(() => resolveBasket([line(BOTTLE)], [pass, anyTicket], [])).toThrow(
      'with another ticket',
    );
  });

  it("doesn't let one add-on qualify another", () => {
    const other = { ...bottle, id: SECOND_ADD_ON, name: 'Parking', parentIds: [] };

    expect(() =>
      resolveBasket([line(BOTTLE), line(SECOND_ADD_ON)], [{ ...bottle, parentIds: [] }, other], []),
    ).toThrow('with another ticket');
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

    it('records what was asked, in the words the buyer saw', () => {
      const { lines } = resolveBasket([line(PASS, 1, [LARGE])], [shirt], [size]);

      expect(lines[0]?.answers).toEqual([
        { optionGroupId: SIZE, question: 'T-shirt size', answer: 'Large', isSensitive: false },
      ]);
    });

    describe('health data', () => {
      const access = {
        ...size,
        name: 'Access requirements',
        type: 'MULTIPLE_CHOICE' as const,
        isRequired: false,
        isSensitive: true,
      };

      it('keeps it out of the choices printed on tickets and emails', () => {
        const { lines } = resolveBasket([line(PASS, 1, [SMALL, LARGE])], [shirt], [access]);

        expect(lines[0]?.choiceNames).toEqual([]);
        expect(lines[0]?.answers).toEqual([
          {
            optionGroupId: SIZE,
            question: 'Access requirements',
            answer: 'Small, Large',
            isSensitive: true,
          },
        ]);
      });

      it('still charges for it and holds its stock', () => {
        const { lines, holdItems } = resolveBasket(
          [line(PASS, 1, [LARGE, SMALL])],
          [shirt],
          [access],
        );

        expect(lines[0]?.unitPriceMinor).toBe(2200);
        expect(holdItems).toContainEqual({ poolId: 'pool-small', quantity: 1 });
      });
    });

    describe('typed answers', () => {
      const plate = {
        ...size,
        name: 'Vehicle registration',
        type: 'TEXT' as const,
        choices: [],
      };

      it('keeps an answer against its question', () => {
        const { lines } = resolveBasket(
          [line(PASS, 1, [], [{ optionGroupId: SIZE, text: 'AB12 CDE' }])],
          [shirt],
          [plate],
        );

        expect(lines[0]?.answers).toEqual([
          {
            optionGroupId: SIZE,
            question: 'Vehicle registration',
            answer: 'AB12 CDE',
            isSensitive: false,
          },
        ]);
      });

      it('insists on a required one', () => {
        expect(() => resolveBasket([line(PASS)], [shirt], [plate])).toThrow(
          'Answer Vehicle registration for Weekend Pass',
        );
      });

      it("refuses an answer to a question this ticket doesn't ask", () => {
        expect(() =>
          resolveBasket([line(PASS, 1, [], [{ optionGroupId: SIZE, text: 'x' }])], [pass], [plate]),
        ).toThrow("doesn't ask");
      });
    });

    it('leaves whole-order questions for the details step', () => {
      const wholeOrder = { ...size, scope: 'PER_ORDER' as const };

      expect(resolveBasket([line(PASS)], [shirt], [wholeOrder]).lines[0]?.answers).toEqual([]);
    });
  });

  describe('whole-order questions', () => {
    const source: BasketGroup = {
      ...size,
      name: 'How did you hear about us?',
      scope: 'PER_ORDER',
      isRequired: false,
    };
    const answer = (choiceIds: string[], text = '') => ({ optionGroupId: SIZE, choiceIds, text });

    it('only asks what a ticket in the basket asks', () => {
      expect(orderQuestions([source], [PASS])).toEqual([source]);
      expect(orderQuestions([source], [BOTTLE])).toEqual([]);
      expect(orderQuestions([size], [PASS])).toEqual([]);
    });

    it('stores an answer with the words the buyer saw', () => {
      expect(resolveOrderAnswers([source], [answer([LARGE])])).toEqual([
        {
          optionGroupId: SIZE,
          question: 'How did you hear about us?',
          answer: 'Large',
          isSensitive: false,
          choiceIds: [LARGE],
          text: '',
        },
      ]);
    });

    it('leaves out a question nobody answered, unless it was required', () => {
      expect(resolveOrderAnswers([source], [])).toEqual([]);
      expect(() => resolveOrderAnswers([{ ...source, isRequired: true }], [])).toThrow(
        'Answer How did you hear about us?',
      );
    });

    it('refuses a question or a choice that was never offered', () => {
      expect(() => resolveOrderAnswers([source], [{ ...answer([]), optionGroupId: PASS }])).toThrow(
        "wasn't asked",
      );
      expect(() => resolveOrderAnswers([source], [answer([PASS])])).toThrow("wasn't offered");
      expect(() => resolveOrderAnswers([source], [answer([SMALL, LARGE])])).toThrow('Choose one');
    });
  });

  it('asks for the highest age in the basket', () => {
    const adult = { ...pass, id: BOTTLE, saleMode: 'STANDALONE' as const, minimumAge: 18 };
    const teen = { ...pass, minimumAge: 14 };

    expect(resolveBasket([line(PASS), line(BOTTLE)], [teen, adult], []).minimumAge).toBe(18);
    expect(resolveBasket([line(PASS)], [pass], []).minimumAge).toBeNull();
  });
});
