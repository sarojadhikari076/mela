import { DEFAULT_CURRENCY, type CurrencyCode } from '@mela/contracts';
import { HOME_TIME_ZONE } from '@mela/i18n';

/**
 * Where an organiser sells, as the pricing page offers it: each market is one currency and its
 * own fee (decisions 432 and 573). Nepal first, because it is the first market (decision 426).
 *
 * `examplePriceMinor` is the ticket the calculator starts on, a typical price there: the seeded
 * Kathmandu gig's general entry, the Sydney samaj night's ticket, and so on (decision 582).
 */
export const MARKETS = [
  { id: 'np', currency: 'NPR', examplePriceMinor: 150_000 },
  { id: 'gb', currency: DEFAULT_CURRENCY, examplePriceMinor: 2_000 },
  { id: 'au', currency: 'AUD', examplePriceMinor: 4_500 },
  { id: 'us', currency: 'USD', examplePriceMinor: 3_500 },
  { id: 'ca', currency: 'CAD', examplePriceMinor: 4_500 },
  { id: 'eu', currency: 'EUR', examplePriceMinor: 3_000 },
  { id: 'nz', currency: 'NZD', examplePriceMinor: 4_500 },
] as const satisfies readonly {
  id: string;
  currency: CurrencyCode;
  examplePriceMinor: number;
}[];

export type Market = (typeof MARKETS)[number];
export type MarketId = Market['id'];

export const DEFAULT_MARKET: MarketId = 'np';

/** Nepal collects through Mela and its fee includes the wallet's; everywhere else is Stripe's. */
export function isWalletMarket(id: MarketId): boolean {
  return id === 'np';
}

const EXACT: Readonly<Record<string, MarketId>> = {
  'Asia/Kathmandu': 'np',
  'Asia/Katmandu': 'np',
  [HOME_TIME_ZONE]: 'gb',
  'Europe/Belfast': 'gb',
  'Europe/Guernsey': 'gb',
  'Europe/Isle_of_Man': 'gb',
  'Europe/Jersey': 'gb',
  'Pacific/Auckland': 'nz',
  'Pacific/Chatham': 'nz',
  'Pacific/Honolulu': 'us',
  'Asia/Nicosia': 'eu',
  'Atlantic/Azores': 'eu',
  'Atlantic/Canary': 'eu',
  'Atlantic/Madeira': 'eu',
  'Africa/Ceuta': 'eu',
};

/** Canada's zones are all in the `America/` area, so they are named rather than matched. */
const CANADA = new Set([
  'America/Toronto',
  'America/Montreal',
  'America/Vancouver',
  'America/Edmonton',
  'America/Calgary',
  'America/Winnipeg',
  'America/Regina',
  'America/Swift_Current',
  'America/Halifax',
  'America/Glace_Bay',
  'America/Moncton',
  'America/Goose_Bay',
  'America/St_Johns',
  'America/Whitehorse',
  'America/Dawson',
  'America/Yellowknife',
  'America/Inuvik',
  'America/Iqaluit',
  'America/Rankin_Inlet',
  'America/Resolute',
  'America/Cambridge_Bay',
  'America/Atikokan',
  'America/Blanc-Sablon',
  'America/Creston',
  'America/Dawson_Creek',
  'America/Fort_Nelson',
]);

/** The United States' main zones, and the areas whose every zone is American. */
const UNITED_STATES = new Set([
  'America/New_York',
  'America/Detroit',
  'America/Chicago',
  'America/Denver',
  'America/Boise',
  'America/Phoenix',
  'America/Los_Angeles',
  'America/Anchorage',
  'America/Juneau',
  'America/Sitka',
  'America/Nome',
  'America/Adak',
  'America/Menominee',
  'America/Metlakatla',
  'America/Yakutat',
]);
const UNITED_STATES_AREAS = ['America/Indiana/', 'America/Kentucky/', 'America/North_Dakota/'];

/** The euro area's capitals' zones. A country outside it, such as Poland, sees the default. */
const EURO = new Set([
  'Europe/Amsterdam',
  'Europe/Athens',
  'Europe/Berlin',
  'Europe/Bratislava',
  'Europe/Brussels',
  'Europe/Busingen',
  'Europe/Dublin',
  'Europe/Helsinki',
  'Europe/Lisbon',
  'Europe/Ljubljana',
  'Europe/Luxembourg',
  'Europe/Madrid',
  'Europe/Malta',
  'Europe/Monaco',
  'Europe/Paris',
  'Europe/Riga',
  'Europe/Rome',
  'Europe/San_Marino',
  'Europe/Tallinn',
  'Europe/Vatican',
  'Europe/Vienna',
  'Europe/Vilnius',
  'Europe/Zagreb',
  'Europe/Andorra',
]);

/**
 * The market a browser's timezone points to, or null for one Mela has no market in. A hint, not
 * a fact: it only chooses which tab the pricing page opens on, and the visitor can choose another.
 * The timezone is used rather than an IP lookup because the browser already knows it, nothing is
 * sent anywhere to learn it, and the page stays static (decision 582).
 */
export function marketForTimeZone(timeZone: string): MarketId | null {
  const exact = EXACT[timeZone];

  if (exact) {
    return exact;
  }

  if (timeZone.startsWith('Australia/')) {
    return 'au';
  }

  if (CANADA.has(timeZone)) {
    return 'ca';
  }

  if (
    UNITED_STATES.has(timeZone) ||
    UNITED_STATES_AREAS.some((area) => timeZone.startsWith(area))
  ) {
    return 'us';
  }

  return EURO.has(timeZone) ? 'eu' : null;
}

export function isMarketId(value: string): value is MarketId {
  return MARKETS.some(({ id }) => id === value);
}
