import type { Language } from '@mela/contracts';
import { formatMoney, LANGUAGE_LOCALES } from '@mela/i18n';

/**
 * Money in the account's language, "Rs 1,25,000" or "नेरू १,२५,०००" (doc 22, P1f). Plain, so a
 * server page and a client panel write it the same way.
 */
export const moneyIn = (amountMinor: number, currency: string, language: Language) =>
  formatMoney({ amountMinor, currency }, language === 'ne' ? LANGUAGE_LOCALES.ne : undefined);
