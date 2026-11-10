/**
 * Kept apart from the schemas, with no import of zod, so a browser page that only needs the code
 * doesn't download every schema with it. The bundler drops whole modules, never parts of one.
 */
export const SUPPORTED_CURRENCIES = ['GBP'] as const;

/** What a new price is in until an organiser can choose. The only place the code is spelled. */
export const DEFAULT_CURRENCY = SUPPORTED_CURRENCIES[0];
