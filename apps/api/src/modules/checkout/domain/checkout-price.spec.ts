import { describe, expect, it } from 'vitest';

import { feeScheduleOf, payableOf, priceOf } from './checkout-price.js';

/**
 * Doc 18's Phase 5, item 4. `@mela/pricing` has its own specs for the arithmetic, and
 * `calculate.spec.ts` is thorough about fees, VAT and rounding. This covers the one decision this
 * file makes: **which lines a promo code reaches**.
 *
 * It matters because a code is often for one ticket type — a crew rate, an early-bird on the
 * weekend pass — and `discountTicketTypeIds` is the whole of that restriction. Drop the check and
 * every code becomes a basket-wide discount; invert it and it discounts everything *except* what
 * it was for. Both are a money bug the buyer sees and the organiser pays for, and both pass every
 * test in the pricing package, because the pricing package is never told which lines to discount.
 */
const basket = (change: object = {}) => ({
  items: [
    { ticketTypeId: 'weekend', unitPriceMinor: 10_000, quantity: 1 },
    { ticketTypeId: 'parking', unitPriceMinor: 2_000, quantity: 1 },
  ],
  currency: 'GBP',
  feeMode: 'PASS_ON',
  vatRateBp: 2_000,
  discountType: null,
  discountValue: null,
  discountTicketTypeIds: [],
  phone: '',
  phoneChannel: null,
  phoneVerifiedAt: null,
  feePercentBp: 150,
  feeFixedMinor: 35,
  feeCapMinor: 500,
  smsFeeHomeMinor: 25,
  smsFeeAbroadMinor: 40,
  ...change,
});

/** £10 off, as a promo code records it. */
const TENNER = { discountType: 'FIXED', discountValue: 1_000 };

describe('pricing a checkout', () => {
  it('discounts nothing when no code is applied', () => {
    expect(priceOf(basket())).toMatchObject({ subtotalMinor: 12_000, discountMinor: 0 });
  });

  it('applies a code only to the ticket types it names', () => {
    const { discountMinor, lines } = priceOf(
      basket({ ...TENNER, discountTicketTypeIds: ['weekend'] }),
    );

    expect(discountMinor).toBe(1_000);
    // The weekend pass carries it; the parking does not.
    expect(lines.map(({ discountMinor: line }) => line)).toEqual([1_000, 0]);
  });

  it('applies it to every named type, and to no other', () => {
    const { discountMinor } = priceOf(
      basket({ ...TENNER, discountTicketTypeIds: ['weekend', 'parking'] }),
    );

    expect(discountMinor).toBe(2_000);
  });

  /** The case that says the check is a filter and not a flag: a code for what isn't in the basket. */
  it('discounts nothing when the named type is not in the basket', () => {
    expect(priceOf(basket({ ...TENNER, discountTicketTypeIds: ['camping'] })).discountMinor).toBe(
      0,
    );
  });

  it('takes a percentage off the lines it reaches, and not the basket', () => {
    const { discountMinor } = priceOf(
      basket({
        discountType: 'PERCENT',
        discountValue: 1_000, // 10%, in basis points
        discountTicketTypeIds: ['parking'],
      }),
    );

    // 10% of the £20 parking, not of the £120 basket.
    expect(discountMinor).toBe(200);
  });

  it('discounts every one of a line, not one of them', () => {
    const { discountMinor } = priceOf(
      basket({
        items: [{ ticketTypeId: 'weekend', unitPriceMinor: 10_000, quantity: 3 }],
        ...TENNER,
        discountTicketTypeIds: ['weekend'],
      }),
    );

    expect(discountMinor).toBe(3_000);
  });

  /**
   * A code recorded with a type and no value, or the reverse, is not a half-discount: it is a
   * row that should not exist. Treating it as no discount is deliberate — a buyer is never
   * charged more than the page showed because of it.
   */
  it.each([
    ['a type with no value', { discountType: 'FIXED', discountValue: null }],
    ['a value with no type', { discountType: null, discountValue: 1_000 }],
  ])('ignores %s', (_case, change) => {
    expect(priceOf(basket({ ...change, discountTicketTypeIds: ['weekend'] })).discountMinor).toBe(
      0,
    );
  });

  it('refuses a discount type the promotions module does not know', () => {
    expect(() =>
      priceOf(
        basket({ discountType: 'BOGOF', discountValue: 1, discountTicketTypeIds: ['weekend'] }),
      ),
    ).toThrow();
  });
});

describe('a checkout whose buyer chose SMS', () => {
  const proved = { phoneChannel: 'SMS', phoneVerifiedAt: new Date() };

  it('pays the fee at home for a number in the currency’s own country', () => {
    expect(priceOf(basket({ ...proved, phone: '+447400123456' })).messageFeeMinor).toBe(25);
  });

  it('pays the fee abroad for any other', () => {
    expect(priceOf(basket({ ...proved, phone: '+9779812345678' })).messageFeeMinor).toBe(40);
  });

  it('pays nothing for a number not yet proved', () => {
    expect(
      priceOf(basket({ ...proved, phone: '+447400123456', phoneVerifiedAt: null })).messageFeeMinor,
    ).toBe(0);
  });

  it('keeps what is payable apart from the fee, so a free order is still free', () => {
    const price = priceOf(basket({ ...proved, phone: '+447400123456' }));

    expect(payableOf(price)).toBe(price.totalMinor - 25);
  });
});

/** Decision 495: a checkout is priced on the terms it was opened on, whatever staff change after. */
describe('the terms a checkout was opened on', () => {
  const proved = { phoneChannel: 'SMS', phoneVerifiedAt: new Date(), phone: '+447400123456' };

  it('charges its own fee schedule, not anyone else’s', () => {
    const standard = priceOf(basket());
    const negotiated = priceOf(basket({ feePercentBp: 100, feeFixedMinor: 0, feeCapMinor: 500 }));

    // £100 and £20 at 1% with no fixed part, against 1.5% + 35p each.
    expect(negotiated.buyerFeeMinor).toBe(100 + 20);
    expect(standard.buyerFeeMinor).toBe(150 + 35 + 30 + 35);
    expect(feeScheduleOf(basket({ feePercentBp: 100, feeFixedMinor: 0 }))).toEqual({
      percentBp: 100,
      fixedMinor: 0,
      capMinor: 500,
    });
  });

  it('charges the SMS price it was opened with', () => {
    expect(priceOf(basket({ ...proved, smsFeeHomeMinor: 30 })).messageFeeMinor).toBe(30);
  });

  it('refuses SMS in a currency it had no SMS price for, rather than texting for free', () => {
    expect(() =>
      priceOf(basket({ ...proved, smsFeeHomeMinor: null, smsFeeAbroadMinor: null })),
    ).toThrow(/No SMS fee/);
  });
});
