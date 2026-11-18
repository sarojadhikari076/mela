import type { CurrencyCode } from './currency.js';
import { homeTimeZoneOf } from './home-time-zone.js';
import { canonicalTimeZone } from './time-zones.js';

/**
 * Where an organisation can be set up, and what each country sets for it (decision 763): the
 * currency its events sell in and the zone its own records are read in. Nepal first, the first
 * market (decision 426). Browsers name the countries, so no names are kept here.
 */
export const ORGANIZATION_COUNTRIES = [
  { code: 'NP', currency: 'NPR', timeZone: 'Asia/Kathmandu' },
  { code: 'GB', currency: 'GBP', timeZone: 'Europe/London' },
  { code: 'AU', currency: 'AUD', timeZone: 'Australia/Sydney' },
  { code: 'US', currency: 'USD', timeZone: 'America/New_York' },
  { code: 'CA', currency: 'CAD', timeZone: 'America/Toronto' },
  { code: 'NZ', currency: 'NZD', timeZone: 'Pacific/Auckland' },
  { code: 'IE', currency: 'EUR', timeZone: 'Europe/Dublin' },
  { code: 'DE', currency: 'EUR', timeZone: 'Europe/Berlin' },
  { code: 'FR', currency: 'EUR', timeZone: 'Europe/Paris' },
  { code: 'NL', currency: 'EUR', timeZone: 'Europe/Amsterdam' },
  { code: 'BE', currency: 'EUR', timeZone: 'Europe/Brussels' },
  { code: 'ES', currency: 'EUR', timeZone: 'Europe/Madrid' },
  { code: 'IT', currency: 'EUR', timeZone: 'Europe/Rome' },
  { code: 'PT', currency: 'EUR', timeZone: 'Europe/Lisbon' },
  { code: 'AT', currency: 'EUR', timeZone: 'Europe/Vienna' },
  { code: 'FI', currency: 'EUR', timeZone: 'Europe/Helsinki' },
] as const satisfies readonly { code: string; currency: CurrencyCode; timeZone: string }[];

export type OrganizationCountry = (typeof ORGANIZATION_COUNTRIES)[number];
export type OrganizationCountryCode = OrganizationCountry['code'];

export const ORGANIZATION_COUNTRY_CODES = ORGANIZATION_COUNTRIES.map(({ code }) => code);

export const DEFAULT_ORGANIZATION_COUNTRY: OrganizationCountryCode = 'NP';

/** Zones that belong to one of the countries above but aren't its capital's. */
const OTHER_ZONES: Readonly<Record<string, OrganizationCountryCode>> = {
  'Europe/Belfast': 'GB',
  'Europe/Guernsey': 'GB',
  'Europe/Jersey': 'GB',
  'Europe/Isle_of_Man': 'GB',
  'Pacific/Chatham': 'NZ',
  'America/Vancouver': 'CA',
  'America/Edmonton': 'CA',
  'America/Winnipeg': 'CA',
  'America/Halifax': 'CA',
  'America/St_Johns': 'CA',
  'America/Regina': 'CA',
  'America/Chicago': 'US',
  'America/Denver': 'US',
  'America/Phoenix': 'US',
  'America/Los_Angeles': 'US',
  'America/Anchorage': 'US',
  'America/Detroit': 'US',
  'Pacific/Honolulu': 'US',
  'Atlantic/Canary': 'ES',
  'Atlantic/Madeira': 'PT',
  'Atlantic/Azores': 'PT',
};

export function countryOf(code: string): OrganizationCountry | null {
  return ORGANIZATION_COUNTRIES.find((country) => country.code === code) ?? null;
}

/** The country a currency's home zone is in (decision 597), so the euro is France's Paris. */
export function countryForCurrency(currency: string): OrganizationCountryCode | null {
  const zone = homeTimeZoneOf(currency);

  return (
    ORGANIZATION_COUNTRIES.find(
      (country) => country.currency === currency && country.timeZone === zone,
    )?.code ?? null
  );
}

export type OrganizationHome = {
  country: OrganizationCountryCode;
  currency: CurrencyCode;
  timeZone: string;
};

type OrganizationHomeArgs = {
  country?: OrganizationCountryCode | undefined;
  currency?: CurrencyCode | undefined;
};

/**
 * What a new organisation is set up with: the country chosen, else the one its currency points to,
 * else Nepal. A currency given with the country is kept, so a euro organiser in Ireland can sell in
 * pounds; the zone is always the country's.
 */
export function organizationHome(input: OrganizationHomeArgs): OrganizationHome {
  const code =
    input.country ??
    (input.currency ? countryForCurrency(input.currency) : null) ??
    DEFAULT_ORGANIZATION_COUNTRY;
  const country = countryOf(code) ?? ORGANIZATION_COUNTRIES[0];

  return {
    country: country.code,
    currency: input.currency ?? country.currency,
    timeZone: country.timeZone,
  };
}

/**
 * The country a browser's zone points to, for the setup form's first guess, or Nepal when it
 * points nowhere Mela sells. The browser already knows its zone, so nothing is sent to learn it.
 */
export function countryForTimeZone(zone: string): OrganizationCountryCode {
  const canonical = canonicalTimeZone(zone);
  const capital = ORGANIZATION_COUNTRIES.find(({ timeZone }) => timeZone === canonical);

  if (capital) {
    return capital.code;
  }

  if (canonical.startsWith('Australia/')) {
    return 'AU';
  }

  if (/^America\/(Indiana|Kentucky|North_Dakota)\//.test(canonical)) {
    return 'US';
  }

  return OTHER_ZONES[canonical] ?? DEFAULT_ORGANIZATION_COUNTRY;
}
