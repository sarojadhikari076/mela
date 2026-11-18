import { describe, expect, it } from 'vitest';

import {
  countryForTimeZone,
  countryOf,
  ORGANIZATION_COUNTRIES,
  organizationHome,
} from './org-countries.js';
import { isTimeZone } from './time-zones.js';

describe('the country an organisation is set up in', () => {
  it.each([
    ['Asia/Kathmandu', 'NP'],
    ['Asia/Katmandu', 'NP'],
    ['Europe/London', 'GB'],
    ['Europe/Belfast', 'GB'],
    ['Australia/Perth', 'AU'],
    ['America/Los_Angeles', 'US'],
    ['America/Indiana/Indianapolis', 'US'],
    ['America/Vancouver', 'CA'],
    ['Europe/Dublin', 'IE'],
    ['Europe/Paris', 'FR'],
  ])('is guessed from the browser in %s as %s', (zone, country) => {
    expect(countryForTimeZone(zone)).toBe(country);
  });

  it('is Nepal when the browser is somewhere Mela does not sell', () => {
    expect(countryForTimeZone('Asia/Tokyo')).toBe('NP');
  });

  it.each([
    [{ country: 'NP' }, { country: 'NP', currency: 'NPR', timeZone: 'Asia/Kathmandu' }],
    [{ country: 'IE' }, { country: 'IE', currency: 'EUR', timeZone: 'Europe/Dublin' }],
    [
      { country: 'IE', currency: 'GBP' },
      { country: 'IE', currency: 'GBP', timeZone: 'Europe/Dublin' },
    ],
    [{ currency: 'GBP' }, { country: 'GB', currency: 'GBP', timeZone: 'Europe/London' }],
    [{ currency: 'EUR' }, { country: 'FR', currency: 'EUR', timeZone: 'Europe/Paris' }],
    [{}, { country: 'NP', currency: 'NPR', timeZone: 'Asia/Kathmandu' }],
  ] as const)('sets up %o as %o', (input, home) => {
    expect(organizationHome(input)).toEqual(home);
  });

  it('sets a currency and a zone that are real, each country once', () => {
    expect(ORGANIZATION_COUNTRIES.filter(({ timeZone }) => !isTimeZone(timeZone))).toEqual([]);
    expect(new Set(ORGANIZATION_COUNTRIES.map(({ code }) => code)).size).toBe(
      ORGANIZATION_COUNTRIES.length,
    );
    expect(countryOf('IE')).toMatchObject({ currency: 'EUR', timeZone: 'Europe/Dublin' });
    expect(countryOf('JP')).toBeNull();
  });
});
