import { money } from '@mela/pricing';
import { describe, expect, it } from 'vitest';

import { currencySymbol, formatDate, formatDateTime, formatMoney } from './format.js';

describe('formatDate', () => {
  it('uses the UK’s date, even near midnight UTC', () => {
    expect(formatDate('2027-07-02T23:30:00.000Z')).toBe('3 Jul 2027');
  });
});

describe('formatMoney', () => {
  // Intl separates the symbol with a no-break space, so a line never ends between it and the number.
  it('writes rupees in lakh and crore, marked Rs, as Nepal does', () => {
    expect(formatMoney(money(12_000_000, 'NPR'))).toBe('Rs\u00a01,20,000.00');
    expect(formatMoney(money(1_250_000_050, 'NPR'))).toBe('Rs\u00a01,25,00,000.50');
  });

  it('writes dollars with their own symbol', () => {
    expect(formatMoney(money(9900, 'AUD'))).toBe('A$99.00');
  });

  it('follows a locale the caller names, even for rupees', () => {
    expect(formatMoney(money(12_000_000, 'NPR'), 'en-GB')).toBe('NPR\u00a0120,000.00');
  });
  it('converts minor units using the currency exponent', () => {
    expect(formatMoney(money(2500, 'GBP'))).toBe('£25.00');
  });

  it('handles currencies with no minor unit', () => {
    expect(formatMoney(money(2500, 'JPY'))).toBe('JP¥2,500');
  });

  it('shows pence exactly', () => {
    expect(formatMoney(money(1999, 'GBP'))).toBe('£19.99');
  });
});

describe('currencySymbol', () => {
  it('marks a field with the sign its prices are written with', () => {
    expect(currencySymbol('GBP')).toBe('£');
    expect(currencySymbol('AUD')).toBe('A$');
    expect(currencySymbol('NPR')).toBe('Rs');
  });
});

describe('formatDateTime', () => {
  const summerInstant = '2026-07-01T12:00:00.000Z';

  it('displays the time in the given timezone, not the server timezone', () => {
    expect(formatDateTime(summerInstant, { timeZone: 'Europe/London' })).toBe(
      '1 Jul 2026, 13:00 BST',
    );
  });

  /**
   * The pair that must match character for character wherever it runs, because a server-rendered
   * row is formatted again in the browser when the Orders table takes over from the cache. Node's
   * ICU spells a zero offset `GMT` and Chromium's spells it `GMT+0`.
   * `apps/web/src/lib/zone-names.spec.ts` asserts these same strings in a real browser.
   */
  it.each([
    ['2026-10-31T13:44:00.000Z', 'Europe/London', '31 Oct 2026, 13:44 GMT'],
    ['2026-07-01T12:00:00.000Z', 'Europe/London', '1 Jul 2026, 13:00 BST'],
    ['2026-07-01T12:00:00.000Z', 'Europe/Paris', '1 Jul 2026, 14:00 CEST'],
    ['2026-01-15T12:00:00.000Z', 'America/New_York', '15 Jan 2026, 07:00 GMT-5'],
    ['2026-07-01T12:00:00.000Z', 'Asia/Kolkata', '1 Jul 2026, 17:30 GMT+5:30'],
    ['2026-07-01T12:00:00.000Z', 'UTC', '1 Jul 2026, 12:00 UTC'],
  ])('spells %s in %s the same way a browser does', (instant, timeZone, expected) => {
    expect(formatDateTime(instant, { timeZone })).toBe(expected);
  });

  it('accepts a Date', () => {
    expect(formatDateTime(new Date(summerInstant), { timeZone: 'UTC' })).toBe(
      '1 Jul 2026, 12:00 UTC',
    );
  });
});
