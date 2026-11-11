import { DEFAULT_LANGUAGE, LANGUAGES } from '@mela/contracts';
import { defineRouting } from 'next-intl/routing';

/**
 * English at the addresses it always had, Nepali under `/ne` (decision 440). The language is in
 * the address, never read from a header or a cookie, because event pages are cached for everyone:
 * one address is one page, in one language, whoever asks.
 */
export const routing = defineRouting({
  locales: LANGUAGES,
  defaultLocale: DEFAULT_LANGUAGE,
  localePrefix: 'as-needed',
  localeDetection: false,
  localeCookie: false,
});
