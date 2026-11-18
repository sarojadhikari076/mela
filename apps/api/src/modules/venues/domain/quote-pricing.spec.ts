import type { MenuPackageView, PeakPriceView, VenueAddOnView } from '@mela/contracts';
import { describe, expect, it } from 'vitest';

import {
  DiscountTooLargeError,
  HallNotLetError,
  priceQuote,
  QuoteTooLargeError,
  type QuoteLine,
  type QuoteParts,
} from './quote-pricing.js';

/**
 * Decision 677. The numbers are the Valley's, from doc 22: Lord's packages at Rs 1,950 a plate
 * over 300 guests with the hall in, and peak dates 20-40% dearer. Nepal's VAT is 13%, and every
 * price on a venue's card already has it inside.
 */
const rupees = (amount: number) => amount * 100;

const STANDARD: MenuPackageView = {
  id: '00000000-0000-4000-8000-000000000001',
  name: 'Standard',
  pricePerPlateMinor: rupees(1950),
  minimumPlates: 300,
  includesHall: true,
  menu: ['Pulao', 'Paneer'],
};
const RENT_EXTRA = { ...STANDARD, includesHall: false };

const SAAIT: PeakPriceView = {
  id: '00000000-0000-4000-8000-000000000011',
  name: 'Saait dates',
  appliesTo: 'SAAIT_DATES',
  months: [],
  upliftBp: 2500,
  minimumPlates: 350,
};

const SEASON: PeakPriceView = {
  id: '00000000-0000-4000-8000-000000000012',
  name: 'Wedding season',
  appliesTo: 'MONTHS',
  months: [8, 10],
  upliftBp: 1500,
  minimumPlates: null,
};

const STAGE: VenueAddOnView = {
  id: '00000000-0000-4000-8000-000000000021',
  name: 'Stage decoration',
  priceMinor: rupees(25_000),
  per: 'BOOKING',
};

const DRINKS: VenueAddOnView = {
  ...STAGE,
  name: 'Soft drinks',
  priceMinor: rupees(80),
  per: 'PLATE',
};

/** Poush, no saait: an ordinary day, which no rule on this card raises. */
const QUIET_DAY = { bsMonth: 9, isSaait: false };
const MANGSIR_SAAIT = { bsMonth: 8, isSaait: true };

function parts(overrides: Partial<QuoteParts> = {}): QuoteParts {
  return {
    vatRateBp: 1300,
    hallName: 'Shubha Hall',
    rentMinor: rupees(150_000),
    menuPackage: STANDARD,
    addOns: [],
    peakPrices: [SAAIT, SEASON],
    day: QUIET_DAY,
    plates: 320,
    discountMinor: 0,
    ...overrides,
  };
}

function row(kind: QuoteLine['kind'], name: string, quantity: number, unitMinor: number) {
  return { kind, name, quantity, unitMinor, amountMinor: unitMinor * quantity };
}

/** The hall alone, at that rent: the shortest way to a quote of a given total. */
const hallAlone = (rentMinor: number, more: Partial<QuoteParts> = {}) =>
  parts({ menuPackage: null, rentMinor, plates: 0, ...more });

describe('plates and the guarantee', () => {
  it('prices plates with the hall in, and says how much VAT is inside', () => {
    const quote = priceQuote(parts());

    expect(quote.lines).toEqual([row('PLATES', 'Standard', 320, rupees(1950))]);
    expect(quote.hallIncluded).toBe(true);
    expect(quote.totalMinor).toBe(rupees(624_000));
    // 13% inside Rs 6,24,000 is Rs 71,787.61.
    expect(quote.vatMinor).toBe(7_178_761);
  });

  it('charges the minimum when fewer plates are asked for, and says so', () => {
    const quote = priceQuote(parts({ plates: 250 }));

    expect([quote.plates, quote.minimumPlates]).toEqual([300, 300]);
    expect(quote.totalMinor).toBe(rupees(585_000));
  });

  it('charges a package’s minimum for zero plates, and nothing when it has none', () => {
    expect(priceQuote(parts({ plates: 0 })).plates).toBe(300);

    const none = priceQuote(
      parts({
        plates: 0,
        menuPackage: { ...STANDARD, minimumPlates: 0 },
        addOns: [{ addOn: DRINKS, quantity: 1 }],
      }),
    );

    expect(none.plates).toBe(0);
    expect(none.lines.map(({ amountMinor }) => amountMinor)).toEqual([0, 0]);
    expect([none.totalMinor, none.vatMinor]).toEqual([0, 0]);
  });

  it('refuses plates or a discount below nothing', () => {
    expect(() => priceQuote(parts({ plates: -1 }))).toThrow(RangeError);
    expect(() => priceQuote(parts({ discountMinor: -1 }))).toThrow(RangeError);
  });
});

describe('peak prices', () => {
  it('raises plates and rent on a saait day, with that rule’s higher minimum', () => {
    const quote = priceQuote(
      parts({ menuPackage: RENT_EXTRA, day: { bsMonth: 9, isSaait: true } }),
    );

    expect(quote.peak).toEqual({ id: SAAIT.id, name: 'Saait dates', upliftBp: 2500 });
    expect(quote.plates).toBe(350);
    // Rs 1,950 and 25% is Rs 2,437.50, which a quote rounds to Rs 2,438.
    expect(quote.lines).toEqual([
      row('HALL_RENT', 'Shubha Hall', 1, rupees(187_500)),
      row('PLATES', 'Standard', 350, rupees(2438)),
    ]);
  });

  it('applies the one dearest rule when two match, never both', () => {
    // A saait day in Mangsir: 25% beats the season's 15%, and they don't add up to 40%.
    expect(priceQuote(parts({ day: MANGSIR_SAAIT })).peak?.upliftBp).toBe(2500);
  });

  it('applies a rule by month in its months only', () => {
    expect(priceQuote(parts({ day: { bsMonth: 10, isSaait: false } })).peak?.name).toBe(
      'Wedding season',
    );
    expect(priceQuote(parts({ day: { bsMonth: 11, isSaait: false } })).peak).toBeNull();
  });
});

describe('the hall and add-ons', () => {
  it('prices add-ons once a booking or for every plate, and never raises them', () => {
    const addOns = [
      { addOn: STAGE, quantity: 1 },
      { addOn: DRINKS, quantity: 1 },
    ];
    const quote = priceQuote(parts({ addOns, day: MANGSIR_SAAIT }));

    expect(quote.lines.slice(1)).toEqual([
      row('ADD_ON', 'Stage decoration', 1, rupees(25_000)),
      row('ADD_ON', 'Soft drinks', 350, rupees(80)),
    ]);
  });

  it('lets a hall alone, at its rent, with no plates', () => {
    const quote = priceQuote(hallAlone(rupees(150_000)));

    expect(quote.lines).toEqual([row('HALL_RENT', 'Shubha Hall', 1, rupees(150_000))]);
    expect(quote.hallIncluded).toBe(false);
  });

  it('charges a combined hall its own rent, not its parts’ added up', () => {
    // The Grand Hall joins Shubha and Mangal, Rs 1,50,000 and Rs 1,20,000 alone, and rents for
    // Rs 2,40,000: an opened partition is priced as the venue says (decision 672).
    const quote = priceQuote(hallAlone(rupees(240_000), { hallName: 'Grand Hall' }));

    expect(quote.lines).toEqual([row('HALL_RENT', 'Grand Hall', 1, rupees(240_000))]);
  });

  it('refuses a hall that isn’t let without food for that shift', () => {
    expect(() => priceQuote(parts({ menuPackage: null, rentMinor: null }))).toThrow(
      HallNotLetError,
    );
    expect(() => priceQuote(parts({ menuPackage: RENT_EXTRA, rentMinor: null }))).toThrow(
      HallNotLetError,
    );
  });
});

describe('the VAT inside', () => {
  it('is none when the venue charges none', () => {
    expect(priceQuote(parts({ vatRateBp: 0 })).vatMinor).toBe(0);
  });

  it('is found once, on the total, never line by line', () => {
    // Two Rs 3 add-ons on a hall let for nothing: 13% inside Rs 3 is 34.51 paisa, which rounds to
    // 35 a line, 70 in all; inside Rs 6 it is 69.03 paisa, so 69.
    const tea: VenueAddOnView = { ...STAGE, name: 'Tea', priceMinor: 300 };
    const quote = priceQuote(
      hallAlone(0, {
        addOns: [
          { addOn: tea, quantity: 1 },
          { addOn: { ...tea, name: 'Coffee' }, quantity: 1 },
        ],
      }),
    );

    expect([quote.totalMinor, quote.vatMinor]).toEqual([600, 69]);
  });

  it('rounds half up, to a whole paisa', () => {
    // At 20%, a sixth of the total is VAT: inside 3 paisa exactly half a paisa, so 1; inside 2,
    // a third, so 0; inside 9, one and a half, so 2. Nepal's 13% never lands on a half.
    const vat = (totalMinor: number) =>
      priceQuote(hallAlone(totalMinor, { vatRateBp: 2000 })).vatMinor;

    expect([vat(2), vat(3), vat(9)]).toEqual([0, 1, 2]);
  });
});

describe('a discount', () => {
  it('comes off the total as its own line, with the VAT inside what is left', () => {
    const quote = priceQuote(parts({ discountMinor: rupees(24_000) }));

    expect(quote.lines.at(-1)).toEqual(row('DISCOUNT', 'Discount', 1, -rupees(24_000)));
    expect(quote.totalMinor).toBe(rupees(600_000));
    expect(quote.vatMinor).toBe(Math.round((rupees(600_000) * 1300) / 11_300));
  });

  it('may be larger than one line, so long as it is no more than the total', () => {
    // Rs 2,00,000 off: more than the hall's Rs 1,50,000 rent, less than the whole.
    const quote = priceQuote(parts({ menuPackage: RENT_EXTRA, discountMinor: rupees(200_000) }));

    expect(quote.totalMinor).toBe(rupees(150_000 + 624_000 - 200_000));

    const free = priceQuote(parts({ discountMinor: rupees(624_000) }));

    expect([free.totalMinor, free.vatMinor]).toEqual([0, 0]);
  });

  it('is refused when it is more than the quote', () => {
    expect(() => priceQuote(parts({ discountMinor: rupees(700_000) }))).toThrow(
      DiscountTooLargeError,
    );
  });
});

// Decision 739: the money columns are 32-bit, so a quote over Rs 2 crore is refused by name.
describe('a quote’s total', () => {
  it('is refused past Rs 2 crore, and allowed up to it', () => {
    const plates = (pricePerPlateMinor: number) =>
      parts({ menuPackage: { ...STANDARD, pricePerPlateMinor }, plates: 5_000 });

    expect(priceQuote(plates(rupees(4_000))).totalMinor).toBe(rupees(20_000_000));
    expect(() => priceQuote(plates(rupees(4_001)))).toThrow(QuoteTooLargeError);
  });
});
