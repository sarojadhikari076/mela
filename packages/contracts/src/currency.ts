/**
 * Kept apart from the schemas, with no import of zod, so a browser page that only needs the code
 * doesn't download every schema with it. The bundler drops whole modules, never parts of one.
 */
export const SUPPORTED_CURRENCIES = ['GBP'] as const;

/** What a new price is in until an organiser can choose. The only place the code is spelled. */
export const DEFAULT_CURRENCY = SUPPORTED_CURRENCIES[0];

export type CurrencyCode = (typeof SUPPORTED_CURRENCIES)[number];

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
