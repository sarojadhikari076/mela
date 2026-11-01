import { money } from '@ticketpulse/pricing';
import { describe, expect, it } from 'vitest';

import { formatDate, formatDateTime, formatMoney } from './format.js';

describe('formatDate', () => {
  it('uses the UK’s date, even near midnight UTC', () => {
    expect(formatDate('2027-07-02T23:30:00.000Z')).toBe('3 Jul 2027');
  });
});

describe('formatMoney', () => {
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

describe('formatDateTime', () => {
  const summerInstant = '2026-07-01T12:00:00.000Z';

  it('displays the time in the given timezone, not the server timezone', () => {
    expect(formatDateTime(summerInstant, { timeZone: 'Europe/London' })).toBe(
      '1 Jul 2026, 13:00 BST',
    );
  });

  it('accepts a Date', () => {
    expect(formatDateTime(new Date(summerInstant), { timeZone: 'UTC' })).toBe(
      '1 Jul 2026, 12:00 UTC',
    );
  });
});
