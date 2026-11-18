import { MAX_QUOTE_TOTAL_MINOR } from '@mela/contracts';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import {
  HallNotLetError,
  priceQuote,
  QuoteTooLargeError,
  type QuoteParts,
} from './quote-pricing.js';

/** Decision 677: what holds for any card, day and booking, however the numbers fall. */
const ID = '00000000-0000-4000-8000-000000000001';
const rupees = (amount: number) => amount * 100;

describe('priceQuote, for any card and day', () => {
  const amount = fc.integer({ min: 0, max: rupees(100_000) });
  const card = fc.record({
    vatRateBp: fc.constantFrom(0, 1300),
    hallName: fc.constant('Hall'),
    rentMinor: fc.option(amount, { nil: null }),
    menuPackage: fc.option(
      fc.record({
        id: fc.constant(ID),
        name: fc.constant('Package'),
        pricePerPlateMinor: fc.integer({ min: 1, max: rupees(10_000) }),
        minimumPlates: fc.integer({ min: 0, max: 1000 }),
        includesHall: fc.boolean(),
        menu: fc.constant<string[]>([]),
      }),
      { nil: null },
    ),
    addOns: fc.array(
      fc.record({
        addOn: fc.record({
          id: fc.constant(ID),
          name: fc.constant('Add-on'),
          priceMinor: fc.integer({ min: 1, max: rupees(50_000) }),
          per: fc.constantFrom('BOOKING' as const, 'PLATE' as const),
        }),
        quantity: fc.integer({ min: 1, max: 5 }),
      }),
      { maxLength: 4 },
    ),
    peakPrices: fc.array(
      fc.record({
        id: fc.constant(ID),
        name: fc.constant('Peak'),
        appliesTo: fc.constantFrom('SAAIT_DATES' as const, 'MONTHS' as const),
        months: fc.uniqueArray(fc.integer({ min: 1, max: 12 }), { maxLength: 12 }),
        upliftBp: fc.integer({ min: 1, max: 10_000 }),
        minimumPlates: fc.option(fc.integer({ min: 0, max: 1000 }), { nil: null }),
      }),
      { maxLength: 3 },
    ),
    day: fc.record({ bsMonth: fc.integer({ min: 1, max: 12 }), isSaait: fc.boolean() }),
    plates: fc.integer({ min: 0, max: 1000 }),
    discountMinor: fc.constant(0),
  });

  const priced = (input: QuoteParts) => {
    try {
      return priceQuote(input);
    } catch (error) {
      // A card the hall isn't let on, or a quote past Rs 2 crore (decision 739), is refused.
      if (error instanceof HallNotLetError || error instanceof QuoteTooLargeError) {
        return null;
      }

      throw error;
    }
  };

  it('totals exactly its lines, with VAT inside it and never more', () => {
    fc.assert(
      fc.property(card, (input) => {
        const quote = priced(input);

        if (quote) {
          const sum = quote.lines.reduce((total, line) => total + line.amountMinor, 0);

          expect(quote.totalMinor).toBe(sum);
          expect(quote.totalMinor).toBeLessThanOrEqual(MAX_QUOTE_TOTAL_MINOR);
          expect(quote.vatMinor).toBeGreaterThanOrEqual(0);
          expect(quote.vatMinor).toBeLessThanOrEqual(quote.totalMinor);
          expect(
            quote.lines.every((line) => line.amountMinor === line.unitMinor * line.quantity),
          ).toBe(true);
        }
      }),
    );
  });

  it('never charges fewer plates than were asked for, or than any minimum that applied', () => {
    fc.assert(
      fc.property(card, (input) => {
        const quote = priced(input);

        if (quote && input.menuPackage) {
          expect(quote.plates).toBeGreaterThanOrEqual(input.plates);
          expect(quote.plates).toBeGreaterThanOrEqual(input.menuPackage.minimumPlates);
          expect(quote.plates).toBe(Math.max(input.plates, quote.minimumPlates));
        }
      }),
    );
  });

  it('costs at least as much on a peak day as on the same day without its rules', () => {
    fc.assert(
      fc.property(card, (input) => {
        const peak = priced(input);
        const plain = priced({ ...input, peakPrices: [] });

        if (peak && plain) {
          expect(peak.totalMinor).toBeGreaterThanOrEqual(plain.totalMinor);
        }
      }),
    );
  });
});
