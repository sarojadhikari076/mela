import type { PublicAddOn, PublicTicket } from '@mela/contracts';
import { describe, expect, it } from 'vitest';

import {
  addOnLimit,
  basketSummary,
  changeQuantity,
  findMissingAnswer,
  firstMissingAnswer,
  toLines,
  type Basket,
} from './basket.js';

const ADULT = '11111111-1111-4111-8111-111111111111';
const CHILD = '22222222-2222-4222-8222-222222222222';
const PARKING = '33333333-3333-4333-8333-333333333333';
const SIZE = '44444444-4444-4444-8444-444444444444';
const SMALL = '55555555-5555-4555-8555-555555555555';
const LARGE = '66666666-6666-4666-8666-666666666666';
const NOTE = '77777777-7777-4777-8777-777777777777';

const pounds = (amountMinor: number) => ({ amountMinor, currency: 'GBP' });

function ticket(change: Partial<PublicTicket> = {}): PublicTicket {
  return {
    id: ADULT,
    name: 'Weekend Pass',
    description: '',
    imageUrl: null,
    state: 'ON_SALE',
    price: pounds(2_000),
    isMinimum: false,
    salesStartsAt: null,
    minimumAge: null,
    minPerOrder: 1,
    maxPerOrder: 10,
    options: [],
    ...change,
  };
}

const accessNeeds: PublicTicket['options'][number] = {
  id: NOTE,
  name: 'Access needs',
  description: '',
  type: 'TEXT',
  isRequired: false,
  isSensitive: true,
  choices: [],
};

const sized = ticket({
  options: [
    {
      id: SIZE,
      name: 'T-shirt size',
      description: '',
      type: 'SINGLE_CHOICE',
      isRequired: true,
      isSensitive: false,
      choices: [
        { id: SMALL, name: 'Small', priceChange: pounds(0), isAvailable: true },
        { id: LARGE, name: 'Large', priceChange: pounds(300), isAvailable: true },
      ],
    },
    accessNeeds,
  ],
});

const child = ticket({ id: CHILD, name: 'Child', price: pounds(0), minPerOrder: 2 });

const parking: PublicAddOn = {
  ...ticket({ id: PARKING, name: 'Parking', price: pounds(500), maxPerOrder: 3 }),
  parentIds: [ADULT],
  maxPerParent: 1,
};

const tickets = [sized, child];
const addOns = [parking];

describe('changeQuantity', () => {
  it('steps up from nothing straight to the minimum, and down from it back to nothing', () => {
    const two = changeQuantity({}, child, 1, 10, { addOns, tickets });

    expect(two[CHILD]).toHaveLength(2);
    expect(changeQuantity(two, child, -1, 10, { addOns, tickets })[CHILD]).toHaveLength(0);
  });

  it('never goes past the limit it is given', () => {
    let basket: Basket = {};

    for (let press = 0; press < 5; press += 1) {
      basket = changeQuantity(basket, sized, 1, 3, { addOns, tickets });
    }

    expect(basket[ADULT]).toHaveLength(3);
  });

  it('keeps the answers already given when the quantity changes', () => {
    const one: Basket = { [ADULT]: [{ [SIZE]: { choiceIds: [LARGE], text: '' } }] };
    const two = changeQuantity(one, sized, 1, 10, { addOns, tickets });

    expect(two[ADULT]?.[0]).toEqual({ [SIZE]: { choiceIds: [LARGE], text: '' } });
    expect(two[ADULT]?.[1]).toEqual({});
  });

  it('takes away the add-ons a removed ticket allowed', () => {
    const basket: Basket = { [ADULT]: [{}], [PARKING]: [{}] };
    const removed = changeQuantity(basket, sized, -1, 10, { addOns, tickets });

    expect(removed[PARKING]).toHaveLength(0);
  });
});

describe('addOnLimit', () => {
  it('allows none until a ticket that offers the add-on is in the basket', () => {
    expect(addOnLimit(parking, { [CHILD]: [{}, {}] }, tickets)).toBe(0);
  });

  it('allows as many as its parents do, up to its own most an order', () => {
    expect(addOnLimit(parking, { [ADULT]: [{}, {}] }, tickets)).toBe(2);
    expect(addOnLimit(parking, { [ADULT]: [{}, {}, {}, {}, {}] }, tickets)).toBe(3);
  });

  it('counts every ticket as a parent when the add-on names none', () => {
    const any = { ...parking, parentIds: [], maxPerParent: null };

    expect(addOnLimit(any, { [CHILD]: [{}, {}] }, tickets)).toBe(3);
  });
});

describe('firstMissingAnswer', () => {
  it('names the ticket, the question and which of its items is missing it', () => {
    const basket: Basket = {
      [ADULT]: [{ [SIZE]: { choiceIds: [SMALL], text: '' } }, {}],
    };

    expect(firstMissingAnswer(basket, tickets)).toMatchObject({
      ticket: { id: ADULT },
      option: { id: SIZE },
      index: 1,
    });
    expect(findMissingAnswer(basket, tickets)).toBe('Choose T-shirt size for Weekend Pass.');
  });

  it('reads spaces alone as no answer, as the server does once it trims', () => {
    const asked = ticket({
      options: [{ ...accessNeeds, isRequired: true }],
    });

    expect(
      firstMissingAnswer({ [ADULT]: [{ [NOTE]: { choiceIds: [], text: '   ' } }] }, [asked]),
    ).not.toBeNull();
  });

  it('is null once every required question is answered', () => {
    expect(
      firstMissingAnswer({ [ADULT]: [{ [SIZE]: { choiceIds: [LARGE], text: '' } }] }, tickets),
    ).toBeNull();
  });
});

describe('toLines', () => {
  it('puts items with the same answers on one line, and different ones on their own', () => {
    const basket: Basket = {
      [ADULT]: [
        { [SIZE]: { choiceIds: [SMALL], text: '' } },
        { [SIZE]: { choiceIds: [LARGE], text: '' } },
        { [SIZE]: { choiceIds: [SMALL], text: '' } },
      ],
      [CHILD]: [{}, {}],
    };

    expect(toLines(basket, tickets)).toEqual([
      { ticketTypeId: ADULT, quantity: 2, choiceIds: [SMALL], textAnswers: [] },
      { ticketTypeId: ADULT, quantity: 1, choiceIds: [LARGE], textAnswers: [] },
      { ticketTypeId: CHILD, quantity: 2, choiceIds: [], textAnswers: [] },
    ]);
  });

  it('sends typed answers trimmed, and leaves out blank ones', () => {
    const basket: Basket = {
      [ADULT]: [
        { [SIZE]: { choiceIds: [SMALL], text: '' }, [NOTE]: { choiceIds: [], text: ' Ramp ' } },
        { [SIZE]: { choiceIds: [SMALL], text: '' }, [NOTE]: { choiceIds: [], text: '  ' } },
      ],
    };

    expect(toLines(basket, tickets)).toEqual([
      {
        ticketTypeId: ADULT,
        quantity: 1,
        choiceIds: [SMALL],
        textAnswers: [{ optionGroupId: NOTE, text: 'Ramp' }],
      },
      { ticketTypeId: ADULT, quantity: 1, choiceIds: [SMALL], textAnswers: [] },
    ]);
  });
});

describe('basketSummary', () => {
  it('multiplies the published all-in prices, and counts every item', () => {
    const basket: Basket = { [ADULT]: [{}, {}], [CHILD]: [{}, {}], [PARKING]: [{}] };

    expect(basketSummary(basket, tickets, addOns)).toEqual({
      count: 5,
      subtotal: pounds(4_500),
      hasAddOn: true,
      hasPricedChoice: false,
      fromPaidPrice: pounds(2_000),
    });
  });

  it('says a dearer choice is in, which the unit prices leave out', () => {
    const basket: Basket = { [ADULT]: [{ [SIZE]: { choiceIds: [LARGE], text: '' } }] };

    expect(basketSummary(basket, tickets, addOns).hasPricedChoice).toBe(true);
  });

  it('leaves out what is not on sale, however the basket came to hold it', () => {
    const soldOut = ticket({ state: 'SOLD_OUT' });

    expect(basketSummary({ [ADULT]: [{}] }, [soldOut], []).count).toBe(0);
  });
});
