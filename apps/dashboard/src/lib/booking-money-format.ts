import type { Language } from '@mela/contracts';
import { formatMoney } from '@mela/i18n';

/**
 * Money as the dashboard writes it in either language, "Rs 1,25,000.00", as the price card and the
 * quote do (decision 730); only the family's own pages write it in Nepali digits. Plain, so a
 * server page and a client panel write it the same way. The language is kept for when that changes.
 */
export const moneyIn = (amountMinor: number, currency: string, _language: Language) =>
  formatMoney({ amountMinor, currency });
