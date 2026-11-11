/**
 * The languages a buyer can use Mela in (decision 440). English is the default and keeps the
 * addresses it always had; Nepali is under `/ne`. A checkout remembers the one it was made in, so
 * a wallet sends the buyer back to the same language and their emails are written in it.
 */
export const LANGUAGES = ['en', 'ne'] as const;

export type Language = (typeof LANGUAGES)[number];

export const DEFAULT_LANGUAGE: Language = 'en';

const isLanguage = (value: string): value is Language =>
  (LANGUAGES as readonly string[]).includes(value);

/** A language read back from a row, whose CHECK holds it to `LANGUAGES`. */
export function languageOf(value: string): Language {
  return isLanguage(value) ? value : DEFAULT_LANGUAGE;
}

/**
 * A storefront path in a language: English's stays as it always was, and another language's
 * gains its prefix, `/ne/orders/...`. For every link the API and the emails make to a buyer's page.
 */
export function storefrontPath(language: Language, path: `/${string}`): string {
  if (language === DEFAULT_LANGUAGE) {
    return path;
  }

  return path === '/' ? `/${language}` : `/${language}${path}`;
}
