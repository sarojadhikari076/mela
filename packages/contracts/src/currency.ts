/**
 * Kept apart from the schemas, with no import of zod, so a browser page that only needs the code
 * doesn't download every schema with it. The bundler drops whole modules, never parts of one.
 */
/**
 * Every currency Mela sells in. GBP is the UK's; AUD is the first of the diaspora's (doc 12,
 * Phase N), and NPR follows with Nepal's wallets. Each has two decimal places: a zero-decimal
 * currency needs `minorToDecimal` and `parseAmount` taught first (doc 20).
 */
export const SUPPORTED_CURRENCIES = ['GBP', 'AUD'] as const;

/** What a new price is in until an organiser can choose. The only place the code is spelled. */
export const DEFAULT_CURRENCY = SUPPORTED_CURRENCIES[0];

export type CurrencyCode = (typeof SUPPORTED_CURRENCIES)[number];

/**
 * The currency a total across events answers in (decision 431): the one asked for, else the first
 * of those with sales, which come most orders first, else the default for a platform or organiser
 * that has sold nothing yet.
 */
export function reportCurrency(
  asked: CurrencyCode | undefined,
  sold: readonly CurrencyCode[],
): CurrencyCode {
  return asked ?? sold[0] ?? DEFAULT_CURRENCY;
}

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
