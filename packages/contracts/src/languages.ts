/**
 * The languages a buyer can use Mela in (decision 440). English is the default and keeps the
 * addresses it always had; Nepali is under `/ne`. A checkout remembers the one it was made in, so
 * a wallet sends the buyer back to the same language and their emails are written in it.
 */
export const LANGUAGES = ['en', 'ne'] as const;

export type Language = (typeof LANGUAGES)[number];

export const DEFAULT_LANGUAGE: Language = 'en';
