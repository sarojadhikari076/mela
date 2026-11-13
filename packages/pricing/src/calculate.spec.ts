import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import {
  calculatePrice,
  discountPerTicket,
  feeScheduleFor,
  platformFeePerTicket,
  PRICING_VERSION,
  quoteTicket,
  STANDARD_FEE_SCHEDULE,
  type FeeMode,
  type FeeSchedule,
} from './calculate.js';

const schedule: FeeSchedule = STANDARD_FEE_SCHEDULE;

const unitPrice = fc.integer({ min: 0, max: 1_000_000 });
const quantity = fc.integer({ min: 1, max: 100 });
const line = fc.record({ unitPriceMinor: unitPrice, quantity });
const lines = fc.array(line, { minLength: 1, maxLength: 10 });
const feeMode = fc.constantFrom<FeeMode>('ABSORB', 'PASS_ON');
const vatRateBp = fc.constantFrom(0, 500, 2000);

describe('platformFeePerTicket', () => {
  it.each([
    // The worked example in docs/01-product-vision.md.
    [2000, 65],
    [1000, 50],
    [0, 0],
    // 1.5% of £300 plus 35p is £4.85, under the cap.
    [30000, 485],
    // 1.5% of £400 plus 35p would be £6.35, so the cap applies.
    [40000, 500],
  ])('charges %i minor units a fee of %i', (priceMinor, feeMinor) => {
    expect(platformFeePerTicket(priceMinor, schedule)).toBe(feeMinor);
  });

  it('rounds half up, to a whole minor unit', () => {
    // 1.5% of 100 is exactly 1.5.
    expect(platformFeePerTicket(100, { ...schedule, fixedMinor: 0 })).toBe(2);
    // 1.5% of 99 is 1.485.
    expect(platformFeePerTicket(99, { ...schedule, fixedMinor: 0 })).toBe(1);
  });

  it('is never negative, and never above the cap', () => {
    fc.assert(
      fc.property(unitPrice, (price) => {
        const fee = platformFeePerTicket(price, schedule);

        expect(Number.isSafeInteger(fee)).toBe(true);
        expect(fee).toBeGreaterThanOrEqual(0);
        expect(fee).toBeLessThanOrEqual(schedule.capMinor);
      }),
    );
  });

  it('never falls as the price rises', () => {
    fc.assert(
      fc.property(unitPrice, unitPrice, (a, b) => {
        const [low, high] = a < b ? [a, b] : [b, a];

        expect(platformFeePerTicket(low, schedule)).toBeLessThanOrEqual(
          platformFeePerTicket(high, schedule),
        );
      }),
    );
  });

  it('charges nothing on a free ticket', () => {
    expect(platformFeePerTicket(0, schedule)).toBe(0);
  });
});

describe('quoteTicket', () => {
  it('adds the fee to the price when it is passed on', () => {
    expect(quoteTicket(2000, 'PASS_ON', schedule)).toEqual({
      buyerPaysMinor: 2065,
      organiserReceivesMinor: 2000,
    });
  });

  it('takes the fee from the organiser when it is absorbed', () => {
    expect(quoteTicket(2000, 'ABSORB', schedule)).toEqual({
      buyerPaysMinor: 2000,
      organiserReceivesMinor: 1935,
    });
  });

  it('never charges more in fees than an absorbed ticket costs', () => {
    expect(quoteTicket(10, 'ABSORB', schedule)).toEqual({
      buyerPaysMinor: 10,
      organiserReceivesMinor: 0,
    });
  });

  it('matches what a single ticket costs in a basket', () => {
    fc.assert(
      fc.property(unitPrice, feeMode, (price, mode) => {
        const quote = quoteTicket(price, mode, schedule);
        const basket = calculatePrice({
          lines: [{ unitPriceMinor: price, quantity: 1 }],
          currency: 'GBP',
          feeMode: mode,
          feeSchedule: schedule,
          vatRateBp: 0,
        });

        expect(basket.totalMinor).toBe(quote.buyerPaysMinor);
        expect(basket.totalMinor - basket.platformFeeMinor).toBe(quote.organiserReceivesMinor);
      }),
    );
  });
});

type PriceInput = {
  lines: { unitPriceMinor: number; quantity: number }[];
  feeMode: FeeMode;
  vatRateBp?: number;
};

describe('calculatePrice', () => {
  const price = (input: PriceInput) =>
    calculatePrice({ currency: 'GBP', feeSchedule: schedule, vatRateBp: 0, ...input });

  it('records what produced the result, so an order can explain itself for years', () => {
    expect(
      price({ lines: [{ unitPriceMinor: 2000, quantity: 2 }], feeMode: 'PASS_ON' }),
    ).toMatchObject({
      pricingVersion: PRICING_VERSION,
      currency: 'GBP',
      feeMode: 'PASS_ON',
      subtotalMinor: 4000,
      buyerFeeMinor: 130,
      platformFeeMinor: 130,
      totalMinor: 4130,
    });
  });

  it('works out VAT as the portion already inside the price', () => {
    // £24 including 20% VAT holds £4 of VAT.
    expect(
      price({ lines: [{ unitPriceMinor: 2400, quantity: 1 }], feeMode: 'ABSORB', vatRateBp: 2000 })
        .vatMinor,
    ).toBe(400);
  });

  it('refuses an impossible line', () => {
    for (const bad of [
      { unitPriceMinor: -1, quantity: 1 },
      { unitPriceMinor: 1.5, quantity: 1 },
      { unitPriceMinor: 100, quantity: 0 },
      { unitPriceMinor: 100, quantity: 1.5 },
    ]) {
      expect(() => price({ lines: [bad], feeMode: 'PASS_ON' })).toThrow(RangeError);
    }
  });

  it('refuses an empty basket', () => {
    expect(() => price({ lines: [], feeMode: 'PASS_ON' })).toThrow(RangeError);
  });

  it('always has parts that sum to the total, and nothing negative', () => {
    fc.assert(
      fc.property(lines, feeMode, vatRateBp, (basket, mode, vat) => {
        const result = price({ lines: basket, feeMode: mode, vatRateBp: vat });

        expect(result.subtotalMinor + result.buyerFeeMinor).toBe(result.totalMinor);
        expect(result.lines.reduce((sum, item) => sum + item.subtotalMinor, 0)).toBe(
          result.subtotalMinor,
        );
        expect(result.lines.reduce((sum, item) => sum + item.platformFeeMinor, 0)).toBe(
          result.platformFeeMinor,
        );
        expect(result.lines.reduce((sum, item) => sum + item.buyerFeeMinor, 0)).toBe(
          result.buyerFeeMinor,
        );

        for (const amount of [
          result.subtotalMinor,
          result.buyerFeeMinor,
          result.platformFeeMinor,
          result.vatMinor,
          result.totalMinor,
        ]) {
          expect(Number.isSafeInteger(amount)).toBe(true);
          expect(amount).toBeGreaterThanOrEqual(0);
        }
      }),
    );
  });

  it('never takes more than the buyer pays, which Stripe would refuse', () => {
    fc.assert(
      fc.property(lines, feeMode, (basket, mode) => {
        const result = price({ lines: basket, feeMode: mode });

        expect(result.platformFeeMinor).toBeLessThanOrEqual(result.totalMinor);
      }),
    );
  });

  it('gives a passing-on organiser their full price, and adds nothing when absorbing', () => {
    fc.assert(
      fc.property(lines, (basket) => {
        const passed = price({ lines: basket, feeMode: 'PASS_ON' });
        const absorbed = price({ lines: basket, feeMode: 'ABSORB' });

        expect(passed.totalMinor - passed.platformFeeMinor).toBe(passed.subtotalMinor);
        expect(absorbed.totalMinor).toBe(absorbed.subtotalMinor);
      }),
    );
  });

  it('charges each ticket the same fee, whatever else is in the basket', () => {
    fc.assert(
      fc.property(lines, feeMode, (basket, mode) => {
        const result = price({ lines: basket, feeMode: mode });
        const reordered = price({ lines: [...basket].reverse(), feeMode: mode });

        expect(reordered.totalMinor).toBe(result.totalMinor);
        expect(reordered.platformFeeMinor).toBe(result.platformFeeMinor);

        const separate = basket
          .map((item) => price({ lines: [item], feeMode: mode }).totalMinor)
          .reduce((sum, total) => sum + total, 0);

        expect(separate).toBe(result.totalMinor);
      }),
    );
  });

  it('never has VAT above the price it sits inside', () => {
    fc.assert(
      fc.property(lines, feeMode, vatRateBp, (basket, mode, vat) => {
        const result = price({ lines: basket, feeMode: mode, vatRateBp: vat });

        expect(result.vatMinor).toBeLessThanOrEqual(result.subtotalMinor);
      }),
    );
  });
});

describe('discountPerTicket', () => {
  it.each([
    [2000, { type: 'PERCENT', percentBp: 1000 } as const, 200],
    // 12.5% of £1.01 is 12.625p.
    [101, { type: 'PERCENT', percentBp: 1250 } as const, 13],
    [2000, { type: 'PERCENT', percentBp: 10_000 } as const, 2000],
    [2000, { type: 'FIXED', amountMinor: 500 } as const, 500],
  ])('takes the right amount off %i', (price, discount, expected) => {
    expect(discountPerTicket(price, discount)).toBe(expected);
  });

  it('never takes off more than the ticket costs', () => {
    expect(discountPerTicket(300, { type: 'FIXED', amountMinor: 500 })).toBe(300);
  });

  it('stays a whole amount between nothing and the price', () => {
    fc.assert(
      fc.property(
        unitPrice,
        fc.oneof(
          fc.record({
            type: fc.constant('PERCENT' as const),
            percentBp: fc.integer({ min: 1, max: 10_000 }),
          }),
          fc.record({
            type: fc.constant('FIXED' as const),
            amountMinor: fc.integer({ min: 1, max: 2_000_000 }),
          }),
        ),
        (price, discount) => {
          const taken = discountPerTicket(price, discount);

          expect(Number.isSafeInteger(taken)).toBe(true);
          expect(taken).toBeGreaterThanOrEqual(0);
          expect(taken).toBeLessThanOrEqual(price);
        },
      ),
    );
  });
});

describe('calculatePrice with a discount', () => {
  const base = { currency: 'GBP', feeSchedule: schedule, vatRateBp: 0 };
  const tenPercent = { type: 'PERCENT', percentBp: 1000 } as const;

  it('charges the fee on the discounted price, as doc 07 orders it', () => {
    const result = calculatePrice({
      ...base,
      feeMode: 'PASS_ON',
      lines: [{ unitPriceMinor: 2000, quantity: 2, discount: tenPercent }],
    });

    // £18 per ticket pays 1.5% + 35p = 62p.
    expect(result).toMatchObject({
      subtotalMinor: 4000,
      discountMinor: 400,
      buyerFeeMinor: 124,
      totalMinor: 3724,
    });
  });

  it('only discounts the lines it applies to', () => {
    const result = calculatePrice({
      ...base,
      feeMode: 'PASS_ON',
      lines: [
        { unitPriceMinor: 2000, quantity: 1, discount: tenPercent },
        { unitPriceMinor: 1000, quantity: 1 },
      ],
    });

    expect(result.discountMinor).toBe(200);
    expect(result.lines[1]?.discountMinor).toBe(0);
  });

  it('charges no fee on a ticket made free', () => {
    const result = calculatePrice({
      ...base,
      feeMode: 'PASS_ON',
      lines: [
        { unitPriceMinor: 2000, quantity: 3, discount: { type: 'PERCENT', percentBp: 10_000 } },
      ],
    });

    expect(result).toMatchObject({ platformFeeMinor: 0, totalMinor: 0, discountMinor: 6000 });
  });

  it('works out VAT on what the buyer actually pays', () => {
    const result = calculatePrice({
      ...base,
      vatRateBp: 2000,
      feeMode: 'ABSORB',
      lines: [{ unitPriceMinor: 1200, quantity: 1, discount: { type: 'FIXED', amountMinor: 600 } }],
    });

    expect(result.vatMinor).toBe(100);
  });

  it('matches the same price with no discount, and an undiscounted order is unchanged', () => {
    const plain = calculatePrice({
      ...base,
      feeMode: 'PASS_ON',
      lines: [{ unitPriceMinor: 1800, quantity: 2 }],
    });
    const discounted = calculatePrice({
      ...base,
      feeMode: 'PASS_ON',
      lines: [{ unitPriceMinor: 2000, quantity: 2, discount: tenPercent }],
    });

    expect(plain.discountMinor).toBe(0);
    expect(discounted.totalMinor).toBe(plain.totalMinor);
    expect(discounted.platformFeeMinor).toBe(plain.platformFeeMinor);
  });

  it('always adds up, and is never negative', () => {
    fc.assert(
      fc.property(
        lines,
        fc.integer({ min: 1, max: 10_000 }),
        feeMode,
        vatRateBp,
        (items, percentBp, mode, vat) => {
          const result = calculatePrice({
            ...base,
            vatRateBp: vat,
            feeMode: mode,
            lines: items.map((item) => ({ ...item, discount: { type: 'PERCENT', percentBp } })),
          });

          expect(result.totalMinor).toBe(
            result.subtotalMinor - result.discountMinor + result.buyerFeeMinor,
          );
          expect(result.totalMinor).toBeGreaterThanOrEqual(0);
          expect(result.discountMinor).toBeLessThanOrEqual(result.subtotalMinor);
          // An absorbed fee can't be above what's actually charged.
          expect(result.platformFeeMinor).toBeLessThanOrEqual(
            mode === 'ABSORB' ? result.totalMinor : Number.MAX_SAFE_INTEGER,
          );
        },
      ),
    );
  });
});

describe('feeScheduleFor', () => {
  it('gives the UK Standard plan for pounds', () => {
    expect(feeScheduleFor('GBP')).toBe(STANDARD_FEE_SCHEDULE);
  });

  it('charges 5% on rupees, with no fixed part, up to NPR 1,000', () => {
    const schedule = feeScheduleFor('NPR');

    expect(platformFeePerTicket(120_000, schedule)).toBe(6_000);
    expect(platformFeePerTicket(10_000_000, schedule)).toBe(100_000);
  });

  it('refuses a currency with no schedule, rather than charging it in pounds', () => {
    expect(() => feeScheduleFor('XXX')).toThrow('No fee schedule for "XXX"');
  });
});

describe('a paid channel the buyer chose', () => {
  const base = { currency: 'GBP', feeSchedule: schedule, vatRateBp: 0 } as const;
  const sms = { channel: 'SMS', feeMinor: 25 } as const;
  const lines = [{ unitPriceMinor: 2000, quantity: 2 }];

  it('adds its fee once to what the buyer pays and to what Mela keeps', () => {
    const without = calculatePrice({ ...base, feeMode: 'PASS_ON', lines });
    const withSms = calculatePrice({ ...base, feeMode: 'PASS_ON', lines, message: sms });

    expect(withSms.messageFeeMinor).toBe(25);
    expect(withSms.totalMinor).toBe(without.totalMinor + 25);
    expect(withSms.platformFeeMinor).toBe(without.platformFeeMinor + 25);
    // The lines and the booking fee are the tickets', and don't move.
    expect(withSms.buyerFeeMinor).toBe(without.buyerFeeMinor);
    expect(withSms.lines).toEqual(without.lines);
  });

  it('charges the fee the caller resolved, which is the setting the checkout was opened on', () => {
    expect(
      calculatePrice({
        ...base,
        feeMode: 'PASS_ON',
        lines,
        message: { channel: 'SMS', feeMinor: 40 },
      }).messageFeeMinor,
    ).toBe(40);
  });

  it('leaves the organiser’s share alone, whoever pays the booking fee', () => {
    for (const feeMode of ['PASS_ON', 'ABSORB'] as const) {
      const without = calculatePrice({ ...base, feeMode, lines });
      const withSms = calculatePrice({ ...base, feeMode, lines, message: sms });

      expect(withSms.totalMinor - withSms.platformFeeMinor).toBe(
        without.totalMinor - without.platformFeeMinor,
      );
    }
  });

  it('costs nothing on a free order, which is email only', () => {
    const free = calculatePrice({
      ...base,
      feeMode: 'PASS_ON',
      lines: [{ unitPriceMinor: 0, quantity: 1 }],
      message: sms,
    });

    expect(free).toMatchObject({ messageFeeMinor: 0, totalMinor: 0, platformFeeMinor: 0 });
  });

  it('costs nothing on an order a discount made free', () => {
    expect(
      calculatePrice({
        ...base,
        feeMode: 'PASS_ON',
        lines: [
          { unitPriceMinor: 2000, quantity: 1, discount: { type: 'PERCENT', percentBp: 10_000 } },
        ],
        message: sms,
      }).messageFeeMinor,
    ).toBe(0);
  });

  it('refuses a fee that is not a whole, positive amount', () => {
    for (const feeMinor of [-1, 2.5, Number.NaN]) {
      expect(() =>
        calculatePrice({
          ...base,
          feeMode: 'PASS_ON',
          lines,
          message: { channel: 'SMS', feeMinor },
        }),
      ).toThrow(RangeError);
    }
  });
});

describe('feeScheduleFor', () => {
  it('has a fee in every currency Mela sells in, and refuses one it does not', () => {
    for (const currency of ['GBP', 'AUD', 'NPR', 'USD', 'CAD', 'EUR', 'NZD']) {
      expect(feeScheduleFor(currency).percentBp).toBeGreaterThan(0);
    }

    expect(() => feeScheduleFor('JPY')).toThrow();
  });
});
