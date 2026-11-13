/**
 * Kept apart from the schemas, with no import of zod, so a browser page that only needs the code
 * doesn't download every schema with it. The bundler drops whole modules, never parts of one.
 */
/**
 * Every currency Mela sells in: GBP for the UK, NPR for Nepal, and the diaspora's: AUD, USD, CAD,
 * EUR and NZD (doc 12, Phase N; decision 572). Each has two decimal places; a zero-decimal
 * currency such as JPY needs `minorToDecimal` and `parseAmount` taught first (doc 20).
 */
export const SUPPORTED_CURRENCIES = ['GBP', 'AUD', 'NPR', 'USD', 'CAD', 'EUR', 'NZD'] as const;

/**
 * The currency a new organisation is offered first, and the one a figure with nothing sold yet
 * answers in. An organisation chooses its own (decision 433). The only place the code is spelled.
 */
export const DEFAULT_CURRENCY = SUPPORTED_CURRENCIES[0];

export type CurrencyCode = (typeof SUPPORTED_CURRENCIES)[number];

/** How a choice of currency is offered: its name, then its code, which is what a price shows. */
export const CURRENCY_NAMES: Readonly<Record<CurrencyCode, string>> = {
  GBP: 'Pounds sterling (GBP)',
  AUD: 'Australian dollars (AUD)',
  NPR: 'Nepali rupees (NPR)',
  USD: 'US dollars (USD)',
  CAD: 'Canadian dollars (CAD)',
  EUR: 'Euros (EUR)',
  NZD: 'New Zealand dollars (NZD)',
};

/**
 * The currency a total across events answers in (decision 431): the one asked for, else the first
 * of those with sales, which come most orders first, else `fallback` before anything is sold: an
 * organisation's own currency, or the default for the platform as a whole.
 */
export function reportCurrency(
  asked: CurrencyCode | undefined,
  sold: readonly CurrencyCode[],
  fallback: CurrencyCode = DEFAULT_CURRENCY,
): CurrencyCode {
  return asked ?? sold[0] ?? fallback;
}

type PriceLimits = { readonly minPaidMinor: number; readonly maxMinor: number };

/**
 * The smallest paid price and the largest price, in each currency's minor units (decision 432).
 * They differ because the units do: NPR 10 is the cheapest sensible ticket, and NPR 20 lakh covers a
 * season pass or a VVIP table, where a £10,000 limit read as rupees would refuse a NPR 15,000 one.
 */
const PRICE_LIMITS: Readonly<Record<CurrencyCode, PriceLimits>> = {
  GBP: { minPaidMinor: 50, maxMinor: 1_000_000 },
  AUD: { minPaidMinor: 50, maxMinor: 2_000_000 },
  NPR: { minPaidMinor: 1_000, maxMinor: 200_000_000 },
  // As AUD: a dollar or two of fee on the cheapest ticket, and a VVIP table at the top.
  USD: { minPaidMinor: 50, maxMinor: 2_000_000 },
  CAD: { minPaidMinor: 50, maxMinor: 2_000_000 },
  EUR: { minPaidMinor: 50, maxMinor: 1_000_000 },
  NZD: { minPaidMinor: 50, maxMinor: 2_000_000 },
};

export function priceLimits(currency: CurrencyCode): PriceLimits {
  return PRICE_LIMITS[currency];
}

/** The largest price in any currency, for a field read before its currency is. */
export const LARGEST_PRICE_MINOR = Math.max(
  ...Object.values(PRICE_LIMITS).map(({ maxMinor }) => maxMinor),
);

/**
 * A currency read back from the database, which stores it as text. Anything outside the list is
 * broken data rather than a buyer's mistake, so it throws instead of being shown as something else.
 */
export function toCurrencyCode(value: string): CurrencyCode {
  const code = SUPPORTED_CURRENCIES.find((supported) => supported === value);

  if (code === undefined) {
    throw new RangeError(`Unsupported currency "${value}"`);
  }

  return code;
}
